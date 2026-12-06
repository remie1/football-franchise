/**
 * Play detail over the hand-built game (`fixture.ts`): the calls as called, the shown-vs-played
 * disguise, the pre-snap read, the pocket tick by tick and the dice, each worded from its event.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { AttrId, GameId, MatchEvent, PenaltyEnforcement, PlayerId, PlayId, ResultTier, RollDetail, TeamId } from "@ff/contracts";
import { parseGameFile, type GameFile } from "../src/gameFile.js";
import { buildPlayDetail, eventsOfPlay, sayAssignment, sayModifiers, sayRoll } from "../src/playDetail.js";
import { flagRuling } from "../src/words.js";
import { FIXTURE } from "./fixture.js";

const roll = (raw: number, total: number, mods: { source: string; value: number }[] = []): RollDetail =>
  ({ die: "d100", raw, total, modifiers: mods, rngLabel: "r" }) as RollDetail;

describe("wording", () => {
  it("states a roll as landed and as totalled, adding nothing up", () => {
    expect(sayRoll(roll(42, 66))).toBe("42 → 66");
    expect(sayRoll(roll(42, 42))).toBe("42");
    expect(sayModifiers(roll(42, 52, [{ source: "QB Awareness", value: 12 }, { source: "Rain", value: -2 }]))).toBe("QB Awareness +12, Rain −2");
  });

  it("names a uniform (ADR-089 P2) and gives it to three places", () => {
    const u = (raw: number, total = raw): RollDetail => ({ die: "uniform", raw, total, modifiers: [], rngLabel: "beat/r" });
    expect(sayRoll(u(0.73418))).toBe("uniform 0.734");
    expect(sayRoll(u(1))).toBe("uniform 1.000");
    expect(sayRoll(u(0.0004))).toBe("uniform 0.000");
    // P2 writes U as both raw and total; a file that differs is shown as it came.
    expect(sayRoll(u(0.5, 0.25))).toBe("uniform 0.500 → 0.250");
    expect(sayModifiers(u(0.73418))).toBe("");
  });

  it("says an assignment as a coach would", () => {
    expect(sayAssignment(FIXTURE, { kind: "MAN", covers: "wr", technique: "PRESS" })).toBe("man on Wes Reed (press)");
    expect(sayAssignment(FIXTURE, { kind: "ZONE", zone: { horizontal: "C", vertical: "DEEP" } })).toBe("deep middle zone");
    expect(sayAssignment(FIXTURE, null)).toBe("?");
  });
});

describe("buildPlayDetail", () => {
  const d = buildPlayDetail(FIXTURE, "p1");

  it("lists both calls as called", () => {
    expect(d.offense).toEqual([
      { label: "Call", value: "Spot Option" },
      { label: "Formation", value: "Shotgun Trips Right" },
      { label: "Reads", value: "Concept" },
      { label: "Read order", value: "Wes Reed, Ty Ellis" },
      { label: "Routes", value: "Wes Reed Post, Ty Ellis Seam" },
      { label: "Protection", value: "slide left, pickup Rob Bell, slide check on" },
      { label: "Coach's leash", value: "50" },
    ]);
    expect(d.defense).toEqual([
      { label: "Call", value: "Cover 1" },
      { label: "Personnel", value: "Nickel" },
      { label: "Front", value: "Over" },
      { label: "Coverage", value: "Mixed" },
      { label: "Looks (disguises)", value: "Show 2" },
      { label: "Pressures", value: "Smoke" },
      { label: "Coverage disguise", value: "rotated at the snap" },
      { label: "Blitz disguise", value: "none" },
      { label: "Rushers", value: "Dez Edge (speed)" },
    ]);
  });

  it("shows only the defenders whose look differed from their job", () => {
    expect(d.disguise).toEqual([{ defender: "Finn Shaw", showed: "deep middle zone", played: "deep left half zone" }]);
  });

  it("gives the pre-snap read with its roll, target and band", () => {
    expect(d.reads).toEqual([{ who: "Ada Quinn", read: "Coverage read", roll: "40 → 52 vs 50", modifiers: "QB Awareness +12", result: "Good read" }]);
  });

  it("puts each moment on its tick, in stream order", () => {
    expect(d.timeline).toEqual([
      { tick: "1", text: "Pocket: pressure" },
      { tick: "1", text: "Pocket: collapsing" },
      { tick: "1", text: "Throws to Wes Reed (bullet, success)" },
      { tick: "1", text: "Wes Reed: caught (routine)" },
      { tick: "1", text: "Result: 25 yards" },
    ]);
  });

  it("lists every roll of the dice, opposed or against a target", () => {
    expect(d.dice).toEqual([
      {
        kind: "Pass rush rep",
        who: "Dez Edge vs Lou Tate",
        roll: "70 → 82",
        modifiers: "DE Pass Rush +12; against: LT Pass Block −2",
        against: "vs 30 → 28",
        margin: 54,
        tier: "Dominant success",
        band: "Rusher wins rep",
      },
    ]);
    const kick = buildPlayDetail(FIXTURE, "x1");
    expect(kick.offense).toEqual([]);
    expect(kick.dice.map((r) => [r.kind, r.roll, r.against])).toEqual([["Field goal", "77", "needs 10"]]);
  });

  it("shows the pocket only when it changes", () => {
    const again = FIXTURE.events.flatMap((e) =>
      e.event.type === "POCKET_STATUS" && "playId" in e.event && e.event.playId === "p1" ? [e, e] : [e],
    );
    const pockets = buildPlayDetail({ ...FIXTURE, events: again }, "p1").timeline.filter((t) => t.text.startsWith("Pocket"));
    expect(pockets.map((t) => t.text)).toEqual(["Pocket: pressure", "Pocket: collapsing"]);
  });

  it("reads one play's events and nothing else", () => {
    expect(eventsOfPlay(FIXTURE, "p2").every((e) => "playId" in e && e.playId === "p2")).toBe(true);
    expect(buildPlayDetail(FIXTURE, "no-such-play")).toEqual({ offense: [], defense: [], disguise: [], reads: [], timeline: [], dice: [] });
  });
});

// ADR-089 §9: the pocket fix's new kinds (a `pass_rush_beat` CHECK, P2; `QB_HIT`, P7; the
// `SLIDE_POCKET` and `SIDESTEP` choices, P14 and P15) render rather than crash. Built loosely, as a
// newer engine's file would carry them: the contracts did not have them at step 0, and have P14's
// and P15's choices only since 3dfccc1 (P7 is in since step 4, and its hit has its own timeline line). The beat here is step 0's stand-in, on a d100, kept as the check that a CHECK
// is worded from its own fields; the beat as P2 has it, on a uniform, is typed at the end of this
// file with the dieless tick and the approach (ADR-089 step 1, V-b). A roll-less `pass_rush_tick`
// CHECK (P3) is built loosely too, below: the dice row reads the roll through P3's guard (ADR-089
// step 1, V-a; deviation O16).
type Loose = { type: string; payload: unknown; playId: string };
const POCKET_FIX_KINDS: Readonly<Record<string, readonly Loose[]>> = {
  p1: [
    {
      type: "CHECK",
      playId: "p1",
      payload: {
        checkKind: "pass_rush_beat",
        actors: ["de", "lt"],
        roll: { die: "d100", raw: 37, modifiers: [], total: 37, rngLabel: "beat/r" },
        tier: "MARGINAL_SUCCESS",
        band: "BEATEN",
        margin: 3,
        testsAttrs: [],
      },
    },
    { type: "QB_DECISION", playId: "p1", payload: { choice: "SLIDE_POCKET" } },
    { type: "QB_HIT", playId: "p1", payload: { qb: "qb", rusher: "de", phase: "THROWING", contactSeconds: 1.4 } },
  ],
  p2: [
    { type: "QB_DECISION", playId: "p2", payload: { choice: "SIDESTEP" } },
    { type: "QB_HIT", playId: "p2", payload: { qb: "qb", rusher: "de", phase: "ARRIVAL", contactSeconds: 1.5 } },
  ],
};

/** The fixture with the pocket fix's new kinds put in front of plays 1 and 2's results. */
function withPocketFixKinds(file: GameFile): GameFile {
  const events = file.events.flatMap((e) => {
    const playId = "playId" in e.event ? e.event.playId : undefined;
    const added = e.event.type === "PLAY_RESULT" && playId !== undefined ? (POCKET_FIX_KINDS[playId] ?? []) : [];
    return [...added.map((n) => ({ ...e, event: { ...n, gameId: e.event.gameId } as unknown as MatchEvent })), e];
  });
  return { ...file, events: events.map((e, seq) => ({ ...e, seq })) };
}

describe("the pocket fix's new kinds (ADR-089 §9)", () => {
  const changed = withPocketFixKinds(FIXTURE);

  it("render without throwing; the new choices show as their words, and QB_HIT (ADR-089 P7) has its line", () => {
    expect(() => buildPlayDetail(changed, "p1")).not.toThrow();
    expect(() => buildPlayDetail(changed, "p2")).not.toThrow();
    const p1 = buildPlayDetail(changed, "p1");
    expect(p1.timeline).toEqual([
      { tick: "1", text: "Pocket: pressure" },
      { tick: "1", text: "Pocket: collapsing" },
      { tick: "1", text: "Throws to Wes Reed (bullet, success)" },
      { tick: "1", text: "Wes Reed: caught (routine)" },
      { tick: "1", text: "Decides: slide pocket" },
      { tick: "1", text: "Dez Edge hits Ada Quinn as he throws at 1.40s" },
      { tick: "1", text: "Result: 25 yards" },
    ]);
    expect(buildPlayDetail(changed, "p2").timeline).toEqual([
      { tick: "snap", text: "Dez Edge (edge): arrived [won rep]" },
      { tick: "snap", text: "Decides: sidestep" },
      { tick: "snap", text: "Dez Edge gets to Ada Quinn at 1.50s" },
      { tick: "snap", text: "Result: -7 yards" },
    ]);
  });

  it("an unknown CHECK kind is listed with the dice, worded from its own fields", () => {
    const p1 = buildPlayDetail(changed, "p1");
    const before = buildPlayDetail(FIXTURE, "p1");
    expect(p1.dice.slice(0, before.dice.length)).toEqual(before.dice);
    expect(p1.dice.slice(before.dice.length)).toEqual([
      { kind: "Pass rush beat", who: "Dez Edge vs Lou Tate", roll: "37", modifiers: "", against: "", margin: 3, tier: "Marginal success", band: "Beaten" },
    ]);
    // Nothing else about the play moves.
    expect({ ...p1, timeline: [], dice: [] }).toEqual({ ...before, timeline: [], dice: [] });
  });
});

// ADR-089 P3, guarded before it lands (V-a): only a `pass_rush_tick` may lack a roll (shape S's
// tick, which draws no die). Any other kind without one is shown as a missing roll: the viewer
// renders what it meets and never throws.
describe("a CHECK with no roll (ADR-089 P3)", () => {
  const dieless = (checkKind: string): Loose => ({
    type: "CHECK",
    playId: "p1",
    payload: { checkKind, actors: ["de", "lt"], tier: "TIE", band: "STALEMATE", margin: 0, testsAttrs: [], rollRef: "beat/r" },
  });
  /** The fixture with one roll-less CHECK put in front of play 1's result. */
  function withCheck(file: GameFile, c: Loose): GameFile {
    const events = file.events.flatMap((e) => {
      const before = e.event.type === "PLAY_RESULT" && "playId" in e.event && e.event.playId === "p1";
      return before ? [{ ...e, event: { ...c, gameId: e.event.gameId } as unknown as MatchEvent }, e] : [e];
    });
    return { ...file, events: events.map((e, seq) => ({ ...e, seq })) };
  }
  const before = buildPlayDetail(FIXTURE, "p1");

  it("shows a pass_rush_tick with no die as 'no die', with no modifiers", () => {
    const p1 = buildPlayDetail(withCheck(FIXTURE, dieless("pass_rush_tick")), "p1");
    expect(p1.dice.slice(0, before.dice.length)).toEqual(before.dice);
    expect(p1.dice.slice(before.dice.length)).toEqual([
      { kind: "Pass rush tick", who: "Dez Edge vs Lou Tate", roll: "no die", modifiers: "", against: "", margin: 0, tier: "Tie", band: "Stalemate" },
    ]);
  });

  it("shows any other kind without a roll as a missing roll, and does not throw", () => {
    const changed = withCheck(FIXTURE, dieless("blitz_pickup"));
    expect(() => buildPlayDetail(changed, "p1")).not.toThrow();
    expect(buildPlayDetail(changed, "p1").dice.slice(before.dice.length)).toEqual([
      { kind: "Blitz pickup", who: "Dez Edge vs Lou Tate", roll: "missing roll", modifiers: "", against: "", margin: 0, tier: "Tie", band: "Stalemate" },
    ]);
  });
});

// ADR-089 step 1 (V-b): one blocked rep under shape S of the block clock, typed against contracts
// P2, P3 and P4, so the compiler holds every event to what the engine may write. The rep (the
// fixture's, `rngLabel` "r", margin 54) is followed by its `pass_rush_beat`: one uniform on the fork
// `beat/r`, the rep's margin and tier, no band, target or opposed roll (P2). Each tick then reports
// a `pass_rush_tick` with no die that names the beat (P3): before the beat tick the margin capped at
// 0, from it the rep's margin. The won rep's threat names the beat too and carries its approach,
// an edge SPEED rep's ARC (P4, ADR-089 §4.0). The viewer words each event; it computes none.
describe("the block clock on the play detail (ADR-089 step 1)", () => {
  const G = FIXTURE.events[0]!.event.gameId as GameId;
  const P1 = "p1" as PlayId;
  const de = "de" as PlayerId;
  const lt = "lt" as PlayerId;
  const beat: MatchEvent = {
    type: "CHECK",
    gameId: G,
    playId: P1,
    payload: {
      checkKind: "pass_rush_beat",
      actors: [de, lt],
      roll: { die: "uniform", raw: 0.73418, modifiers: [], total: 0.73418, rngLabel: "beat/r" },
      tier: "DOMINANT_SUCCESS",
      margin: 54,
      testsAttrs: [],
      rollRef: "r",
    },
  };
  const dieless = (tier: ResultTier, band: string, margin: number): MatchEvent => ({
    type: "CHECK",
    gameId: G,
    playId: P1,
    payload: { checkKind: "pass_rush_tick", actors: [de, lt], tier, band, margin, testsAttrs: [], rollRef: "beat/r" },
  });
  const threat = (approach?: "FREE" | "ARC" | "THROUGH" | "PUSH"): MatchEvent => ({
    type: "RUSH_THREAT",
    gameId: G,
    playId: P1,
    payload: { rusher: de, alignment: "EDGE", origin: "WON_REP", rollRef: "beat/r", etaTick: 3, state: "TRAVELLING", ...(approach === undefined ? {} : { approach }) },
  });
  const tickHalf: MatchEvent = { type: "TICK", gameId: G, playId: P1, payload: { tick: 0.5 } };

  /** Play 1 of the fixture as shape S would write it: the beat after the rep, a tick before tick 1. */
  function shapeS(file: GameFile, onTick1: readonly MatchEvent[]): GameFile {
    const events = file.events.flatMap((e) => {
      const ev = e.event;
      if (!("playId" in ev) || ev.playId !== "p1") return [e];
      const after =
        ev.type === "CHECK" && ev.payload.checkKind === "pass_rush_rep"
          ? [beat, tickHalf, dieless("TIE", "STALEMATE", 0)]
          : ev.type === "TICK" && ev.payload.tick === 1
            ? onTick1
            : [];
      return [e, ...after.map((event) => ({ ...e, event }))];
    });
    return { ...file, events: events.map((e, seq) => ({ ...e, seq })) };
  }
  const before = buildPlayDetail(FIXTURE, "p1");
  const d = buildPlayDetail(shapeS(FIXTURE, [dieless("DOMINANT_SUCCESS", "RUSHER_WINS_REP", 54), threat("ARC")]), "p1");

  it("lists the beat with its uniform, and each dieless tick as 'no die', in stream order", () => {
    expect(d.dice.slice(0, before.dice.length)).toEqual(before.dice);
    expect(d.dice.slice(before.dice.length)).toEqual([
      { kind: "Pass rush beat", who: "Dez Edge vs Lou Tate", roll: "uniform 0.734", modifiers: "", against: "", margin: 54, tier: "Dominant success", band: "" },
      { kind: "Pass rush tick", who: "Dez Edge vs Lou Tate", roll: "no die", modifiers: "", against: "", margin: 0, tier: "Tie", band: "Stalemate" },
      { kind: "Pass rush tick", who: "Dez Edge vs Lou Tate", roll: "no die", modifiers: "", against: "", margin: 54, tier: "Dominant success", band: "Rusher wins rep" },
    ]);
  });

  it("shows the threat's approach on its line, on the tick it came", () => {
    expect(d.timeline).toEqual([
      { tick: "1", text: "Dez Edge (edge): travelling, due tick 3 [won rep; round the corner]" },
      ...before.timeline,
    ]);
    // Nothing else about the play moves.
    expect({ ...d, timeline: [], dice: [] }).toEqual({ ...before, timeline: [], dice: [] });
  });

  it("words every approach a threat can carry, and a threat with none as before", () => {
    const line = (t: MatchEvent) => buildPlayDetail(shapeS(FIXTURE, [t]), "p1").timeline[0]?.text;
    expect(line(threat("FREE"))).toBe("Dez Edge (edge): travelling, due tick 3 [won rep; free]");
    expect(line(threat("THROUGH"))).toBe("Dez Edge (edge): travelling, due tick 3 [won rep; straight through]");
    expect(line(threat("PUSH"))).toBe("Dez Edge (edge): travelling, due tick 3 [won rep; bull rush, still engaged]");
    expect(line(threat())).toBe("Dez Edge (edge): travelling, due tick 3 [won rep]");
    // A label this viewer has no words for, as a newer file might carry, is shown in its own name.
    const unknown = { ...threat("ARC"), payload: { ...(threat("ARC").payload as object), approach: "SPIN_BACK" } } as unknown as MatchEvent;
    expect(line(unknown)).toBe("Dez Edge (edge): travelling, due tick 3 [won rep; spin back]");
  });
});

// ADR-089 step 3 (stream V; §9's no-crash rule; critique 1 S9): under `pocket-1.s3` a man somebody
// got a hand on before the snap is blocked late and weakly, and a man nobody touched runs on his
// own clock. One pass play written as the engine writes it (build-eb §1), typed against contracts
// so the compiler holds every event to what the engine may write: the back's `blitz_pickup` (he was
// run through) and the line's `stunt_communication` (the exchange was late); then each touched man's
// late beat, a `pass_rush_beat` on a uniform whose `rollRef` names that touching CHECK, its margin
// the CHECK's turned round, `[rusher, toucher]`; a free runner published at the snap; nothing late
// before the late block engages (tick 1); from then a dieless `pass_rush_tick` a tick naming the
// beat; and each beaten late block's `RUSH_THREAT` on its tick, keeping his own origin (PICKUP_LOST,
// STUNT_LOOPER) and naming the touching CHECK. A step-1 blocked rep (its beat names its
// `pass_rush_rep`) rides along to show it is not mistaken for a late block. The viewer words each
// event and follows `rollRef`s; it times and decides nothing.
describe("the late block and free runners on the play detail (ADR-089 step 3)", () => {
  const G = FIXTURE.events[0]!.event.gameId as GameId;
  const PLAY = "s3" as PlayId;
  const [rb2, lb, lt, dt, de, cb, lg] = ["rb2", "lb", "lt", "dt", "de", "cb", "lg"].map((p) => p as PlayerId) as [
    PlayerId, PlayerId, PlayerId, PlayerId, PlayerId, PlayerId, PlayerId,
  ];
  const PICKUP = "game:g/play:s3/presnap/pickup/rb2:pickup";
  const STUNT = "game:g/play:s3/presnap/stunt/de:stunt";
  const RECOGNITION = "game:g/play:s3/presnap/blitzRecognition";
  const REP = "game:g/play:s3/rush/dt:rep/dt:rush";
  const beatOf = (ref: string): string => `game:g/play:s3/rush/beat/${ref}`;
  const d100 = (raw: number, total: number, rngLabel: string, modifiers: { source: string; value: number }[] = []): RollDetail => ({
    die: "d100",
    raw,
    total,
    modifiers,
    rngLabel,
  });

  const check = (payload: Extract<MatchEvent, { type: "CHECK" }>["payload"], tick?: number): MatchEvent => ({
    type: "CHECK",
    gameId: G,
    playId: PLAY,
    ...(tick === undefined ? {} : { tick }),
    payload,
  });
  const tickAt = (tick: number): MatchEvent => ({ type: "TICK", gameId: G, playId: PLAY, tick, payload: { tick } });
  const threat = (payload: Extract<MatchEvent, { type: "RUSH_THREAT" }>["payload"], tick?: number): MatchEvent => ({
    type: "RUSH_THREAT",
    gameId: G,
    playId: PLAY,
    ...(tick === undefined ? {} : { tick }),
    payload,
  });
  /** A step-1 or late beat: one uniform, the margin it reads, no band (P2). */
  const beat = (actors: PlayerId[], raw: number, margin: number, tier: ResultTier, rollRef: string, tick?: number): MatchEvent =>
    check({ checkKind: "pass_rush_beat", actors, roll: { die: "uniform", raw, modifiers: [], total: raw, rngLabel: beatOf(rollRef) }, tier, margin, testsAttrs: [], rollRef }, tick);
  /** A dieless tick naming its beat (P3). */
  const dieless = (actors: PlayerId[], margin: number, tier: ResultTier, band: string, beatLabel: string, tick: number): MatchEvent =>
    check({ checkKind: "pass_rush_tick", actors, tier, band, margin, testsAttrs: [], rollRef: beatLabel }, tick);

  const pickup = check({
    checkKind: "blitz_pickup",
    actors: [rb2, lb],
    roll: d100(35, 41, PICKUP, [{ source: "RB Pass Block (pickup)", value: 6 }]),
    opposedRoll: d100(40, 52, "game:g/play:s3/presnap/pickup/lb:blitz", [{ source: "LB Pass Rush (blitz)", value: 12 }]),
    tier: "MARGINAL_FAILURE",
    band: "RAN_THROUGH",
    margin: -11,
    testsAttrs: [],
  });
  const stunt = check({
    checkKind: "stunt_communication",
    actors: [lt, dt, de],
    roll: d100(20, 26, STUNT, [{ source: "LT Awareness (exchange)", value: 6 }]),
    target: 34,
    tier: "MARGINAL_FAILURE",
    band: "LATE_EXCHANGE",
    margin: -8,
    testsAttrs: [],
  });
  const free: Extract<MatchEvent, { type: "RUSH_THREAT" }>["payload"] = {
    rusher: cb,
    alignment: "EDGE",
    origin: "UNBLOCKED",
    rollRef: RECOGNITION,
    etaTick: 1.6,
    state: "TRAVELLING",
    approach: "FREE",
  };
  const lbBeaten: Extract<MatchEvent, { type: "RUSH_THREAT" }>["payload"] = {
    rusher: lb,
    alignment: "INTERIOR",
    origin: "PICKUP_LOST",
    rollRef: PICKUP,
    etaTick: 2.5,
    state: "TRAVELLING",
    approach: "THROUGH",
  };
  const deBeaten: Extract<MatchEvent, { type: "RUSH_THREAT" }>["payload"] = {
    rusher: de,
    alignment: "EDGE",
    origin: "STUNT_LOOPER",
    rollRef: STUNT,
    etaTick: 3.5,
    state: "TRAVELLING",
    approach: "ARC",
  };
  const rep = check(
    {
      checkKind: "pass_rush_rep",
      actors: [dt, lg],
      roll: d100(25, 31, REP),
      opposedRoll: d100(60, 66, "game:g/play:s3/rush/dt:rep/lg:block"),
      tier: "DECISIVE_FAILURE",
      band: "BLOCKER_RESETS",
      margin: -35,
      testsAttrs: [],
    },
    0.5,
  );

  /** Shape S, as the engine writes it under `pocket-1.s3` (build-eb §1.2 to §1.5). */
  const SHAPE_S: readonly MatchEvent[] = [
    pickup,
    stunt,
    beat([lb, rb2], 0.77792, 11, "MARGINAL_SUCCESS", PICKUP),
    beat([de, lt], 0.21384, 8, "MARGINAL_SUCCESS", STUNT),
    threat(free),
    tickAt(0.5),
    rep,
    beat([dt, lg], 0.51493, -35, "DECISIVE_FAILURE", REP, 0.5),
    dieless([dt, lg], -35, "DECISIVE_FAILURE", "BLOCKER_RESETS", beatOf(REP), 0.5),
    tickAt(1),
    dieless([lb, rb2], 0, "TIE", "STALEMATE", beatOf(PICKUP), 1),
    dieless([de, lt], 0, "TIE", "STALEMATE", beatOf(STUNT), 1),
    tickAt(1.5),
    dieless([lb, rb2], 15, "STRONG_SUCCESS", "RUSHER_WINS_REP", beatOf(PICKUP), 1.5),
    threat(lbBeaten, 1.5),
    dieless([de, lt], 0, "TIE", "STALEMATE", beatOf(STUNT), 1.5),
    tickAt(2),
    threat({ ...free, state: "ARRIVED" }, 2),
    dieless([lb, rb2], 15, "STRONG_SUCCESS", "RUSHER_WINS_REP", beatOf(PICKUP), 2),
    dieless([de, lt], 15, "STRONG_SUCCESS", "RUSHER_WINS_REP", beatOf(STUNT), 2),
    threat(deBeaten, 2),
    tickAt(2.5),
    threat({ ...lbBeaten, state: "ARRIVED" }, 2.5),
  ];

  /** The fixture with a step-3 pass play appended, and the three men it adds to the roster. */
  function withPlay(events: readonly MatchEvent[]): GameFile {
    const start = { type: "PLAY_START", gameId: G, playId: PLAY, payload: { kind: "PASS_PLAY_V1", rules: { name: "pocket-1.s3", overlayDigest: "fnv1a:5f000030" } } } as unknown as MatchEvent;
    const at = FIXTURE.events[0]!.at;
    const added = [start, ...events].map((event, i) => ({ seq: FIXTURE.events.length + i, at, event }));
    return {
      ...FIXTURE,
      players: {
        ...FIXTURE.players,
        lb: { name: "Lee Banks", position: "LB", team: "t:00" },
        dt: { name: "Don Tull", position: "DT", team: "t:00" },
        lg: { name: "Lars Gill", position: "LG", team: "t:01" },
      },
      events: [...FIXTURE.events, ...added],
    };
  }
  /** Every RUSH_THREAT with ADR-089 P5's pair on it, as a `pocket-1.s3` file with the free-run block carries it. */
  function withGeometry(events: readonly MatchEvent[]): MatchEvent[] {
    return events.map((e) => (e.type === "RUSH_THREAT" ? { ...e, payload: { ...e.payload, distanceYards: 7.5, closingSpeed: 6.8 } } : e));
  }

  const LATE_TIMELINE = [
    { tick: "snap", text: "Cal Burke (edge): travelling, due tick 1.6 [unblocked; free]" },
    { tick: "1.5", text: "Lee Banks (interior): beats Rob Bell's late block, travelling, due tick 2.5 [pickup lost; straight through]" },
    { tick: "2", text: "Cal Burke (edge): arrived [unblocked; free]" },
    { tick: "2", text: "Dez Edge (edge): beats Lou Tate's late block, travelling, due tick 3.5 [stunt looper; round the corner]" },
    { tick: "2.5", text: "Lee Banks (interior): arrived [pickup lost; straight through]" },
  ];
  const lateTick = (who: string, margin: number, tier: string, band: string) => ({
    kind: "Pass rush tick (late block)",
    who,
    roll: "no die",
    modifiers: "",
    against: "",
    margin,
    tier,
    band,
  });

  it("renders shape S without throwing: each late beat and late tick says it is a late block", () => {
    expect(() => buildPlayDetail(withPlay(SHAPE_S), "s3")).not.toThrow();
    const d = buildPlayDetail(withPlay(SHAPE_S), "s3");
    expect(d.dice).toEqual([
      {
        kind: "Blitz pickup",
        who: "Rob Bell vs Lee Banks",
        roll: "35 → 41",
        modifiers: "RB Pass Block (pickup) +6; against: LB Pass Rush (blitz) +12",
        against: "vs 40 → 52",
        margin: -11,
        tier: "Marginal failure",
        band: "Ran through",
      },
      { kind: "Stunt communication", who: "Lou Tate vs Don Tull vs Dez Edge", roll: "20 → 26", modifiers: "LT Awareness (exchange) +6", against: "needs 34", margin: -8, tier: "Marginal failure", band: "Late exchange" },
      { kind: "Pass rush beat (late block)", who: "Lee Banks vs Rob Bell", roll: "uniform 0.778", modifiers: "", against: "", margin: 11, tier: "Marginal success", band: "" },
      { kind: "Pass rush beat (late block)", who: "Dez Edge vs Lou Tate", roll: "uniform 0.214", modifiers: "", against: "", margin: 8, tier: "Marginal success", band: "" },
      // The step-1 blocked rep, its beat and its tick: not a late block.
      { kind: "Pass rush rep", who: "Don Tull vs Lars Gill", roll: "25 → 31", modifiers: "", against: "vs 60 → 66", margin: -35, tier: "Decisive failure", band: "Blocker resets" },
      { kind: "Pass rush beat", who: "Don Tull vs Lars Gill", roll: "uniform 0.515", modifiers: "", against: "", margin: -35, tier: "Decisive failure", band: "" },
      { kind: "Pass rush tick", who: "Don Tull vs Lars Gill", roll: "no die", modifiers: "", against: "", margin: -35, tier: "Decisive failure", band: "Blocker resets" },
      lateTick("Lee Banks vs Rob Bell", 0, "Tie", "Stalemate"),
      lateTick("Dez Edge vs Lou Tate", 0, "Tie", "Stalemate"),
      lateTick("Lee Banks vs Rob Bell", 15, "Strong success", "Rusher wins rep"),
      lateTick("Dez Edge vs Lou Tate", 0, "Tie", "Stalemate"),
      lateTick("Lee Banks vs Rob Bell", 15, "Strong success", "Rusher wins rep"),
      lateTick("Dez Edge vs Lou Tate", 15, "Strong success", "Rusher wins rep"),
    ]);
  });

  it("puts the free runner at the snap and each beaten late block on its tick, naming who blocked him", () => {
    const d = buildPlayDetail(withPlay(SHAPE_S), "s3");
    expect(d.timeline).toEqual(LATE_TIMELINE);
    for (const row of d.timeline) expect(row.text).not.toMatch(/undefined|NaN|\?/);
  });

  it("reads the same with ADR-089 P5's distance and closing speed on every threat, and without them", () => {
    const plain = buildPlayDetail(withPlay(SHAPE_S), "s3");
    expect(() => buildPlayDetail(withPlay(withGeometry(SHAPE_S)), "s3")).not.toThrow();
    const geometry = buildPlayDetail(withPlay(withGeometry(SHAPE_S)), "s3");
    // The pair is on the stream (a `pocket-1.s3` file with the free-run block carries it, E6b) and
    // the detail does not show it yet: a "from N yd at M yd/s" line is the viewer's to add (plan §2.12).
    const threats = eventsOfPlay(withPlay(withGeometry(SHAPE_S)), "s3").filter((e) => e.type === "RUSH_THREAT");
    expect(threats).toHaveLength(5);
    for (const t of threats) expect("distanceYards" in t.payload && "closingSpeed" in t.payload).toBe(true);
    expect(geometry).toEqual(plain);
    expect(geometry.timeline).toEqual(LATE_TIMELINE);
  });

  it("renders shape L's rolled late ticks, which name the touching CHECK, as a late block's (P17)", () => {
    // Shape L has no beat: from the late block's engagement each tick rolls the rusher's d100 against
    // the toucher's, on `<rusher>:late` and `<toucher>:late:<rusher>` (CT-F7), and names the
    // touching CHECK (build-eb §1.4; P17, E4b).
    const rolled = (actors: PlayerId[], raw: number, opposed: number, margin: number, tier: ResultTier, band: string, rollRef: string, tick: number): MatchEvent =>
      check(
        {
          checkKind: "pass_rush_tick",
          actors,
          roll: d100(raw, raw, `game:g/play:s3/rush/t${tick}/${String(actors[0])}:late`),
          opposedRoll: d100(opposed, opposed, `game:g/play:s3/rush/t${tick}/${String(actors[1])}:late:${String(actors[0])}`),
          tier,
          band,
          margin,
          testsAttrs: [],
          rollRef,
        },
        tick,
      );
    const shapeL: MatchEvent[] = [
      pickup,
      stunt,
      threat(free),
      tickAt(1),
      rolled([lb, rb2], 44, 51, 0, "TIE", "STALEMATE", PICKUP, 1),
      rolled([de, lt], 30, 62, -2, "MARGINAL_FAILURE", "STALEMATE", STUNT, 1),
      tickAt(1.5),
      rolled([lb, rb2], 88, 20, 16, "STRONG_SUCCESS", "RUSHER_WINS_REP", PICKUP, 1.5),
      threat(lbBeaten, 1.5),
    ];
    for (const events of [shapeL, withGeometry(shapeL)]) {
      expect(() => buildPlayDetail(withPlay(events), "s3")).not.toThrow();
      const d = buildPlayDetail(withPlay(events), "s3");
      expect(d.dice.slice(2)).toEqual([
        { kind: "Pass rush tick (late block)", who: "Lee Banks vs Rob Bell", roll: "44", modifiers: "", against: "vs 51", margin: 0, tier: "Tie", band: "Stalemate" },
        { kind: "Pass rush tick (late block)", who: "Dez Edge vs Lou Tate", roll: "30", modifiers: "", against: "vs 62", margin: -2, tier: "Marginal failure", band: "Stalemate" },
        { kind: "Pass rush tick (late block)", who: "Lee Banks vs Rob Bell", roll: "88", modifiers: "", against: "vs 20", margin: 16, tier: "Strong success", band: "Rusher wins rep" },
      ]);
      expect(d.timeline).toEqual(LATE_TIMELINE.slice(0, 2));
    }
  });

  it("keeps a passed-off twist's carrier as the late block's rusher", () => {
    // A carried record's late beat is [carrier, toucher] while the touching CHECK's actors are the
    // toucher and the original rusher; the beaten threat names the carrier (build-eb §1.2, §1.5).
    const carried: MatchEvent[] = [
      stunt,
      beat([dt, lt], 0.6, 8, "MARGINAL_SUCCESS", STUNT),
      tickAt(1),
      dieless([dt, lt], 15, "STRONG_SUCCESS", "RUSHER_WINS_REP", beatOf(STUNT), 1),
      threat({ ...deBeaten, rusher: dt, alignment: "INTERIOR", approach: "THROUGH" }, 1),
    ];
    const d = buildPlayDetail(withPlay(carried), "s3");
    expect(d.dice.map((r) => [r.kind, r.who])).toEqual([
      ["Stunt communication", "Lou Tate vs Don Tull vs Dez Edge"],
      ["Pass rush beat (late block)", "Don Tull vs Lou Tate"],
      ["Pass rush tick (late block)", "Don Tull vs Lou Tate"],
    ]);
    expect(d.timeline).toEqual([
      { tick: "1", text: "Don Tull (interior): beats Lou Tate's late block, travelling, due tick 3.5 [stunt looper; straight through]" },
    ]);
  });

  it("words a pickup or stunt threat with no late block as before: a free runner, or a threat on its tick", () => {
    // Under legacy, pocket-1.s1 and pocket-1.s2 (and for a man the free-run clock timed under s3) a
    // touched man is a free runner published at the snap; no beat or tick names his CHECK.
    const before: MatchEvent[] = [pickup, stunt, threat({ ...lbBeaten, etaTick: 2 }), tickAt(1), threat({ ...deBeaten, etaTick: 2.5 }, 1)];
    for (const events of [before, withGeometry(before)]) {
      const d = buildPlayDetail(withPlay(events), "s3");
      expect(d.timeline).toEqual([
        { tick: "snap", text: "Lee Banks (interior): travelling, due tick 2 [pickup lost; straight through]" },
        { tick: "1", text: "Dez Edge (edge): travelling, due tick 2.5 [stunt looper; round the corner]" },
      ]);
      expect(d.dice.map((r) => r.kind)).toEqual(["Blitz pickup", "Stunt communication"]);
    }
  });

  it("does not take a beat or tick for a late block on a look-alike reference", () => {
    // A beat naming a CHECK this play does not have, a dieless tick naming the touching CHECK rather
    // than a beat, a rolled tick naming a late beat, and a late block of another rusher: none is a
    // late block, and the threat of a man whose late block names another CHECK is not said beaten.
    const events: MatchEvent[] = [
      pickup,
      beat([lb, rb2], 0.5, 11, "MARGINAL_SUCCESS", "game:g/play:s3/presnap/pickup/rb9:pickup"),
      beat([de, lt], 0.25, 8, "MARGINAL_SUCCESS", PICKUP),
      tickAt(1),
      dieless([lb, rb2], 0, "TIE", "STALEMATE", PICKUP, 1),
      check({ checkKind: "pass_rush_tick", actors: [lb, rb2], roll: d100(50, 50, "x"), opposedRoll: d100(40, 40, "y"), tier: "SUCCESS", band: "STALEMATE", margin: 2, testsAttrs: [], rollRef: beatOf(PICKUP) }, 1),
      threat({ ...lbBeaten, etaTick: 2 }, 1),
    ];
    expect(() => buildPlayDetail(withPlay(events), "s3")).not.toThrow();
    const d = buildPlayDetail(withPlay(events), "s3");
    expect(d.dice.map((r) => r.kind)).toEqual(["Blitz pickup", "Pass rush beat", "Pass rush beat (late block)", "Pass rush tick", "Pass rush tick"]);
    expect(d.timeline).toEqual([{ tick: "1", text: "Lee Banks (interior): travelling, due tick 2 [pickup lost; straight through]" }]);
  });

  it("leaves an opposed roll with no modifiers out of the hover, and keeps one that has them", () => {
    // Shape L's `:late` dice and a tick's jitter dice are bare d100s: the hover used to read
    // "against: " with nothing after it.
    const bare = check({ checkKind: "pass_rush_tick", actors: [lb, rb2], roll: d100(44, 44, "x"), opposedRoll: d100(51, 51, "y"), tier: "TIE", band: "STALEMATE", margin: 0, testsAttrs: [], rollRef: PICKUP }, 1);
    const one = check({ checkKind: "pass_rush_tick", actors: [lb, rb2], roll: d100(44, 44, "x"), opposedRoll: d100(51, 49, "y", [{ source: "RB Pass Block", value: -2 }]), tier: "TIE", band: "STALEMATE", margin: 0, testsAttrs: [], rollRef: PICKUP }, 1);
    const d = buildPlayDetail(withPlay([pickup, tickAt(1), bare, one]), "s3");
    expect(d.dice.slice(1).map((r) => r.modifiers)).toEqual(["", "against: RB Pass Block −2"]);
  });

  it("leaves every play of a file with no late block exactly as it was", () => {
    for (const playId of ["p1", "p2", "p3", "p4", "p5", "x1", "k1"]) {
      expect(buildPlayDetail(withPlay(SHAPE_S), playId)).toEqual(buildPlayDetail(FIXTURE, playId));
    }
  });
});

// ADR-089 step 4 (P6, P7, P8 in contracts): the quarterback hits, the arrival contest and the release
// on the play detail. Typed as contracts have them, so a field they lack does not compile.
describe("ADR-089 step 4 on the play detail: QB_HIT, arrival_contest and THROW.releaseSeconds", () => {
  type Hit = Extract<MatchEvent, { type: "QB_HIT" }>;
  type Check = Extract<MatchEvent, { type: "CHECK" }>;
  const base = { gameId: "g:test" as GameId, playId: "p2" as PlayId };
  const hit = (payload: Hit["payload"]): Hit => ({ type: "QB_HIT", ...base, tick: 3, payload });
  const contest = (label: string, band: "RUSHER_SACKS" | "QB_SHEDS", opposed: boolean): Check => ({
    type: "CHECK",
    ...base,
    tick: 3,
    payload: {
      checkKind: "arrival_contest",
      actors: ["fs" as PlayerId, "qb" as PlayerId],
      testsAttrs: [],
      roll: { ...roll(40, 40), rngLabel: label },
      ...(opposed ? { opposedRoll: { ...roll(22, 22), rngLabel: `${label}:qb` } } : { target: 15 }),
      margin: opposed ? 18 : 25,
      tier: "SUCCESS" as ResultTier,
      band,
    },
  });
  /** The fixture with `added` in front of play 2's result, and play 1's THROW released at `release`. */
  function withStep4(added: readonly MatchEvent[], release?: number): GameFile {
    const events = FIXTURE.events.flatMap((e) => {
      const playId = "playId" in e.event ? String(e.event.playId) : undefined;
      const before = e.event.type === "PLAY_RESULT" && playId === "p2" ? added : [];
      const event =
        release !== undefined && e.event.type === "THROW" && playId === "p1" ? ({ ...e.event, payload: { ...e.event.payload, releaseSeconds: release } } as MatchEvent) : e.event;
      return [...before.map((n) => ({ ...e, event: n })), { ...e, event }];
    });
    return { ...FIXTURE, events: events.map((e, seq) => ({ ...e, seq })) };
  }
  const ALL_PHASES: readonly MatchEvent[] = [
    hit({ qb: "qb" as PlayerId, rusher: "de" as PlayerId, phase: "ARRIVAL", contactSeconds: 2.004, approach: "ARC", from: "SIDE", seen: true }),
    hit({ qb: "qb" as PlayerId, rusher: "de" as PlayerId, phase: "THROWING", contactSeconds: 2.3, approach: "THROUGH", from: "FRONT", seen: true }),
    contest("p2/t3/fs:contest", "QB_SHEDS", true),
    hit({ qb: "qb" as PlayerId, rusher: "fs" as PlayerId, phase: "SHED", contactSeconds: 2.75, rollRef: "p2/t3/fs:contest", from: "BEHIND", seen: false }),
    contest("p2/t3/fs:contest2", "RUSHER_SACKS", false),
    hit({ qb: "qb" as PlayerId, rusher: "fs" as PlayerId, phase: "SACK", contactSeconds: 3.1, rollRef: "p2/t3/fs:contest2", approach: "FREE", from: "BEHIND", seen: true }),
  ];

  it("gives every phase its own timeline line, at the seconds it states, with where he came from and whether he was seen", () => {
    const p2 = buildPlayDetail(withStep4(ALL_PHASES), "p2");
    expect(p2.timeline.map((r) => r.text)).toEqual([
      "Dez Edge (edge): arrived [won rep]",
      "Dez Edge gets to Ada Quinn at 2.00s, from the side [round the corner]",
      "Dez Edge hits Ada Quinn as he throws at 2.30s, from the front [straight through]",
      "Ada Quinn sheds Finn Shaw at 2.75s, from behind, unseen",
      "Finn Shaw sacks Ada Quinn at 3.10s, from behind [free]",
      "Result: -7 yards",
    ]);
  });

  it("lists the arrival contest with the dice: the rated die against the quarterback's, and the second arrival's bare d100 so marked", () => {
    const p2 = buildPlayDetail(withStep4(ALL_PHASES), "p2");
    const contests = p2.dice.filter((d) => d.kind.startsWith("Arrival contest"));
    expect(contests).toEqual([
      { kind: "Arrival contest", who: "Finn Shaw vs Ada Quinn", roll: "40", modifiers: "", against: "vs 22", margin: 18, tier: "Success", band: "Qb sheds" },
      { kind: "Arrival contest (second arrival)", who: "Finn Shaw vs Ada Quinn", roll: "40", modifiers: "", against: "needs 15", margin: 25, tier: "Success", band: "Rusher sacks" },
    ]);
  });

  it("says when the ball left his hand on a THROW that states it, and nothing on one that does not", () => {
    const released = buildPlayDetail(withStep4([], 2.413), "p1").timeline.find((r) => r.text.startsWith("Throws to"));
    expect(released?.text).toBe("Throws to Wes Reed (bullet, success); ball out at 2.41s");
    expect(buildPlayDetail(FIXTURE, "p1").timeline.find((r) => r.text.startsWith("Throws to"))?.text).toBe("Throws to Wes Reed (bullet, success)");
  });

  it("leaves every other play as it was", () => {
    const changed = withStep4(ALL_PHASES);
    for (const playId of ["p1", "p3", "p4", "p5", "x1", "k1"]) expect(buildPlayDetail(changed, playId)).toEqual(buildPlayDetail(FIXTURE, playId));
  });
});

// ADR-089 step 6 (P9 to P12, P20): the OUT_OF_POCKET throwaway, a decision's direction, the
// scramble drill's rep and a caught escape's hit, in the play detail.
describe("ADR-089 step 6 in the play detail", () => {
  const extra: readonly Loose[] = [
    { type: "QB_DECISION", playId: "p2", payload: { choice: "SCRAMBLE", direction: "LEFT" } },
    { type: "QB_DECISION", playId: "p2", payload: { choice: "HOLD", direction: "RIGHT" } },
    { type: "QB_DECISION", playId: "p2", payload: { choice: "SCRAMBLE" } },
    {
      type: "CHECK",
      playId: "p2",
      payload: {
        checkKind: "scramble_drill", actors: ["te", "fs"], testsAttrs: [], tier: "SUCCESS", margin: 6, band: "IN_FRONT", target: 50, rollRef: "p2/movement/t4:scramble",
        roll: { die: "d100", raw: 56, modifiers: [], total: 56, rngLabel: "p2/movement/t4:drill:te" },
      },
    },
    { type: "QB_HIT", playId: "p2", payload: { qb: "qb", rusher: "de", phase: "SACK", contactSeconds: 3.2, approach: "BLOCKED", from: "BEHIND", seen: true } },
    { type: "THROWAWAY", playId: "p2", payload: { cause: "OUT_OF_POCKET", rollRef: "p2/movement/t9:deadline", outsideTackleBox: true } },
    { type: "THROWAWAY", playId: "p2", payload: { cause: "POCKET_DURESS", rollRef: "r", outsideTackleBox: false } },
  ];
  const at = FIXTURE.events.findIndex((e) => e.event.type === "PLAY_RESULT" && "playId" in e.event && e.event.playId === "p2");
  const changed: GameFile = {
    ...FIXTURE,
    events: [
      ...FIXTURE.events.slice(0, at),
      ...extra.map((n) => ({ ...FIXTURE.events[0]!, event: { ...n, gameId: "g:test" as GameId } as unknown as MatchEvent })),
      ...FIXTURE.events.slice(at),
    ].map((e, seq) => ({ ...e, seq })),
  };
  const detail = buildPlayDetail(changed, "p2");
  const before = buildPlayDetail(FIXTURE, "p2");

  it("words a decision's direction, and says nothing where there is none", () => {
    const decides = detail.timeline.map((t) => t.text).filter((t) => t.startsWith("Decides"));
    expect(decides).toEqual(["Decides: scramble, left", "Decides: hold, right", "Decides: scramble"]);
  });

  it("words the OUT_OF_POCKET throwaway on its own, and the older cause as before", () => {
    const away = detail.timeline.map((t) => t.text).filter((t) => t.startsWith("Throws it away"));
    expect(away).toEqual(["Throws it away outside the pocket", "Throws it away (pocket duress)"]);
  });

  it("lists the scramble_drill CHECK as the drill's rep, with the die and the defender's place", () => {
    const rep = detail.dice.slice(before.dice.length).find((d) => d.kind === "Scramble drill rep");
    expect(rep).toMatchObject({ kind: "Scramble drill rep", who: "Ty Ellis vs Finn Shaw", roll: "56", against: "needs 50", margin: 6, band: "In front" });
  });

  it("words a caught escape's hit at the moment the escape caught him", () => {
    expect(detail.timeline.map((t) => t.text)).toContain("Dez Edge sacks Ada Quinn caught on his escape at 3.20s, from behind [blocked]");
  });

  // P20 for a live catcher: his hit carries his own approach, not BLOCKED, so the escape's CHECK
  // tells it. The engine's order, all on one tick (`caughtContact` in
  // `packages/engine/src/sim/passPlay.ts`, held by the engine's `test/pocketS6.caught.test.ts`): the
  // `scramble` CHECK banded CAUGHT_FROM_BEHIND naming him, his ARRIVED, his `arrival_contest`, then
  // his hit, whose `contactSeconds` is that tick. Typed as contracts have them.
  const [qb, de, fs] = ["qb", "de", "fs"].map((id) => id as PlayerId) as [PlayerId, PlayerId, PlayerId];
  const on = (tick: number) => ({ gameId: "g:test" as GameId, playId: "p2" as PlayId, tick });
  const tickAt = (tick: number): MatchEvent => ({ type: "TICK", ...on(tick), payload: { tick } });
  const escape = (tick: number, band: string, actors: PlayerId[]): MatchEvent => ({
    type: "CHECK",
    ...on(tick),
    payload: {
      checkKind: "scramble",
      actors,
      testsAttrs: [],
      roll: { ...roll(18, 31), rngLabel: `game:g/play:p2/movement/t${tick.toFixed(1)}:scramble` },
      target: 66,
      margin: -35,
      tier: "FAIL" as ResultTier,
      band,
    },
  });
  const arrived = (tick: number, rusher: PlayerId): MatchEvent => ({
    type: "RUSH_THREAT",
    ...on(tick),
    payload: { rusher, alignment: "EDGE", origin: "WON_REP", rollRef: "r", etaTick: tick, state: "ARRIVED", approach: "ARC" },
  });
  const contestLabel = (tick: number, rusher: PlayerId) => `game:g/play:p2/rush/t${tick.toFixed(1)}/${String(rusher)}:contest`;
  const contest = (tick: number, rusher: PlayerId, band: "RUSHER_SACKS" | "QB_SHEDS"): MatchEvent => ({
    type: "CHECK",
    ...on(tick),
    payload: {
      checkKind: "arrival_contest",
      actors: [rusher, qb],
      testsAttrs: [],
      roll: { ...roll(70, 70), rngLabel: contestLabel(tick, rusher) },
      opposedRoll: { ...roll(40, 40), rngLabel: `game:g/play:p2/rush/t${tick.toFixed(1)}/qb:contest:${String(rusher)}` },
      target: 10,
      margin: band === "RUSHER_SACKS" ? 30 : 5,
      tier: "SUCCESS" as ResultTier,
      band,
    },
  });
  const liveHit = (tick: number, rusher: PlayerId, phase: "SACK" | "SHED", contactSeconds: number): MatchEvent => ({
    type: "QB_HIT",
    ...on(tick),
    payload: { qb, rusher, phase, contactSeconds, rollRef: contestLabel(tick, rusher), approach: "ARC", from: "SIDE", seen: true },
  });
  /** Play 2's timeline texts with `added` in front of its result. */
  const p2With = (added: readonly MatchEvent[]): string[] =>
    buildPlayDetail(
      {
        ...FIXTURE,
        events: [
          ...FIXTURE.events.slice(0, at),
          ...added.map((event) => ({ ...FIXTURE.events[0]!, event })),
          ...FIXTURE.events.slice(at),
        ].map((e, seq) => ({ ...e, seq })),
      },
      "p2",
    ).timeline.map((t) => t.text);

  it("words a live catcher's caught escape the same way, told by the escape's CHECK on its tick (P20)", () => {
    const caughtThen = (band: "RUSHER_SACKS" | "QB_SHEDS", phase: "SACK" | "SHED"): string[] =>
      p2With([tickAt(2.5), escape(2.5, "CAUGHT_FROM_BEHIND", [qb, de, fs]), arrived(2.5, de), contest(2.5, de, band), liveHit(2.5, de, phase, 2.5)]);
    expect(caughtThen("RUSHER_SACKS", "SACK")).toContain("Dez Edge sacks Ada Quinn caught on his escape at 2.50s, from the side [round the corner]");
    expect(caughtThen("QB_SHEDS", "SHED")).toContain("Ada Quinn sheds Dez Edge caught on his escape at 2.50s, from the side [round the corner]");
  });

  it("words a live man's hit as an ordinary hit unless a caught escape's CHECK names him, at its time, on its tick, before it", () => {
    const caught = escape(2.5, "CAUGHT_FROM_BEHIND", [qb, de]);
    // The hit is the play's only line that names the quarterback.
    const hitLine = (events: readonly MatchEvent[]): string | undefined => p2With(events).find((t) => t.includes("Ada Quinn"));
    expect([
      // the CHECK does not name him
      hitLine([tickAt(2.5), caught, liveHit(2.5, fs, "SACK", 2.5)]),
      // it names him, at another time
      hitLine([tickAt(2.5), caught, liveHit(2.5, de, "SACK", 2.3)]),
      // a contact he shed on the escape's own tick, before the escape
      hitLine([tickAt(2.5), contest(2.5, de, "QB_SHEDS"), liveHit(2.5, de, "SHED", 2.5), caught]),
      // a contact on a later tick, at the escape's time
      hitLine([tickAt(2.5), caught, tickAt(3), liveHit(3, de, "SACK", 2.5)]),
      // an escape not caught
      hitLine([tickAt(2.5), escape(2.5, "CONTAINED", [qb, de]), liveHit(2.5, de, "SACK", 2.5)]),
    ]).toEqual([
      "Finn Shaw sacks Ada Quinn at 2.50s, from the side [round the corner]",
      "Dez Edge sacks Ada Quinn at 2.30s, from the side [round the corner]",
      "Ada Quinn sheds Dez Edge at 2.50s, from the side [round the corner]",
      "Dez Edge sacks Ada Quinn at 2.50s, from the side [round the corner]",
      "Dez Edge sacks Ada Quinn at 2.50s, from the side [round the corner]",
    ]);
  });
});

// ADR-089 step 7 (P13, P14, P15, P22, P23, P24): the looks, the guesses, the feel for the tackle box,
// the three picks, the slide's and the dodge's effects and the grounding call, in the play detail. No
// game writes a step-7 record before the lift, so each play here is built by hand: every event typed as
// contracts have it, in the order and on the labels the engine writes it (read, not imported: the
// engine's sim/sight.ts, sim/feel.ts, sim/hemmed.ts, sim/grounding.ts, sim/passPlay.ts,
// resolve/contact.ts, resolve/pocketMovement.ts, officials/officials.ts and events.ts, with its
// test/step7Fixtures.ts and calibration's test/s7Fixtures.ts). The PLAY_START carries no rules stamp:
// pocket-1.s7 has none before the lift, and the play detail reads none.
describe("ADR-089 step 7 in the play detail", () => {
  type Check = Extract<MatchEvent, { type: "CHECK" }>["payload"];
  type Threat = Extract<MatchEvent, { type: "RUSH_THREAT" }>["payload"];
  type Hit = Extract<MatchEvent, { type: "QB_HIT" }>["payload"];
  type Decision = Extract<MatchEvent, { type: "QB_DECISION" }>["payload"];
  type Penalty = Extract<MatchEvent, { type: "PENALTY" }>["payload"];
  const G = "g:test" as GameId;
  const PLAY = "s7" as PlayId;
  /** The play's labels' root, as the pass play forks it: `game:<gameId>`, then `play:<n>`. */
  const ROOT = "game:g:test/play:70";
  const [qb, de, fs, cb, lt, lb, rb2, wr, te] = ["qb", "de", "fs", "cb", "lt", "lb", "rb2", "wr", "te"].map((id) => id as PlayerId) as [
    PlayerId, PlayerId, PlayerId, PlayerId, PlayerId, PlayerId, PlayerId, PlayerId, PlayerId,
  ];
  const OFFENSE = "t:01" as TeamId;
  const DEFENSE = "t:00" as TeamId;
  const [agility, awareness, poise, pocketFeel] = ["agility", "awareness", "poise", "pocketFeel"].map((id) => id as AttrId) as [AttrId, AttrId, AttrId, AttrId];

  /** A tick as every step-7 label writes it, to the tenth (`t2.0`). */
  const t = (tick: number): string => `t${tick.toFixed(1)}`;
  const on = (tick: number) => ({ gameId: G, playId: PLAY, tick });
  const tickAt = (tick: number): MatchEvent => ({ type: "TICK", ...on(tick), payload: { tick } });
  /** A d100 as the engine rolls one: the face, each modifier, and the total they make. */
  const d100 = (raw: number, rngLabel: string, modifiers: { source: string; value: number }[] = []): RollDetail => ({
    die: "d100",
    raw,
    total: modifiers.reduce((sum, m) => sum + m.value, raw),
    modifiers,
    rngLabel,
  });
  const check = (tick: number, payload: Check): MatchEvent => ({ type: "CHECK", ...on(tick), payload });
  const threat = (tick: number, payload: Threat): MatchEvent => ({ type: "RUSH_THREAT", ...on(tick), payload });
  const decide = (tick: number, payload: Decision): MatchEvent => ({ type: "QB_DECISION", ...on(tick), payload });
  const hit = (tick: number, payload: Hit): MatchEvent => ({ type: "QB_HIT", ...on(tick), payload });
  const result = (tick: number, yards: number): MatchEvent => ({ type: "PLAY_RESULT", ...on(tick), payload: { yards, turnover: false, clockRunoff: 0 } });

  const lookLabel = (tick: number, rusher: PlayerId, label: "sense" | "return" = "sense") => `${ROOT}/sight/${t(tick)}/${rusher}:${label}`;
  const pickLabel = (tick: number, which: "alarm" | "contact" | "hemmed", rusher?: PlayerId) =>
    which === "hemmed" ? `${ROOT}/movement/${t(tick)}:hemmed` : `${ROOT}/movement/${t(tick)}/${rusher}:${which}`;
  const boxLabel = (tick: number) => `${ROOT}/movement/${t(tick)}:box`;

  /** A look (P13): his d100 plus his awareness against the registration's target, 50 here. */
  const look = (tick: number, rusher: PlayerId, raw: number, band: string, tier: ResultTier, label: "sense" | "return" = "sense"): MatchEvent => {
    const roll = d100(raw, lookLabel(tick, rusher, label), [{ source: "awareness (look)", value: 13 }]);
    return check(tick, { checkKind: "pocket_sense", actors: [qb, rusher], roll, target: 50, tier, band, margin: roll.total - 50, testsAttrs: [awareness] });
  };
  /** His guess at a registered man's time (P22): one bare d100, his miss in percent as the margin, naming the look that registered the man. */
  const feel = (tick: number, rusher: PlayerId, raw: number, miss: number, band: string, tier: ResultTier): MatchEvent =>
    check(tick, {
      checkKind: "pocket_feel",
      actors: [qb, rusher],
      roll: d100(raw, `${ROOT}/sight/${t(tick)}/${rusher}:feel`),
      tier,
      band,
      margin: miss,
      testsAttrs: [pocketFeel],
      rollRef: lookLabel(tick, rusher),
    });
  /** His feel for the box (P22), on the hemmed-in pick's tick: one bare d100 on `:box` against the line / 20 (33 here), OUTSIDE at or below it. */
  const boxFeel = (tick: number, raw: number, band: string, tier: ResultTier): MatchEvent =>
    check(tick, { checkKind: "box_feel", actors: [qb], roll: d100(raw, boxLabel(tick)), target: 33, tier, band, margin: raw - 33, testsAttrs: [pocketFeel] });
  /** A step-7 pick (`pocket_movement`): his d100 plus poise and awareness against 50, as every ranked pick is drawn. */
  const pick = (tick: number, which: "alarm" | "contact" | "hemmed", raw: number, band: string, tier: ResultTier, o: { rusher?: PlayerId; rollRef?: string } = {}): MatchEvent => {
    const roll = d100(raw, pickLabel(tick, which, o.rusher), [
      { source: "Poise (pocket movement)", value: 12 },
      { source: "Awareness (pocket movement)", value: 12 },
    ]);
    return check(tick, {
      checkKind: "pocket_movement",
      actors: [qb],
      roll,
      target: 50,
      tier,
      band,
      margin: roll.total - 50,
      testsAttrs: [poise, awareness],
      ...(o.rollRef === undefined ? {} : { rollRef: o.rollRef }),
    });
  };
  /** A SIDESTEP's dodge (P15): the rusher's d100 plus agility on `:dodge` against the quarterback's plus agility and awareness, boundary 5. */
  const dodge = (tick: number, rusher: PlayerId, raw: number, qbRaw: number, band: string, tier: ResultTier): MatchEvent => {
    const roll = d100(raw, `${ROOT}/rush/${t(tick)}/${rusher}:dodge`, [{ source: "Agility", value: 12 }]);
    const opposedRoll = d100(qbRaw, `${ROOT}/rush/${t(tick)}/${qb}:dodge:${rusher}`, [
      { source: "Agility", value: 12 },
      { source: "Awareness", value: 13 },
    ]);
    return check(tick, { checkKind: "arrival_contest", actors: [rusher, qb], roll, opposedRoll, target: 5, tier, band, margin: roll.total - opposedRoll.total, testsAttrs: [agility, awareness] });
  };
  const contestLabel = (tick: number, rusher: PlayerId, second = false) => `${ROOT}/rush/${t(tick)}/${rusher}:${second ? "contest2" : "contest"}`;
  /** The contact block's contest: rated on `:contest` against the quarterback's face, or the second arrival's bare d100 on `:contest2` against 15. */
  const contest = (tick: number, rusher: PlayerId, raw: number, band: "RUSHER_SACKS" | "QB_SHEDS", tier: ResultTier, qbRaw?: number): MatchEvent =>
    qbRaw === undefined
      ? check(tick, { checkKind: "arrival_contest", actors: [rusher, qb], roll: d100(raw, contestLabel(tick, rusher, true)), target: 15, tier, band, margin: raw - 15, testsAttrs: [] })
      : check(tick, {
          checkKind: "arrival_contest",
          actors: [rusher, qb],
          roll: d100(raw, contestLabel(tick, rusher)),
          opposedRoll: d100(qbRaw, `${ROOT}/rush/${t(tick)}/${qb}:contest:${rusher}`),
          target: 10,
          tier,
          band,
          margin: raw - qbRaw,
          testsAttrs: [],
        });
  /** The escape's roll (a `scramble` CHECK on `movement/t<tick>:scramble`), no `rollRef`. */
  const escape = (tick: number, raw: number, band: string, tier: ResultTier): MatchEvent =>
    check(tick, { checkKind: "scramble", actors: [qb, de], roll: d100(raw, `${ROOT}/movement/${t(tick)}:scramble`), target: 66, tier, band, margin: raw - 66, testsAttrs: [] });
  /** A drill rep at the hemmed-in pick's DRILL: the receiver's d100 against the man on him, naming the pick. */
  const drillRep = (tick: number, receiver: PlayerId, raw: number, band: string, tier: ResultTier): MatchEvent =>
    check(tick, {
      checkKind: "scramble_drill",
      actors: [receiver, cb],
      roll: d100(raw, `${ROOT}/movement/${t(tick)}:drill:${receiver}`),
      target: 50,
      tier,
      band,
      margin: raw - 50,
      testsAttrs: [],
      rollRef: pickLabel(tick, "hemmed"),
    });
  const throwaway = (tick: number, rollRef?: string): MatchEvent => ({
    type: "THROWAWAY",
    ...on(tick),
    payload: { cause: "POCKET_DURESS", ...(rollRef === undefined ? {} : { rollRef }), outsideTackleBox: false },
  });
  /** Intentional grounding (P23): the FOUL on the pick's tick, at the line of scrimmage less his drop, naming the hemmed-in pick. */
  const foul = (tick: number, yardLine: number, flagged: boolean, rollRef = pickLabel(tick, "hemmed")): MatchEvent => ({
    type: "FOUL",
    ...on(tick),
    payload: { kind: "INTENTIONAL_GROUNDING", player: qb, team: OFFENSE, when: "DURING_PLAY", yardLine, rollRef, flagged },
  });
  /** The officials' look at it: one bare d100 on the pick's `/officials` child against round(101 - 100 x 0.95) = 6, naming the pick; no band. */
  const officials = (tick: number, raw: number, tier: ResultTier): MatchEvent =>
    check(tick, { checkKind: "official_sees", actors: [qb], roll: d100(raw, `${pickLabel(tick, "hemmed")}/officials`), target: 6, tier, margin: raw - 6, testsAttrs: [], rollRef: pickLabel(tick, "hemmed") });
  /** The offended team's choice on the flag: a game event, with no `playId` and no tick (ADR-093 F6). */
  const option = (tick: number): MatchEvent => ({
    type: "COACH_DECISION",
    gameId: G,
    payload: { kind: "PENALTY_OPTION", rollRef: pickLabel(tick, "hemmed"), authority: "COACH", team: DEFENSE, choice: "ACCEPT" },
  });
  const flag = (tick: number, enforcement: PenaltyEnforcement, rollRef = pickLabel(tick, "hemmed")): MatchEvent => ({
    type: "PENALTY",
    ...on(tick),
    payload: { kind: "INTENTIONAL_GROUNDING", player: qb, team: OFFENSE, rollRef, freePlay: false, outcome: "ENFORCED", enforcement },
  });
  /** Loss of down and 10 yards from the previous spot, the rulebook's grounding enforcement. */
  const TEN: PenaltyEnforcement = { safety: false, spot: "PREVIOUS_SPOT", yards: 10, halfTheDistance: false, down: "LOSS_OF_DOWN" };

  /** The fixture with one step-7 pass play appended, and the linebacker it adds to the roster. */
  function fileWith(events: readonly MatchEvent[]): GameFile {
    const start: MatchEvent = { type: "PLAY_START", gameId: G, playId: PLAY, payload: { kind: "PASS_PLAY_V1" } };
    const at = FIXTURE.events[0]!.at;
    const added = [start, ...events].map((event, i) => ({ seq: FIXTURE.events.length + i, at, event }));
    return { ...FIXTURE, players: { ...FIXTURE.players, lb: { name: "Lee Banks", position: "LB", team: "t:00" } }, events: [...FIXTURE.events, ...added] };
  }
  const detailOf = (events: readonly MatchEvent[]) => buildPlayDetail(fileWith(events), PLAY);
  const linesOf = (events: readonly MatchEvent[]): string[] => detailOf(events).timeline.map((r) => r.text);

  const REP_DE = `${ROOT}/rush/de:rep/de:rush`;
  const REP_FS = `${ROOT}/rush/fs:rep/fs:rush`;
  const deRep: Threat = { rusher: de, alignment: "EDGE", origin: "WON_REP", rollRef: REP_DE, etaTick: 2.5, state: "TRAVELLING", approach: "ARC" };
  const fsRep: Threat = { rusher: fs, alignment: "INTERIOR", origin: "WON_REP", rollRef: REP_FS, etaTick: 3.5, state: "TRAVELLING", approach: "THROUGH" };
  const pickMods = "Poise (pocket movement) +12, Awareness (pocket movement) +12";

  /**
   * The first half on one play: a look and his guess at the man it registered; the alarm's pick, its
   * SLIDE_POCKET, the man it is off DELAYED (his own `rollRef` kept) and slide-sooner's TRAVELLING for a
   * man he has not registered; that man's contact pick, its SIDESTEP and a won dodge, his DELAYED naming
   * the dodge and his `:return` look; and a look that misses.
   */
  const FIRST_HALF: readonly MatchEvent[] = [
    tickAt(0.5),
    threat(0.5, deRep),
    threat(0.5, fsRep),
    tickAt(1),
    look(1, de, 55, "EARLY", "STRONG_SUCCESS"),
    feel(1, de, 73, 12, "LONG", "SUCCESS"),
    tickAt(1.5),
    pick(1.5, "alarm", 55, "SOUND", "STRONG_SUCCESS", { rusher: de }),
    decide(1.5, { choice: "SLIDE_POCKET", direction: "LEFT" }),
    threat(1.5, { ...deRep, etaTick: 3, state: "DELAYED" }),
    threat(1.5, { ...fsRep, etaTick: 2, state: "TRAVELLING" }),
    tickAt(2),
    threat(2, { ...fsRep, etaTick: 2, state: "ARRIVED" }),
    pick(2, "contact", 40, "SOUND", "SUCCESS", { rusher: fs }),
    decide(2, { choice: "SIDESTEP" }),
    dodge(2, fs, 30, 61, "QB_DODGES", "DECISIVE_FAILURE"),
    threat(2, { ...fsRep, rollRef: `${ROOT}/rush/${t(2)}/fs:dodge`, etaTick: 2.5, state: "DELAYED" }),
    look(2, fs, 45, "LATE", "SUCCESS", "return"),
    tickAt(2.5),
    look(2.5, cb, 10, "MISSED", "STRONG_FAILURE"),
    result(2.5, 0),
  ];

  it("words each look, his guess, the alarm's slide and its effects, the contact pick's sidestep and the won dodge, on their ticks", () => {
    expect(detailOf(FIRST_HALF).timeline).toEqual([
      { tick: "0.5", text: "Dez Edge (edge): travelling, due tick 2.5 [won rep; round the corner]" },
      { tick: "0.5", text: "Finn Shaw (interior): travelling, due tick 3.5 [won rep; straight through]" },
      { tick: "1", text: "Looks at Dez Edge: sees him early" },
      { tick: "1", text: "Guesses Dez Edge's time to reach him: 12% too long" },
      { tick: "1.5", text: "The alarm: slides the pocket left" },
      { tick: "1.5", text: "Decides: slide pocket, left" },
      { tick: "1.5", text: "Dez Edge (edge): delayed [won rep; round the corner]" },
      { tick: "1.5", text: "Finn Shaw (interior): comes sooner after the slide, due tick 2 [straight through]" },
      { tick: "2", text: "Finn Shaw (interior): arrived [won rep; straight through]" },
      { tick: "2", text: "At contact: sidesteps" },
      { tick: "2", text: "Decides: sidestep" },
      { tick: "2", text: "Sidestep: Finn Shaw misses him" },
      { tick: "2", text: "Finn Shaw (interior): delayed by the sidestep [won rep; straight through]" },
      { tick: "2", text: "Looks again at Finn Shaw, who came round behind him: sees him late" },
      { tick: "2.5", text: "Looks at Cal Burke: does not see him" },
      { tick: "2.5", text: "Result: 0 yards" },
    ]);
  });

  it("lists every step-7 die with the dice: the guess with no tier, each pick marked, the dodge marked with both faces", () => {
    expect(detailOf(FIRST_HALF).dice).toEqual([
      { kind: "Look", who: "Ada Quinn vs Dez Edge", roll: "55 → 68", modifiers: "awareness (look) +13", against: "needs 50", margin: 18, tier: "Strong success", band: "Early" },
      { kind: "Guess at his arrival", who: "Ada Quinn vs Dez Edge", roll: "73", modifiers: "", against: "", margin: 12, tier: "", band: "Long" },
      { kind: "Pocket movement (alarm)", who: "Ada Quinn", roll: "55 → 79", modifiers: pickMods, against: "needs 50", margin: 29, tier: "Strong success", band: "Sound" },
      { kind: "Pocket movement (contact)", who: "Ada Quinn", roll: "40 → 64", modifiers: pickMods, against: "needs 50", margin: 14, tier: "Success", band: "Sound" },
      {
        kind: "Arrival contest (sidestep)",
        who: "Finn Shaw vs Ada Quinn",
        roll: "30 → 42",
        modifiers: "Agility +12; against: Agility +12, Awareness +13",
        against: "vs 61 → 86",
        margin: -44,
        tier: "Decisive failure",
        band: "Qb dodges",
      },
      { kind: "Look (came round behind)", who: "Ada Quinn vs Finn Shaw", roll: "45 → 58", modifiers: "awareness (look) +13", against: "needs 50", margin: 8, tier: "Success", band: "Late" },
      { kind: "Look", who: "Ada Quinn vs Cal Burke", roll: "10 → 23", modifiers: "awareness (look) +13", against: "needs 50", margin: -27, tier: "Strong failure", band: "Missed" },
    ]);
  });

  it("words his guess short and exact, and every band the stream has no words for in its own name", () => {
    const lines = linesOf([
      tickAt(1),
      feel(1, de, 20, -8, "SHORT", "FAILURE"),
      feel(1, fs, 50, 0, "EXACT", "TIE"),
      look(1, cb, 60, "SOMETHING_NEW", "SUCCESS"),
      feel(1, cb, 60, 4, "WIDE", "MARGINAL_SUCCESS"),
      boxFeel(1, 50, "UNSURE", "DECISIVE_SUCCESS"),
      dodge(1, de, 50, 40, "BOTH_FALL", "TIE"),
      result(1, 0),
    ]);
    expect(lines).toEqual([
      "Guesses Dez Edge's time to reach him: 8% too short",
      "Guesses Finn Shaw's time to reach him: exactly",
      "Looks at Cal Burke: something new",
      "Guesses Cal Burke's time to reach him: wide",
      "Feels for the tackle box: unsure",
      "Sidestep: Dez Edge (both fall)",
      "Result: 0 yards",
    ]);
  });

  it("words the contact choice's FIGHT, published as HOLD, and a dodge lost at the alarm, whose second-arrival contest takes him", () => {
    const lines = linesOf([
      tickAt(0.5),
      threat(0.5, { ...fsRep, etaTick: 2 }),
      threat(0.5, deRep),
      tickAt(2),
      threat(2, { ...fsRep, etaTick: 2, state: "ARRIVED" }),
      pick(2, "contact", 50, "SOUND", "STRONG_SUCCESS", { rusher: fs }),
      decide(2, { choice: "HOLD" }),
      contest(2, fs, 30, "QB_SHEDS", "STRONG_FAILURE", 50),
      hit(2, { qb, rusher: fs, phase: "SHED", contactSeconds: 2, rollRef: contestLabel(2, fs), approach: "THROUGH", from: "FRONT", seen: true }),
      tickAt(2.5),
      pick(2.5, "alarm", 20, "RUSHED", "FAILURE", { rusher: de }),
      decide(2.5, { choice: "SIDESTEP" }),
      dodge(2.5, de, 90, 20, "RUSHER_CONNECTS", "TOTAL_SUCCESS"),
      threat(2.5, { ...deRep, state: "ARRIVED" }),
      contest(2.5, de, 40, "RUSHER_SACKS", "DECISIVE_SUCCESS"),
      hit(2.5, { qb, rusher: de, phase: "SACK", contactSeconds: 2.5, rollRef: contestLabel(2.5, de, true), approach: "ARC", from: "SIDE", seen: true }),
      result(2.5, -7),
    ]);
    expect(lines).toEqual([
      "Finn Shaw (interior): travelling, due tick 2 [won rep; straight through]",
      "Dez Edge (edge): travelling, due tick 2.5 [won rep; round the corner]",
      "Finn Shaw (interior): arrived [won rep; straight through]",
      "At contact: fights through it",
      "Decides: hold",
      "Ada Quinn sheds Finn Shaw at 2.00s, from the front [straight through]",
      "The alarm: sidesteps",
      "Decides: sidestep",
      "Sidestep: Dez Edge connects",
      "Dez Edge (edge): arrived [won rep; round the corner]",
      "Dez Edge sacks Ada Quinn at 2.50s, from the side [round the corner]",
      "Result: -7 yards",
    ]);
  });

  it("words the alarm's escape by the escape's own CHECK after it on its tick", () => {
    const lines = linesOf([
      tickAt(0.5),
      threat(0.5, deRep),
      tickAt(1.5),
      pick(1.5, "alarm", 10, "PANICKED", "DECISIVE_FAILURE", { rusher: de }),
      escape(1.5, 80, "ESCAPED", "STRONG_SUCCESS"),
      { type: "QB_PURSUIT", ...on(1.5), payload: { sinceTick: 1.5, deadlineTick: 4.5, rollRef: `${ROOT}/movement/${t(1.5)}:scramble` } },
      threat(1.5, { ...deRep, state: "RESET" }),
      decide(1.5, { choice: "SCRAMBLE", direction: "LEFT" }),
      result(1.5, 6),
    ]);
    expect(lines).toEqual([
      "Dez Edge (edge): travelling, due tick 2.5 [won rep; round the corner]",
      "The alarm: tries to escape",
      "Out of the pocket; pursuit due by tick 4.5",
      "Dez Edge (edge): reset [won rep; round the corner]",
      "Decides: scramble, left",
      "Result: 6 yards",
    ]);
  });

  it("names the pick a POCKET_DURESS throwaway names: at the alarm, with a hand on him, hemmed in; any other CHECK or none as before", () => {
    const awayLine = (events: readonly MatchEvent[]) => linesOf(events).find((l) => l.startsWith("Throws it away"));
    const alarm = pickLabel(1.5, "alarm", de);
    const contact = pickLabel(2, "contact", de);
    const hemmed = pickLabel(3, "hemmed");
    const mustAct = `${ROOT}/movement/${t(1.5)}:movement`;
    expect([
      awayLine([tickAt(1.5), pick(1.5, "alarm", 30, "RUSHED", "FAILURE", { rusher: de }), decide(1.5, { choice: "THROWAWAY" }), throwaway(1.5, alarm), result(1.5, 0)]),
      awayLine([tickAt(2), pick(2, "contact", 30, "RUSHED", "FAILURE", { rusher: de }), decide(2, { choice: "THROWAWAY" }), throwaway(2, contact), result(2, 0)]),
      awayLine([tickAt(3), pick(3, "hemmed", 60, "SOUND", "DECISIVE_SUCCESS"), decide(3, { choice: "THROWAWAY" }), throwaway(3, hemmed), result(3, 0)]),
      awayLine([
        tickAt(1.5),
        check(1.5, { checkKind: "pocket_movement", actors: [qb], roll: d100(30, mustAct), target: 50, tier: "FAILURE", band: "RUSHED", margin: -20, testsAttrs: [] }),
        throwaway(1.5, mustAct),
        result(1.5, 0),
      ]),
      awayLine([tickAt(1.5), throwaway(1.5, `${ROOT}/movement/${t(1.5)}/de:alarm`), result(1.5, 0)]),
      awayLine([tickAt(1.5), throwaway(1.5), result(1.5, 0)]),
    ]).toEqual([
      "Throws it away (pocket duress, at the alarm)",
      "Throws it away (pocket duress, with a hand on him)",
      "Throws it away (pocket duress, hemmed in)",
      "Throws it away (pocket duress)",
      "Throws it away (pocket duress)",
      "Throws it away (pocket duress)",
    ]);
    // The contact choice's THROWAWAY in the engine's order: the decision, his hit as he gets there, then the act.
    expect(
      linesOf([
        tickAt(2),
        pick(2, "contact", 30, "RUSHED", "FAILURE", { rusher: de }),
        decide(2, { choice: "THROWAWAY" }),
        hit(2, { qb, rusher: de, phase: "ARRIVAL", contactSeconds: 2, approach: "ARC", from: "SIDE", seen: true }),
        throwaway(2, contact),
        result(2, 0),
      ]),
    ).toEqual([
      "At contact: throws it away",
      "Decides: throwaway",
      "Dez Edge gets to Ada Quinn at 2.00s, from the side [round the corner]",
      "Throws it away (pocket duress, with a hand on him)",
      "Result: 0 yards",
    ]);
  });

  it("words his feel for the box and each hemmed-in option, told by what follows the pick: THROWAWAY, DRILL, LANE and FORCE", () => {
    const hemmed = pickLabel(3, "hemmed");
    const throwawayPlay = linesOf([
      tickAt(3),
      boxFeel(3, 20, "OUTSIDE", "FAILURE"),
      pick(3, "hemmed", 60, "SOUND", "DECISIVE_SUCCESS", { rollRef: boxLabel(3) }),
      decide(3, { choice: "THROWAWAY" }),
      throwaway(3, hemmed),
      result(3, 0),
    ]);
    const drill: readonly MatchEvent[] = [
      tickAt(3),
      boxFeel(3, 80, "INSIDE", "DOMINANT_SUCCESS"),
      pick(3, "hemmed", 60, "SOUND", "DECISIVE_SUCCESS", { rollRef: boxLabel(3) }),
      drillRep(3, wr, 56, "IN_FRONT", "SUCCESS"),
      drillRep(3, te, 30, "TRAILING", "STRONG_FAILURE"),
      decide(3, { choice: "HOLD" }),
      tickAt(3.5),
      result(3.5, 0),
    ];
    const lane = linesOf([tickAt(3), pick(3, "hemmed", 40, "RUSHED", "SUCCESS"), decide(3, { choice: "HOLD" }), tickAt(3.5), result(3.5, 0)]);
    const force = linesOf([
      tickAt(3),
      boxFeel(3, 80, "INSIDE", "DOMINANT_SUCCESS"),
      pick(3, "hemmed", 10, "PANICKED", "DECISIVE_FAILURE", { rollRef: boxLabel(3) }),
      escape(3, 40, "CONTAINED", "STRONG_FAILURE"),
      decide(3, { choice: "HOLD", direction: "RIGHT" }),
      tickAt(3.5),
      result(3.5, 0),
    ]);
    expect(throwawayPlay).toEqual(["Feels he is outside the tackle box (he is inside it)", "Hemmed in: throws it away", "Decides: throwaway", "Throws it away (pocket duress, hemmed in)", "Result: 0 yards"]);
    expect(linesOf(drill)).toEqual(["Feels he is inside the tackle box", "Hemmed in: runs the scramble drill (2 reps)", "Decides: hold", "Result: 0 yards"]);
    expect(lane).toEqual(["Hemmed in: holds (for a lane, or a drill with nobody to rep)", "Decides: hold", "Result: 0 yards"]);
    expect(force).toEqual(["Feels he is inside the tackle box", "Hemmed in: tries to force his way out", "Decides: hold, right", "Result: 0 yards"]);
    // A single rep, and the drill's dice: his feel for the box, the pick marked, each rep marked as the hemmed-in DRILL's.
    expect(linesOf([tickAt(3), pick(3, "hemmed", 60, "SOUND", "DECISIVE_SUCCESS"), drillRep(3, wr, 56, "IN_FRONT", "SUCCESS"), decide(3, { choice: "HOLD" }), result(3, 0)])).toContain(
      "Hemmed in: runs the scramble drill (1 rep)",
    );
    expect(detailOf(drill).dice.map((d) => [d.kind, d.who, d.roll, d.against, d.margin, d.band])).toEqual([
      ["Feel for the box", "Ada Quinn", "80", "needs 33", 47, "Inside"],
      ["Pocket movement (hemmed in)", "Ada Quinn", "60 → 84", "needs 50", 34, "Sound"],
      ["Scramble drill rep (hemmed in)", "Wes Reed vs Cal Burke", "56", "needs 50", 6, "In front"],
      ["Scramble drill rep (hemmed in)", "Ty Ellis vs Cal Burke", "30", "needs 50", -20, "Trailing"],
    ]);
  });

  /** A wrong throwaway at the hemmed-in pick under CALL, in the engine's order, all before PLAY_RESULT; the play's own result an incomplete pass. */
  const grounding = (o: { yardLine?: number; flagged?: boolean; officialsRaw?: number; enforcement?: PenaltyEnforcement; withOption?: boolean } = {}): MatchEvent[] => {
    const flagged = o.flagged ?? true;
    return [
      tickAt(3),
      boxFeel(3, 20, "OUTSIDE", "FAILURE"),
      pick(3, "hemmed", 60, "SOUND", "DECISIVE_SUCCESS", { rollRef: boxLabel(3) }),
      decide(3, { choice: "THROWAWAY" }),
      throwaway(3, pickLabel(3, "hemmed")),
      foul(3, o.yardLine ?? 23, flagged),
      officials(3, o.officialsRaw ?? (flagged ? 64 : 3), flagged ? "DOMINANT_SUCCESS" : "MARGINAL_FAILURE"),
      ...(flagged ? [...(o.withOption === false ? [] : [option(3)]), flag(3, o.enforcement ?? TEN)] : []),
      result(3, 0),
    ];
  };

  it("words the grounding call: the FOUL where he threw it, naming the hemmed-in pick, the officials' look with the dice, and the flag's ruling", () => {
    const d = detailOf(grounding());
    expect(d.timeline.map((r) => r.text)).toEqual([
      "Feels he is outside the tackle box (he is inside it)",
      "Hemmed in: throws it away",
      "Decides: throwaway",
      "Throws it away (pocket duress, hemmed in)",
      "Foul: Intentional grounding by Ada Quinn at own 23 (the hemmed-in pick): flagged",
      "Penalty: Intentional grounding on Ada Quinn (the hemmed-in pick): 10 yards and loss of down, accepted",
      "Result: 0 yards",
    ]);
    expect(d.timeline.every((r) => r.tick === "3")).toBe(true);
    expect(d.dice.find((r) => r.kind === "Officials' look")).toEqual({
      kind: "Officials' look",
      who: "Ada Quinn",
      roll: "64",
      modifiers: "",
      against: "needs 6",
      margin: 58,
      tier: "Dominant success",
      band: "",
    });
    // The PENALTY_OPTION is a game event with no playId (ADR-093 F6), so it is no part of the play's detail.
    expect(detailOf(grounding({ withOption: false }))).toEqual(d);
  });

  // The rulebook's grounding enforcements (`rulebook/enforce.ts`, `toPenalty`): from the previous spot, with the yards
  // to the new spot, the worse of 10 cut to half the distance and the spot of the pass; a safety from his end zone is
  // SPOT_OF_FOUL with the yards from the previous spot to the goal line.
  it("words an unflagged foul, half the distance, the spot of the pass, and a safety from his own end zone", () => {
    const callLines = (o: Parameters<typeof grounding>[0]) => linesOf(grounding(o)).filter((l) => l.startsWith("Foul:") || l.startsWith("Penalty:"));
    expect(callLines({ flagged: false })).toEqual(["Foul: Intentional grounding by Ada Quinn at own 23 (the hemmed-in pick): no flag"]);
    // Snapped at his own 15, thrown from his own 8: half the distance, 7.5 yards.
    expect(callLines({ yardLine: 8, enforcement: { safety: false, spot: "PREVIOUS_SPOT", yards: 7.5, halfTheDistance: true, down: "LOSS_OF_DOWN" } })).toEqual([
      "Foul: Intentional grounding by Ada Quinn at own 8 (the hemmed-in pick): flagged",
      "Penalty: Intentional grounding on Ada Quinn (the hemmed-in pick): 7.5 yards (half the distance) and loss of down, accepted",
    ]);
    // Snapped at the 50, thrown from his own 35: the spot of the pass, 15 yards back, is worse than 10.
    expect(callLines({ yardLine: 35, enforcement: { safety: false, spot: "PREVIOUS_SPOT", yards: 15, halfTheDistance: false, down: "LOSS_OF_DOWN" } })).toEqual([
      "Foul: Intentional grounding by Ada Quinn at own 35 (the hemmed-in pick): flagged",
      "Penalty: Intentional grounding on Ada Quinn (the hemmed-in pick): 15 yards and loss of down, accepted",
    ]);
    // Snapped at his own 5, thrown from 2 yards deep in his end zone.
    expect(callLines({ yardLine: -2, enforcement: { safety: true, spot: "SPOT_OF_FOUL", yards: 5 } })).toEqual([
      "Foul: Intentional grounding by Ada Quinn in the offense's end zone (the hemmed-in pick): flagged",
      "Penalty: Intentional grounding on Ada Quinn (the hemmed-in pick): safety",
    ]);
  });

  it("looks a FOUL's and a PENALTY's rollRef up among the play's CHECKs whatever their kind, and names none it cannot find", () => {
    const holdLabel = `${ROOT}/penalty/${t(1)}/lt:holding`;
    const mustAct = `${ROOT}/movement/${t(1)}:movement`;
    const holding = (rollRef: string, outcome: "DECLINED" | "OFFSET"): MatchEvent => ({
      type: "PENALTY",
      ...on(1),
      payload: { kind: "OFFENSIVE_HOLDING", player: lt, team: OFFENSE, rollRef, freePlay: false, outcome },
    });
    const lines = linesOf([
      tickAt(1),
      check(1, { checkKind: "penalty_check", actors: [lt], roll: d100(97, holdLabel), target: 95, tier: "MARGINAL_SUCCESS", band: "FOUL", margin: 2, testsAttrs: [] }),
      check(1, { checkKind: "pocket_movement", actors: [qb], roll: d100(30, mustAct), target: 50, tier: "FAILURE", band: "RUSHED", margin: -20, testsAttrs: [] }),
      { type: "FOUL", ...on(1), payload: { kind: "OFFENSIVE_HOLDING", player: lt, team: OFFENSE, when: "DURING_PLAY", yardLine: 25, rollRef: holdLabel, flagged: true } },
      holding(holdLabel, "DECLINED"),
      holding(mustAct, "OFFSET"),
      holding(`${ROOT}/penalty/${t(1)}/lt:nothing`, "DECLINED"),
      { type: "FOUL", ...on(1), payload: { kind: "OFFENSIVE_HOLDING", player: lt, team: OFFENSE, when: "DURING_PLAY", yardLine: 101, rollRef: "nowhere", flagged: false } },
      result(1, 0),
    ]);
    expect(lines.filter((l) => l.startsWith("Foul:") || l.startsWith("Penalty:"))).toEqual([
      "Foul: Offensive holding by Lou Tate at own 25 (the penalty check): flagged",
      "Penalty: Offensive holding on Lou Tate (the penalty check): declined",
      "Penalty: Offensive holding on Lou Tate (the pocket movement): offsetting",
      "Penalty: Offensive holding on Lou Tate: declined",
      "Foul: Offensive holding by Lou Tate in the defense's end zone: no flag",
    ]);
  });

  it("says every ruling a flag can carry, from its own fields", () => {
    // flagRuling reads only the outcome and the enforcement, so one kind serves every shape the contract has here.
    const base = { kind: "INTENTIONAL_GROUNDING" as const, player: qb, team: OFFENSE, rollRef: "r", freePlay: false };
    const enforced = (enforcement: PenaltyEnforcement): Penalty => ({ ...base, outcome: "ENFORCED", enforcement });
    expect([
      flagRuling({ ...base, outcome: "DECLINED" }),
      flagRuling({ ...base, outcome: "OFFSET" }),
      flagRuling({ ...base, outcome: "SUPERSEDED" }),
      flagRuling(enforced({ safety: true, spot: "SPOT_OF_FOUL", yards: 3 })),
      flagRuling(enforced({ safety: false, spot: "PREVIOUS_SPOT", yards: 5, halfTheDistance: false, down: "YARDS_ONLY" })),
      flagRuling(enforced({ safety: false, spot: "PREVIOUS_SPOT", yards: 1, halfTheDistance: true, down: "AUTOMATIC_FIRST_DOWN" })),
      flagRuling(enforced({ safety: false, spot: "SPOT_OF_FOUL", yards: 15, halfTheDistance: false, down: "AUTOMATIC_FIRST_DOWN" })),
      flagRuling(enforced({ safety: false, spot: "END_OF_RUN", yards: 10, halfTheDistance: false, down: "YARDS_ONLY" })),
      flagRuling(enforced({ safety: false, spot: "SUCCEEDING_SPOT", yards: 15, halfTheDistance: false, down: "AUTOMATIC_FIRST_DOWN" })),
      // A newer file's names, which this viewer has no words for, in their own names (cast: no such member exists).
      flagRuling({ ...base, outcome: "WAIVED" } as unknown as Penalty),
      flagRuling(enforced({ safety: false, spot: "MID_FIELD", yards: 5, halfTheDistance: false, down: "REPLAY_DOWN" } as unknown as PenaltyEnforcement)),
    ]).toEqual([
      "declined",
      "offsetting",
      "superseded",
      "safety",
      "5 yards, accepted",
      "1 yard (half the distance) and an automatic first down, accepted",
      "15 yards from the spot of the foul and an automatic first down, accepted",
      "10 yards from the end of the run, accepted",
      "15 yards from the succeeding spot and an automatic first down, accepted",
      "waived",
      "5 yards from mid field (replay down), accepted",
    ]);
  });

  it("words a TRAVELLING the step-up publishes again as its doing, never as a beaten late block, and any other TRAVELLING by its origin", () => {
    const PICKUP = `${ROOT}/presnap/pickup/rb2:pickup`;
    const late: readonly MatchEvent[] = [
      check(0, {
        checkKind: "blitz_pickup",
        actors: [rb2, lb],
        roll: d100(35, PICKUP),
        opposedRoll: d100(40, `${ROOT}/presnap/pickup/lb:blitz`),
        tier: "FAILURE",
        band: "RAN_THROUGH",
        margin: -5,
        testsAttrs: [],
      }),
      check(0, { checkKind: "pass_rush_beat", actors: [lb, rb2], roll: { die: "uniform", raw: 0.7, total: 0.7, modifiers: [], rngLabel: `${ROOT}/rush/beat/${PICKUP}` }, tier: "MARGINAL_SUCCESS", margin: 4, testsAttrs: [], rollRef: PICKUP }),
      tickAt(1.5),
    ];
    const lbBeaten: Threat = { rusher: lb, alignment: "INTERIOR", origin: "PICKUP_LOST", rollRef: PICKUP, etaTick: 3, state: "TRAVELLING", approach: "THROUGH" };
    const stepUp = decide(2, { choice: "STEP_UP" });
    const sooner = threat(2, { ...lbBeaten, etaTick: 2.5 });
    const lbLines = (events: readonly MatchEvent[]) => linesOf([...late, threat(1.5, lbBeaten), ...events, result(2.5, 0)]).filter((l) => l.startsWith("Lee Banks"));
    expect(lbLines([tickAt(2), stepUp, sooner])).toEqual([
      "Lee Banks (interior): beats Rob Bell's late block, travelling, due tick 3 [pickup lost; straight through]",
      "Lee Banks (interior): comes sooner after the step-up, due tick 2.5 [straight through]",
    ]);
    // A CHECK between them, or another tick, and the TRAVELLING is the line battle's, worded by its origin as before.
    const beatenAgain = "Lee Banks (interior): beats Rob Bell's late block, travelling, due tick 2.5 [pickup lost; straight through]";
    expect(lbLines([tickAt(2), stepUp, look(2, lb, 70, "EARLY", "STRONG_SUCCESS"), sooner])[1]).toBe(beatenAgain);
    expect(lbLines([tickAt(2), stepUp, tickAt(2.5), threat(2.5, { ...lbBeaten, etaTick: 2.5 })])[1]).toBe(beatenAgain);
    expect(lbLines([tickAt(2), decide(2, { choice: "HOLD" }), sooner])[1]).toBe(beatenAgain);
    // A DELAYED after the step-up is not a TRAVELLING published again.
    expect(lbLines([tickAt(2), stepUp, threat(2, { ...lbBeaten, etaTick: 3.5, state: "DELAYED" })])[1]).toBe("Lee Banks (interior): delayed [pickup lost; straight through]");
  });

  /** A saved pocket-1.s7 corpus, once the lift lets one be saved: FF_PLAYLOG_GAMES under FF_PLAYLOG_RULES=pocket-1.s7 (P-21's switches). */
  const S7_GAMES = process.env["FF_PLAYLOG_RULES"] === "pocket-1.s7" ? process.env["FF_PLAYLOG_GAMES"] : undefined;

  /**
   * The dice row a step-7 CHECK must have, by its kind and label as the engine writes them; undefined for any other CHECK
   * (a `pocket_movement` CHECK that is none of the three picks among them).
   */
  const step7DiceName = (p: Check): string | undefined => {
    const label = p.roll?.rngLabel ?? "";
    switch (p.checkKind) {
      case "pocket_sense":
        return label.endsWith(":return") ? "Look (came round behind)" : "Look";
      case "pocket_feel":
        return "Guess at his arrival";
      case "box_feel":
        return "Feel for the box";
      case "official_sees":
        return "Officials' look";
      case "pocket_movement":
        return label.endsWith(":alarm") ? "Pocket movement (alarm)" : label.endsWith(":contact") ? "Pocket movement (contact)" : label.endsWith(":hemmed") ? "Pocket movement (hemmed in)" : undefined;
      case "arrival_contest":
        return label.endsWith(":dodge") ? "Arrival contest (sidestep)" : undefined;
      case "scramble_drill":
        return p.rollRef?.endsWith(":hemmed") === true ? "Scramble drill rep (hemmed in)" : undefined;
      default:
        return undefined;
    }
  };

  /**
   * What the play detail leaves unsaid of a game's step-7 records, one line each, naming the play: a FOUL or a PENALTY
   * with no line of its own, or whose line names no CHECK (plan 2.15: its `rollRef` is looked up among the play's
   * CHECKs whatever their kind), and a step-7 CHECK with no dice row under its own name; `seen` counts the records
   * read. Written for the lift, when a pocket-1.s7 game can be saved (below), and proved now on the hand-built plays.
   */
  function step7Unsaid(file: GameFile, detail: (file: GameFile, playId: string) => ReturnType<typeof buildPlayDetail> = buildPlayDetail): { unsaid: string[]; seen: number } {
    const unsaid: string[] = [];
    let seen = 0;
    const plays = [...new Set(file.events.flatMap(({ event }) => ("playId" in event && event.playId !== undefined ? [event.playId] : [])))];
    for (const playId of plays) {
      const events = eventsOfPlay(file, playId);
      const { timeline, dice } = detail(file, playId);
      const flags = events.filter((e) => e.type === "FOUL" || e.type === "PENALTY").length;
      const flagLines = timeline.filter((r) => /^(Foul|Penalty): /.test(r.text));
      if (flagLines.length !== flags) unsaid.push(`${playId}: ${flags} FOUL and PENALTY events, ${flagLines.length} lines`);
      for (const r of flagLines) if (!/ \(the [^)]+\): /.test(r.text)) unsaid.push(`${playId}: "${r.text}" names no CHECK`);
      const want = new Map<string, number>();
      for (const e of events) {
        const name = e.type === "CHECK" ? step7DiceName(e.payload) : undefined;
        if (name !== undefined) want.set(name, (want.get(name) ?? 0) + 1);
      }
      for (const [name, n] of want) {
        const rows = dice.filter((r) => r.kind === name).length;
        if (rows !== n) unsaid.push(`${playId}: ${n} ${n === 1 ? "CHECK" : "CHECKs"} for "${name}", ${rows} dice ${rows === 1 ? "row" : "rows"}`);
      }
      seen += flags + [...want.values()].reduce((a, b) => a + b, 0);
    }
    return { unsaid, seen };
  }

  it("leaves nothing of the step-7 records unsaid on the hand-built plays, and names a flag with no CHECK or a step-7 die with no row", () => {
    expect(step7Unsaid(fileWith(FIRST_HALF))).toEqual({ unsaid: [], seen: 7 });
    expect(step7Unsaid(fileWith(grounding()))).toEqual({ unsaid: [], seen: 5 });
    const lost = grounding().map((e) => (e.type === "FOUL" ? foul(3, 23, true, `${ROOT}/movement/${t(3)}:nowhere`) : e));
    expect(step7Unsaid(fileWith(lost)).unsaid).toEqual(['s7: "Foul: Intentional grounding by Ada Quinn at own 23: flagged" names no CHECK']);
    const noOfficials = (file: GameFile, playId: string) => {
      const d = buildPlayDetail(file, playId);
      return { ...d, dice: d.dice.filter((r) => r.kind !== "Officials' look") };
    };
    expect(step7Unsaid(fileWith(grounding()), noOfficials).unsaid).toEqual(['s7: 1 CHECK for "Officials\' look", 0 dice rows']);
  });

  it.skipIf(S7_GAMES === undefined)(
    "at the lift: leaves nothing of the step-7 records unsaid on each saved pocket-1.s7 game in FF_PLAYLOG_GAMES (skipped until the lift: before it no game writes a step-7 record)",
    () => {
      const dir = S7_GAMES ?? "";
      const names = readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "index.json").sort();
      let seen = 0;
      const unsaid = names.flatMap((name) => {
        const read = step7Unsaid(parseGameFile(readFileSync(join(dir, name), "utf8")));
        seen += read.seen;
        return read.unsaid.map((line) => `${name}: ${line}`);
      });
      expect(names.length).toBeGreaterThan(0);
      expect(seen).toBeGreaterThan(0);
      expect(unsaid).toEqual([]);
    },
  );

  it("leaves every play of the file it is added to as it was", () => {
    const changed = fileWith(FIRST_HALF);
    for (const playId of ["p1", "p2", "p3", "p4", "p5", "x1", "k1"]) expect(buildPlayDetail(changed, playId)).toEqual(buildPlayDetail(FIXTURE, playId));
  });
});
