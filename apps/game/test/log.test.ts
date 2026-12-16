/**
 * The play log, drive chart and box score over a hand-built game (`fixture.ts`). They word what
 * the stream says; these check the wording, where each line lands, and that nothing is invented.
 */
import { describe, expect, it } from "vitest";
import type { MatchEvent } from "@ff/contracts";
import { readBoxScore } from "../src/boxScore.js";
import { readDriveChart } from "../src/driveChart.js";
import type { GameFile } from "../src/gameFile.js";
import { buildPlayLog, readSnap } from "../src/playLog.js";
import { clock, downAndDistance, gain, gapWords, kickSpot, quarter, sentenceCase, spot } from "../src/words.js";
import { FIXTURE } from "./fixture.js";

describe("words", () => {
  it("says field position, clock and gains the way football does", () => {
    expect([spot(30), spot(50), spot(68)]).toEqual(["own 30", "the 50", "opp 32"]);
    expect([kickSpot(25), kickSpot(50), kickSpot(70)]).toEqual(["their own 25", "the 50", "the kicking team's 30"]);
    expect([clock(893), clock(7.5), clock(-1)]).toEqual(["14:53", "0:07", "0:00"]);
    expect(downAndDistance(3, 7, 68)).toBe("3rd & 7 at opp 32");
    expect(downAndDistance(1, 10, 92)).toBe("1st & Goal at opp 8");
    expect([gain(0), gain(1), gain(12), gain(-3)]).toEqual(["for no gain", "for 1 yard", "for 12 yards", "for a loss of 3"]);
    expect(gapWords("RIGHT-C")).toBe("right C gap");
    expect([quarter(1), quarter(5), quarter(6)]).toEqual(["Q1", "OT", "OT2"]);
    expect(sentenceCase("TURNOVER_ON_DOWNS")).toBe("Turnover on downs");
  });
});

describe("buildPlayLog", () => {
  const log = buildPlayLog(FIXTURE);
  const [d1, d2] = log.drives;

  it("opens with the coin toss; the opening kickoff leads the first drive", () => {
    expect(log.opening.map((l) => l.text)).toEqual(["Away Town Visitors win the toss and will receive."]);
    expect(d1!.lines[0]!.text).toBe("Hal Kemp kicks off. Touchback.");
  });

  it("heads and closes each drive from DRIVE_START and DRIVE_END", () => {
    expect(d1!.heading).toBe("Away Town Visitors ball at the own 30, Q1 15:00, after the opening kickoff");
    expect(d1!.summary).toBe("4 plays, 18 yards, 1:30 · Interception");
    expect(d2!.heading).toContain("after an interception");
    expect(d2!.summary).toBe("1 play, 60 yards, 0:05 · Touchdown");
  });

  it("words each kind of snap, with its situation, clock and calls", () => {
    const [, complete, sack, drop, pick] = d1!.lines;
    expect(complete).toMatchObject({
      playId: "p1",
      when: "Q1 15:00",
      situation: "1st & 10 at own 30",
      text: "Ada Quinn complete to Wes Reed for 25 yards, pocket collapsing.",
      calls: "Spot Option vs Cover 1 (Show 2, Smoke)",
      tags: ["pressure", "big"],
    });
    expect(sack).toMatchObject({ text: "Ada Quinn sacked by Dez Edge for a loss of 7.", tags: ["sack"] });
    expect(drop!.text).toBe("Ada Quinn incomplete, intended for Ty Ellis (dropped).");
    expect(pick).toMatchObject({ text: "Ada Quinn intercepted by Cal Burke, intended for Wes Reed.", tags: ["turnover"] });
  });

  it("puts the extra point on the scoring drive, and keeps a last kickoff with no drive after it", () => {
    expect(d2!.lines.map((l) => [l.text, l.tags])).toEqual([
      ["Ray Banks runs right B gap for 60 yards. Touchdown!", ["score", "big"]],
      ["Hal Kemp's extra point is good.", ["score"]],
      ["Hal Kemp kicks off, Kai Ross returns 22 yards to their own 25.", []],
    ]);
  });

  it("skips event kinds it has never seen", () => {
    expect(log.drives.flatMap((d) => d.lines).some((l) => l.text.includes("future"))).toBe(false);
  });

  it("reads PLAY_START defensively: a missing piece is left out, not guessed", () => {
    expect(readSnap({ kind: "PASS_PLAY_V1" })).toMatchObject({ kind: "PASS_PLAY_V1", down: undefined, offenseCall: undefined, defenseTags: [] });
    expect(readSnap(null).kind).toBe("UNKNOWN");
  });
});

describe("readDriveChart", () => {
  it("is DRIVE_START and DRIVE_END, one row per drive", () => {
    expect(readDriveChart(FIXTURE)).toEqual([
      { number: 1, offense: "t:01", team: "Away Town Visitors", started: "Q1 15:00", from: "own 30", plays: 4, yards: 18, time: "1:30", result: "Interception", points: 0 },
      { number: 2, offense: "t:00", team: "Home City Hosts", started: "Q1 13:30", from: "own 40", plays: 1, yards: 60, time: "0:05", result: "Touchdown", points: 6 },
    ]);
  });
});

describe("readBoxScore", () => {
  it("sorts the engine's statlines into tables, away team first, and adds nothing up", () => {
    const [away, home] = readBoxScore(FIXTURE);
    expect(away!.team.id).toBe("t:01");
    expect(away!.tables.map((t) => t.title)).toEqual(["Passing", "Receiving"]);
    expect(away!.tables[0]!.rows).toEqual([{ player: "Ada Quinn", cells: ["1/3", 25, 0, 1, 1, 7] }]);
    expect(away!.tables[1]!.rows.map((r) => r.player)).toEqual(["Wes Reed", "Ty Ellis"]);
    expect(home!.tables.map((t) => t.title)).toEqual(["Rushing", "Defense", "Kicking"]);
    expect(home!.tables[2]!.rows).toEqual([{ player: "Hal Kemp", cells: ["0/0", "1/1", 0, 0] }]);
  });
});

// ADR-089 §9: the pocket fix adds kinds this viewer has never seen: a CHECK kind (`pass_rush_beat`,
// P2), an event (`QB_HIT`, P7) and two decision choices (`SLIDE_POCKET`, `SIDESTEP`; P14, P15). The
// design says they render as skipped unknown kinds rather than crash (INFERRED from this file's
// header); `ui-layout` confirmed it here at step 0. They are built loosely, as a newer engine's file
// would carry them, because the contracts did not have them then. Since ADR-089 step 4 (P7 in
// contracts) the log words a `QB_HIT`; the step-4 describe below builds them as contracts have them.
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

  it("are in the stream", () => {
    const types = changed.events.map((e) => e.event.type as string);
    expect(types.filter((t) => t === "QB_HIT")).toHaveLength(2);
    expect(changed.events.length).toBe(FIXTURE.events.length + 5);
  });

  it("render without throwing; the play log words the QB_HIT (ADR-089 P7) and nothing else moves", () => {
    expect(() => buildPlayLog(changed)).not.toThrow();
    const before = buildPlayLog(FIXTURE);
    const after = buildPlayLog(changed);
    // Play 1's THROWING hit is worded; play 2's ARRIVAL is the sacker's own, so its line stands.
    expect(after.drives[0]!.lines[1]!.text).toBe("Ada Quinn complete to Wes Reed for 25 yards, hit as he threw by Dez Edge, pocket collapsing.");
    expect(after.drives[0]!.lines[2]!.text).toBe(before.drives[0]!.lines[2]!.text);
    const withoutP1 = (log: typeof before) => log.drives.map((d) => d.lines.filter((l) => l.playId !== "p1"));
    expect(withoutP1(after)).toEqual(withoutP1(before));
    expect(readDriveChart(changed)).toEqual(readDriveChart(FIXTURE));
    expect(readBoxScore(changed)).toEqual(readBoxScore(FIXTURE));
  });
});

// ADR-089 step 4 (P6, P7, P8 in contracts): a quarterback hit, the arrival contest and the release
// in the play log. Typed as contracts have them; put into the fixture's plays 1 and 2.
const STEP4_KINDS: Readonly<Record<string, readonly Loose[]>> = {
  p1: [
    { type: "QB_HIT", playId: "p1", payload: { qb: "qb", rusher: "fs", phase: "ARRIVAL", contactSeconds: 2.1, approach: "FREE", from: "SIDE", seen: true } },
    {
      type: "CHECK",
      playId: "p1",
      payload: {
        checkKind: "arrival_contest", actors: ["lt", "qb"], testsAttrs: [], tier: "FAIL", margin: -12, band: "QB_SHEDS", target: 0,
        roll: { die: "d100", raw: 30, modifiers: [], total: 30, rngLabel: "p1/t2/lt:contest" },
      },
    },
    { type: "QB_HIT", playId: "p1", payload: { qb: "qb", rusher: "lt", phase: "SHED", contactSeconds: 2.25, rollRef: "p1/t2/lt:contest", from: "FRONT", seen: true } },
    { type: "QB_HIT", playId: "p1", payload: { qb: "qb", rusher: "de", phase: "THROWING", contactSeconds: 2.4, approach: "ARC", from: "BEHIND", seen: true } },
  ],
  p2: [
    {
      type: "CHECK",
      playId: "p2",
      payload: {
        checkKind: "arrival_contest", actors: ["fs", "qb"], testsAttrs: [], tier: "SUCCESS", margin: 20, band: "RUSHER_SACKS", target: 15,
        roll: { die: "d100", raw: 35, modifiers: [], total: 35, rngLabel: "p2/t3/fs:contest2" },
      },
    },
    { type: "QB_HIT", playId: "p2", payload: { qb: "qb", rusher: "fs", phase: "SACK", contactSeconds: 3.05, rollRef: "p2/t3/fs:contest2", from: "BEHIND", seen: true } },
  ],
};

/** The fixture with step 4's kinds before plays 1 and 2's THROW (p1) and result (p2), and p1's THROW released at 2.413s. */
function withStep4Kinds(file: GameFile): GameFile {
  const events = file.events.flatMap((e) => {
    const playId = "playId" in e.event ? String(e.event.playId) : undefined;
    const anchor = (playId === "p1" && e.event.type === "THROW") || (playId === "p2" && e.event.type === "PLAY_RESULT");
    const added = anchor && playId !== undefined ? (STEP4_KINDS[playId] ?? []) : [];
    const event = playId === "p1" && e.event.type === "THROW" ? ({ ...e.event, payload: { ...e.event.payload, releaseSeconds: 2.413 } } as MatchEvent) : e.event;
    return [...added.map((n) => ({ ...e, event: { ...n, gameId: e.event.gameId } as unknown as MatchEvent })), { ...e, event }];
  });
  return { ...file, events: events.map((e, seq) => ({ ...e, seq })) };
}

describe("ADR-089 step 4 in the play log: QB_HIT, arrival_contest and THROW.releaseSeconds", () => {
  const changed = withStep4Kinds(FIXTURE);

  it("words the release, then each hit in stream order: a free man who got to him, a man shed, a hit as he threw", () => {
    expect(buildPlayLog(changed).drives[0]!.lines[1]!.text).toBe(
      "Ada Quinn complete to Wes Reed for 25 yards, ball out at 2.41s, Finn Shaw got to him, shed Lou Tate, hit as he threw by Dez Edge, pocket collapsing.",
    );
  });

  it("credits the sack to the SACK hit's rusher (the man the arrival contest credits), not the last ARRIVED threat", () => {
    expect(buildPlayLog(changed).drives[0]!.lines[2]!.text).toBe("Ada Quinn sacked by Finn Shaw for a loss of 7.");
    expect(buildPlayLog(FIXTURE).drives[0]!.lines[2]!.text).toBe("Ada Quinn sacked by Dez Edge for a loss of 7.");
  });

  it("an ARRIVAL by a rusher who also has another hit, or who is the sacker, adds nothing", () => {
    const twice = withStep4Kinds(FIXTURE);
    const p1Hits = twice.events.filter((e) => e.event.type === "QB_HIT" && "playId" in e.event && String(e.event.playId) === "p1");
    expect(p1Hits).toHaveLength(3);
    // Dez Edge's ARRIVAL beside his THROWING hit, and Finn Shaw's ARRIVAL on the play he sacks.
    const extra = (playId: string, rusher: string): Loose => ({ type: "QB_HIT", playId, payload: { qb: "qb", rusher, phase: "ARRIVAL", contactSeconds: 1 } });
    const more = {
      ...twice,
      events: twice.events
        .flatMap((e) => {
          const playId = "playId" in e.event ? String(e.event.playId) : undefined;
          const add = e.event.type === "PLAY_RESULT" && (playId === "p1" || playId === "p2") ? [extra(playId, playId === "p1" ? "de" : "fs")] : [];
          return [...add.map((n) => ({ ...e, event: { ...n, gameId: e.event.gameId } as unknown as MatchEvent })), e];
        })
        .map((e, seq) => ({ ...e, seq })),
    };
    expect(buildPlayLog(more)).toEqual(buildPlayLog(twice));
  });

  it("leaves the drive chart and the box score as they were", () => {
    expect(readDriveChart(changed)).toEqual(readDriveChart(FIXTURE));
    expect(readBoxScore(changed)).toEqual(readBoxScore(FIXTURE));
  });
});

// ADR-093 F3: a flag in the play log. Nothing in the engine writes one yet, so the flags here are
// built as a later engine's file would carry them: inside the play, before its PLAY_RESULT (the
// order the PENALTY doc pins).
type Added = { type: string; payload: unknown; playId?: string };

/** The fixture with `added` put in front of play 3's result (the dropped pass), seq renumbered. */
function withBeforePlay3Result(file: GameFile, added: readonly Added[]): GameFile {
  const events = file.events.flatMap((e) => {
    const playId = "playId" in e.event ? e.event.playId : undefined;
    const before = e.event.type === "PLAY_RESULT" && String(playId) === "p3" ? added : [];
    return [...before.map((n) => ({ ...e, event: { ...n, gameId: e.event.gameId } as unknown as MatchEvent })), e];
  });
  return { ...file, events: events.map((e, seq) => ({ ...e, seq })) };
}

/** A defensive offside on Dez Edge (the home defense), on play 3. */
const flag = (outcome: string, enforcement?: object): Added => ({
  type: "PENALTY",
  playId: "p3",
  payload: {
    kind: "DEFENSIVE_OFFSIDE", player: "de", team: "t:00", rollRef: "p3/penalty:de", freePlay: true, outcome,
    ...(enforcement === undefined ? {} : { enforcement }),
  },
});
const marks = (yards: number) => ({ safety: false, spot: "PREVIOUS_SPOT", yards, halfTheDistance: false, down: "YARDS_ONLY" });
const play3 = (file: GameFile) => buildPlayLog(file).drives[0]!.lines[3]!;

describe("a flag in the play log (ADR-093 F3)", () => {
  const drop = "Ada Quinn incomplete, intended for Ty Ellis (dropped)";

  it("words an enforced flag after the play, with its yards", () => {
    const line = play3(withBeforePlay3Result(FIXTURE, [flag("ENFORCED", marks(5))]));
    expect(line).toMatchObject({ text: `${drop}. Penalty on Dez Edge: Defensive offside, 5 yards, accepted.`, tags: ["penalty"] });
    expect(play3(withBeforePlay3Result(FIXTURE, [flag("ENFORCED", marks(1))])).text).toContain("1 yard, accepted");
  });

  it("words each other outcome, and a safety", () => {
    const words = ["DECLINED", "OFFSET", "SUPERSEDED"].map((o) => play3(withBeforePlay3Result(FIXTURE, [flag(o)])).text);
    expect(words).toEqual([
      `${drop}. Penalty on Dez Edge: Defensive offside, declined.`,
      `${drop}. Penalty on Dez Edge: Defensive offside, offsetting.`,
      `${drop}. Penalty on Dez Edge: Defensive offside, superseded.`,
    ]);
    const hold: Added = {
      type: "PENALTY",
      playId: "p3",
      payload: {
        kind: "OFFENSIVE_HOLDING", player: "lt", team: "t:01", rollRef: "p3/penalty:lt", freePlay: false, outcome: "ENFORCED",
        enforcement: { safety: true, spot: "SPOT_OF_FOUL", yards: 48 },
      },
    };
    expect(play3(withBeforePlay3Result(FIXTURE, [hold])).text).toBe(`${drop}. Penalty on Lou Tate: Offensive holding, safety.`);
  });

  it("words two flags on one play in stream order, under one penalty tag", () => {
    const holding: Added = {
      type: "PENALTY",
      playId: "p3",
      payload: { kind: "OFFENSIVE_HOLDING", player: "lt", team: "t:01", rollRef: "p3/penalty:lt", freePlay: false, outcome: "OFFSET" },
    };
    expect(play3(withBeforePlay3Result(FIXTURE, [flag("OFFSET"), holding]))).toMatchObject({
      text: `${drop}. Penalty on Dez Edge: Defensive offside, offsetting. Penalty on Lou Tate: Offensive holding, offsetting.`,
      tags: ["penalty"],
    });
  });

  it("words an outcome it has no words for in its own name, and changes no other line", () => {
    const changed = withBeforePlay3Result(FIXTURE, [flag("PICKED_UP")]);
    expect(play3(changed).text).toBe(`${drop}. Penalty on Dez Edge: Defensive offside, picked up.`);
    const others = (file: GameFile) => buildPlayLog(file).drives.flatMap((d) => d.lines).filter((l) => l.playId !== "p3");
    expect(others(changed)).toEqual(others(FIXTURE));
  });
});

describe("the offended team's decision in the play log (ADR-093 F6)", () => {
  it("is not worded: a decision before its flag leaves the log as the flag alone words it", () => {
    const decision: Added = {
      type: "COACH_DECISION",
      payload: { kind: "PENALTY_OPTION", rollRef: "p3/penalty:de", authority: "COACH", team: "t:01", choice: "ACCEPT" },
    };
    const alone = withBeforePlay3Result(FIXTURE, [flag("ENFORCED", marks(5))]);
    const decided = withBeforePlay3Result(FIXTURE, [decision, flag("ENFORCED", marks(5))]);
    expect(buildPlayLog(decided)).toEqual(buildPlayLog(alone));
    expect(readDriveChart(decided)).toEqual(readDriveChart(alone));
    expect(readBoxScore(decided)).toEqual(readBoxScore(alone));
  });
});

// ADR-089 step 6 (P9 to P12 in contracts; plan 2.11 and 2.12): the failed scramble scored as a
// sack under `PLAY_START.scoring`, and the OUT_OF_POCKET throwaway. Typed as contracts have them.
describe("ADR-089 step 6 in the play log: the failed-scramble sack and the out-of-pocket throwaway", () => {
  const MARKER = { scoring: { failedScramble: "SACK" } };
  const tackle = (playId: string, by: string, margin: number): Loose => ({
    type: "CHECK",
    playId,
    payload: { checkKind: "tackle", actors: ["qb", by], testsAttrs: [], tier: margin < 0 ? "FAIL" : "SUCCESS", margin, roll: { die: "d100", raw: 40, modifiers: [], total: 40, rngLabel: `${playId}/tackle` } },
  });
  const start = (playId: string, down: number, extra: object): Loose => ({
    type: "PLAY_START",
    playId,
    payload: {
      kind: "PASS_PLAY_V1",
      situation: { down, distance: 10, ballOn: 40, clockSeconds: 700 },
      offense: { team: "t:01", call: "Spot Option", quarterback: "qb" },
      defense: { team: "t:00", call: "Cover 1" },
      ...extra,
    },
  });
  const scramble = (playId: string, carryType: string, yards: number): Loose => ({
    type: "RUN_RESOLUTION",
    playId,
    payload: { carrier: "qb", carryType, yardsBeforeContact: 0, yards },
  });
  const done = (playId: string, yards: number): Loose => ({ type: "PLAY_RESULT", playId, payload: { yards, turnover: false, clockRunoff: 5 } });

  const PLAYS: readonly Loose[] = [
    // a failed scramble of 0 yards, tackled by Dez Edge
    start("f0", 1, MARKER), scramble("f0", "SCRAMBLE", 0), tackle("f0", "de", -3), done("f0", 0),
    // minus yards; the last tackle contest he lost is Cal Burke's
    start("f1", 2, MARKER), scramble("f1", "SCRAMBLE", -4), tackle("f1", "de", -2), tackle("f1", "cb", -1), tackle("f1", "fs", 6), done("f1", -4),
    // a failed scramble with no lost contest names no one
    start("f2", 3, MARKER), scramble("f2", "SCRAMBLE", 0), done("f2", 0),
    // a scramble that gained stays a run, with the marker
    start("f3", 1, MARKER), scramble("f3", "SCRAMBLE", 5), tackle("f3", "de", -1), done("f3", 5),
    // no marker: a minus-yard scramble run stays a run, and a 0-yard one too
    start("n0", 1, {}), scramble("n0", "SCRAMBLE", -3), tackle("n0", "de", -3), done("n0", -3),
    start("n1", 2, {}), scramble("n1", "SCRAMBLE", 0), tackle("n1", "de", -3), done("n1", 0),
    // the marker with a marker value this viewer does not know: no sack
    start("n2", 3, { scoring: { failedScramble: "SOMETHING_NEW" } }), scramble("n2", "SCRAMBLE", 0), done("n2", 0),
    // a blocked catcher's sack: no throw, no run, no hit and no arrival names no sacker
    start("b0", 1, MARKER), done("b0", -6),
    // the throwaway after an escape, and the two older causes
    start("t0", 1, MARKER), { type: "THROWAWAY", playId: "t0", payload: { cause: "OUT_OF_POCKET", rollRef: "t0/movement/t9:deadline", outsideTackleBox: true } }, done("t0", 0),
    start("t1", 2, MARKER), { type: "THROWAWAY", playId: "t1", payload: { cause: "CLOCK_EXPIRED", outsideTackleBox: false } }, done("t1", 0),
    start("t2", 3, {}), { type: "THROWAWAY", playId: "t2", payload: { cause: "POCKET_DURESS", rollRef: "r" } }, done("t2", 0),
  ];

  function withPlays(file: GameFile, plays: readonly Loose[]): GameFile {
    const at = file.events.findIndex((e) => e.event.type === "DRIVE_END");
    const added = plays.map((n) => ({ ...file.events[0]!, event: { ...n, gameId: file.events[0]!.event.gameId } as unknown as MatchEvent }));
    return { ...file, events: [...file.events.slice(0, at), ...added, ...file.events.slice(at)].map((e, seq) => ({ ...e, seq })) };
  }
  const changed = withPlays(FIXTURE, PLAYS);
  const line = (id: string) => buildPlayLog(changed).drives[0]!.lines.find((l) => l.playId === id)!;
  /**
   * A line's ids, the facts the S-14 test compares with the statlines (`sackAgree.test.ts`): its
   * `sack` and its `carry`, each only when the line has the key, so `toStrictEqual` holds both
   * which keys are there and every value, an absent sacker included.
   */
  const ids = (id: string) => {
    const l = line(id);
    return { ...("sack" in l ? { sack: l.sack } : {}), ...("carry" in l ? { carry: l.carry } : {}) };
  };

  it("reads the marker defensively, and a game without it reads as before", () => {
    expect(readSnap({ kind: "PASS_PLAY_V1", scoring: { failedScramble: "SACK" } }).failedScrambleSack).toBe(true);
    expect([readSnap({ kind: "PASS_PLAY_V1" }), readSnap({ scoring: 3 }), readSnap({ scoring: { failedScramble: "NO" } }), readSnap(null)].map((s) => s.failedScrambleSack)).toEqual([false, false, false, false]);
    const original = buildPlayLog(FIXTURE).drives.flatMap((d) => d.lines);
    const kept = buildPlayLog(changed).drives.flatMap((d) => d.lines).filter((l) => original.some((o) => o.playId === l.playId));
    expect(kept).toEqual(original);
  });

  it("calls a failed scramble of 0 yards a sack by the run's tackler", () => {
    expect(line("f0")).toMatchObject({ text: "Ada Quinn sacked by Dez Edge for no gain.", tags: ["sack"] });
    expect(ids("f0")).toStrictEqual({ sack: { passer: "qb", sacker: "de", yards: 0 } });
  });

  it("calls a failed scramble of minus yards a sack for the loss, by the last tackle contest he lost", () => {
    expect(line("f1")).toMatchObject({ text: "Ada Quinn sacked by Cal Burke for a loss of 4.", tags: ["sack"] });
    expect(ids("f1")).toStrictEqual({ sack: { passer: "qb", sacker: "cb", yards: -4 } });
  });

  it("names no one when no tackle contest was lost", () => {
    expect(line("f2")).toMatchObject({ text: "Ada Quinn sacked for no gain.", tags: ["sack"] });
    expect(ids("f2")).toStrictEqual({ sack: { passer: "qb", sacker: undefined, yards: 0 } });
  });

  it("leaves a scramble that gained as a run, with the marker", () => {
    expect(line("f3")).toMatchObject({ text: "Ada Quinn scrambles for 5 yards.", tags: [] });
    expect(ids("f3")).toStrictEqual({ carry: { carrier: "qb", yards: 5 } });
  });

  it("without the marker, a minus-yard or 0-yard scramble run stays a run", () => {
    expect(line("n0")).toMatchObject({ text: "Ada Quinn scrambles for a loss of 3.", tags: [] });
    expect(line("n1")).toMatchObject({ text: "Ada Quinn scrambles for no gain.", tags: [] });
    expect(line("n2")).toMatchObject({ text: "Ada Quinn scrambles for no gain.", tags: [] });
    expect([ids("n0"), ids("n1"), ids("n2")]).toStrictEqual([
      { carry: { carrier: "qb", yards: -3 } },
      { carry: { carrier: "qb", yards: 0 } },
      { carry: { carrier: "qb", yards: 0 } },
    ]);
  });

  it("a blocked catcher's sack with no sacker is a sack by no one", () => {
    expect(line("b0")).toMatchObject({ text: "Ada Quinn sacked for a loss of 6.", tags: ["sack"] });
    expect(ids("b0")).toStrictEqual({ sack: { passer: "qb", sacker: undefined, yards: -6 } });
  });

  it("words the OUT_OF_POCKET throwaway on its own, and the older causes as before", () => {
    expect(line("t0").text).toBe("Ada Quinn throws it away outside the pocket.");
    expect(line("t1").text).toBe("Ada Quinn throws it away (nobody open).");
    expect(line("t2").text).toBe("Ada Quinn throws it away.");
    // A throwaway is neither a sack nor a rush.
    expect([ids("t0"), ids("t1"), ids("t2")]).toStrictEqual([{}, {}, {}]);
  });
});
