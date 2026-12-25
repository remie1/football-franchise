/**
 * The play log, drive chart and box score over a hand-built game (`fixture.ts`). They word what
 * the stream says; these check the wording, where each line lands, and that nothing is invented.
 */
import { describe, expect, it } from "vitest";
import type { AttrId, MatchEvent, PenaltyEnforcement, PlayerId, PlayId, ResultTier, RollDetail, TeamId } from "@ff/contracts";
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
// which the contracts do not have), an event (`QB_HIT`, P7) and two decision choices
// (`SLIDE_POCKET`, `SIDESTEP`; P14, P15). The design says they render as skipped unknown kinds rather than crash (INFERRED from this file's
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

  it("render without throwing; the play log words the QB_HIT (ADR-089 P7) and, from step 7, the slide (P14), and nothing else moves", () => {
    expect(() => buildPlayLog(changed)).not.toThrow();
    const before = buildPlayLog(FIXTURE);
    const after = buildPlayLog(changed);
    // Play 1's slide (no direction here) and THROWING hit are worded; play 2's ARRIVAL is the sacker's own, and its
    // SIDESTEP has no dodge to tell how it went (the step-7 describe below has both), so its line stands.
    expect(after.drives[0]!.lines[1]!.text).toBe("Ada Quinn complete to Wes Reed for 25 yards, slid the pocket, hit as he threw by Dez Edge, pocket collapsing.");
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

// ADR-089 step 7 (P13 to P15 and P21 to P24 in contracts): what the play log says of the pocket's new
// moves and of the grounding call. Typed as contracts have them and built in the order the engine
// writes them (read from `passPlay.ts`, `sim/grounding.ts`, `rulebook/enforce.ts` and the engine's
// step-7 tests, never imported); each play whole, from its PLAY_START to its PLAY_RESULT, put before
// the fixture's first DRIVE_END.
describe("ADR-089 step 7 in the play log: the slide, the sidestep, the hemmed-in throwaway and the grounding flag", () => {
  type Check = Extract<MatchEvent, { type: "CHECK" }>["payload"];
  type Threat = Extract<MatchEvent, { type: "RUSH_THREAT" }>["payload"];
  type Hit = Extract<MatchEvent, { type: "QB_HIT" }>["payload"];
  type Decision = Extract<MatchEvent, { type: "QB_DECISION" }>["payload"];
  const G = FIXTURE.events[0]!.event.gameId;
  const [qb, de, fs, cb, wr, te] = ["qb", "de", "fs", "cb", "wr", "te"].map((id) => id as PlayerId) as [PlayerId, PlayerId, PlayerId, PlayerId, PlayerId, PlayerId];
  const OFFENSE = "t:01" as TeamId;
  const DEFENSE = "t:00" as TeamId;
  const [agility, awareness, poise, pocketFeel] = ["agility", "awareness", "poise", "pocketFeel"].map((id) => id as AttrId) as [AttrId, AttrId, AttrId, AttrId];

  /** A play's id and the root its labels fork from: `game:<gameId>/play:<n>`. */
  interface Play {
    readonly id: PlayId;
    readonly root: string;
  }
  const play = (id: string, n: number): Play => ({ id: id as PlayId, root: `game:${String(G)}/play:${n}` });
  /** A tick as every step-7 label writes it, to the tenth (`t2.0`). */
  const t = (tick: number): string => `t${tick.toFixed(1)}`;
  const on = (p: Play, tick: number) => ({ gameId: G, playId: p.id, tick });
  const start = (p: Play, ballOn: number): MatchEvent => ({
    type: "PLAY_START",
    gameId: G,
    playId: p.id,
    payload: {
      kind: "PASS_PLAY_V1",
      situation: { down: 2, distance: 10, ballOn, clockSeconds: 700 },
      offense: { team: OFFENSE, call: "Spot Option", quarterback: qb },
      defense: { team: DEFENSE, call: "Cover 1" },
    },
  });
  const tickAt = (p: Play, tick: number): MatchEvent => ({ type: "TICK", ...on(p, tick), payload: { tick } });
  /** A d100 as the engine rolls one: the face, each modifier, and the total they make. */
  const d100 = (raw: number, rngLabel: string, modifiers: { source: string; value: number }[] = []): RollDetail => ({
    die: "d100",
    raw,
    total: modifiers.reduce((sum, m) => sum + m.value, raw),
    modifiers,
    rngLabel,
  });
  const check = (p: Play, tick: number, payload: Check): MatchEvent => ({ type: "CHECK", ...on(p, tick), payload });
  const threat = (p: Play, tick: number, payload: Threat): MatchEvent => ({ type: "RUSH_THREAT", ...on(p, tick), payload });
  const decide = (p: Play, tick: number, payload: Decision): MatchEvent => ({ type: "QB_DECISION", ...on(p, tick), payload });
  const hit = (p: Play, tick: number, payload: Hit): MatchEvent => ({ type: "QB_HIT", ...on(p, tick), payload });
  const result = (p: Play, tick: number, yards: number): MatchEvent => ({ type: "PLAY_RESULT", ...on(p, tick), payload: { yards, turnover: false, clockRunoff: 4 } });
  /** His decision to throw, the THROW naming its accuracy roll, and the catch naming its own. */
  const pass = (p: Play, tick: number, target: PlayerId, caught: boolean, releaseSeconds?: number): MatchEvent[] => [
    decide(p, tick, { choice: "THROW", target, tier: "SUCCESS" }),
    { type: "THROW", ...on(p, tick), payload: { target, throwType: "BULLET", accuracyTier: "SUCCESS", rollRef: `${p.root}/throw`, ...(releaseSeconds === undefined ? {} : { releaseSeconds }) } },
    { type: "CATCH_RESOLUTION", ...on(p, tick), payload: { receiver: target, catchType: "ROUTINE", openness: 55, rollRef: `${p.root}/catch`, caught } },
  ];

  const pickLabel = (p: Play, tick: number, which: "alarm" | "contact" | "hemmed", rusher?: PlayerId) =>
    which === "hemmed" ? `${p.root}/movement/${t(tick)}:hemmed` : `${p.root}/movement/${t(tick)}/${rusher}:${which}`;
  const boxLabel = (p: Play, tick: number) => `${p.root}/movement/${t(tick)}:box`;
  const dodgeLabel = (p: Play, tick: number, rusher: PlayerId) => `${p.root}/rush/${t(tick)}/${rusher}:dodge`;
  /** A look (P13): his d100 plus his awareness against 50; `:return` for a man who came round behind him. */
  const look = (p: Play, tick: number, rusher: PlayerId, raw: number, band: string, tier: ResultTier, label: "sense" | "return" = "sense"): MatchEvent => {
    const roll = d100(raw, `${p.root}/sight/${t(tick)}/${rusher}:${label}`, [{ source: "awareness (look)", value: 13 }]);
    return check(p, tick, { checkKind: "pocket_sense", actors: [qb, rusher], roll, target: 50, tier, band, margin: roll.total - 50, testsAttrs: [awareness] });
  };
  /** His guess at a registered man's time (P22): one bare d100, his miss in percent as the margin, naming the look. */
  const feel = (p: Play, tick: number, rusher: PlayerId, raw: number, miss: number, band: string, tier: ResultTier): MatchEvent =>
    check(p, tick, {
      checkKind: "pocket_feel",
      actors: [qb, rusher],
      roll: d100(raw, `${p.root}/sight/${t(tick)}/${rusher}:feel`),
      tier,
      band,
      margin: miss,
      testsAttrs: [pocketFeel],
      rollRef: `${p.root}/sight/${t(tick)}/${rusher}:sense`,
    });
  /** His feel for the box (P22) on the hemmed-in pick's tick: one bare d100 on `:box` against 33. */
  const boxFeel = (p: Play, tick: number, raw: number, band: string, tier: ResultTier): MatchEvent =>
    check(p, tick, { checkKind: "box_feel", actors: [qb], roll: d100(raw, boxLabel(p, tick)), target: 33, tier, band, margin: raw - 33, testsAttrs: [pocketFeel] });
  /** A step-7 pick (`pocket_movement`): his d100 plus poise and awareness against 50. */
  const pick = (p: Play, tick: number, which: "alarm" | "contact" | "hemmed", raw: number, band: string, tier: ResultTier, o: { rusher?: PlayerId; rollRef?: string } = {}): MatchEvent => {
    const roll = d100(raw, pickLabel(p, tick, which, o.rusher), [
      { source: "Poise (pocket movement)", value: 12 },
      { source: "Awareness (pocket movement)", value: 12 },
    ]);
    return check(p, tick, {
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
  /** A SIDESTEP's dodge (P15): the rusher's d100 plus agility on `:dodge`, his first actor, against the quarterback's. */
  const dodge = (p: Play, tick: number, rusher: PlayerId, raw: number, qbRaw: number, band: string, tier: ResultTier): MatchEvent => {
    const roll = d100(raw, dodgeLabel(p, tick, rusher), [{ source: "Agility", value: 12 }]);
    const opposedRoll = d100(qbRaw, `${p.root}/rush/${t(tick)}/${qb}:dodge:${rusher}`, [
      { source: "Agility", value: 12 },
      { source: "Awareness", value: 13 },
    ]);
    return check(p, tick, { checkKind: "arrival_contest", actors: [rusher, qb], roll, opposedRoll, target: 5, tier, band, margin: roll.total - opposedRoll.total, testsAttrs: [agility, awareness] });
  };
  /** A second arrival's contest: a bare d100 on `:contest2` against 15. */
  const contest2 = (p: Play, tick: number, rusher: PlayerId, raw: number, band: "RUSHER_SACKS" | "QB_SHEDS", tier: ResultTier): MatchEvent =>
    check(p, tick, { checkKind: "arrival_contest", actors: [rusher, qb], roll: d100(raw, `${p.root}/rush/${t(tick)}/${rusher}:contest2`), target: 15, tier, band, margin: raw - 15, testsAttrs: [] });
  /** A drill rep at the hemmed-in pick's DRILL: the receiver's d100 against the man on him, naming the pick. */
  const drillRep = (p: Play, tick: number, receiver: PlayerId, raw: number, band: string, tier: ResultTier): MatchEvent =>
    check(p, tick, {
      checkKind: "scramble_drill",
      actors: [receiver, cb],
      roll: d100(raw, `${p.root}/movement/${t(tick)}:drill:${receiver}`),
      target: 50,
      tier,
      band,
      margin: raw - 50,
      testsAttrs: [],
      rollRef: pickLabel(p, tick, "hemmed"),
    });
  const throwaway = (p: Play, tick: number, rollRef: string): MatchEvent => ({
    type: "THROWAWAY",
    ...on(p, tick),
    payload: { cause: "POCKET_DURESS", rollRef, outsideTackleBox: false },
  });
  const deRep = (p: Play, etaTick = 2.5): Threat => ({ rusher: de, alignment: "EDGE", origin: "WON_REP", rollRef: `${p.root}/rush/de:rep/de:rush`, etaTick, state: "TRAVELLING", approach: "ARC" });
  const fsRep = (p: Play, etaTick = 2.5): Threat => ({ rusher: fs, alignment: "INTERIOR", origin: "WON_REP", rollRef: `${p.root}/rush/fs:rep/fs:rush`, etaTick, state: "TRAVELLING", approach: "THROUGH" });

  /**
   * A wrong throwaway at the hemmed-in pick under CALL, in the engine's order (`callGrounding`): his feel
   * for the box, the pick, its THROWAWAY, the FOUL at the line of scrimmage less his drop, the officials'
   * look, and on a flag the defense's PENALTY_OPTION (a game event, no playId) and the PENALTY; the
   * play's own result an incomplete pass.
   */
  const grounding = (p: Play, o: { ballOn: number; yardLine: number; flagged?: boolean; enforcement?: PenaltyEnforcement; withOption?: boolean }): MatchEvent[] => {
    const flagged = o.flagged ?? true;
    const hemmed = pickLabel(p, 3, "hemmed");
    const raw = flagged ? 64 : 3;
    return [
      start(p, o.ballOn),
      tickAt(p, 3),
      boxFeel(p, 3, 20, "OUTSIDE", "FAILURE"),
      pick(p, 3, "hemmed", 60, "SOUND", "DECISIVE_SUCCESS", { rollRef: boxLabel(p, 3) }),
      decide(p, 3, { choice: "THROWAWAY" }),
      throwaway(p, 3, hemmed),
      { type: "FOUL", ...on(p, 3), payload: { kind: "INTENTIONAL_GROUNDING", player: qb, team: OFFENSE, when: "DURING_PLAY", yardLine: o.yardLine, rollRef: hemmed, flagged } },
      check(p, 3, { checkKind: "official_sees", actors: [qb], roll: d100(raw, `${hemmed}/officials`), target: 6, tier: flagged ? "DOMINANT_SUCCESS" : "MARGINAL_FAILURE", margin: raw - 6, testsAttrs: [], rollRef: hemmed }),
      ...(flagged && o.withOption !== false
        ? [{ type: "COACH_DECISION", gameId: G, payload: { kind: "PENALTY_OPTION", rollRef: hemmed, authority: "COACH", team: DEFENSE, choice: "ACCEPT" } } satisfies MatchEvent]
        : []),
      ...(flagged
        ? [{ type: "PENALTY", ...on(p, 3), payload: { kind: "INTENTIONAL_GROUNDING", player: qb, team: OFFENSE, rollRef: hemmed, freePlay: false, outcome: "ENFORCED", enforcement: o.enforcement! } } satisfies MatchEvent]
        : []),
      result(p, 3, 0),
    ];
  };
  /** Loss of down and 10 yards from the previous spot, the rulebook's grounding enforcement away from the goal line. */
  const TEN: PenaltyEnforcement = { safety: false, spot: "PREVIOUS_SPOT", yards: 10, halfTheDistance: false, down: "LOSS_OF_DOWN" };

  // Ids the fixture does not use (its kickoffs are k1 and k2).
  const K1 = play("slide-left", 71);
  const K2 = play("slide-right", 72);
  const K3 = play("dodge-won", 73);
  const K4 = play("dodge-lost", 74);
  const K5 = play("dodge-new-band", 75);
  const U1 = play("step-up", 76);
  const H1 = play("hemmed-drill", 77);
  const A1 = play("alarm-throwaway", 78);
  const C1 = play("contact-throwaway", 79);
  const N1 = play("cut-throwaway", 80);
  const [G1, G2, G3, G4, G5] = (["grounding-10", "grounding-unflagged", "grounding-half", "grounding-spot-of-pass", "grounding-safety"] as const).map((id, i) =>
    play(id, 81 + i),
  ) as [Play, Play, Play, Play, Play];

  const PLAYS: readonly (readonly MatchEvent[])[] = [
    // the alarm's slide left, then a pass released at 2.62s, hit as he threw
    [
      start(K1, 40),
      tickAt(K1, 0.5),
      threat(K1, 0.5, deRep(K1)),
      threat(K1, 0.5, fsRep(K1)),
      tickAt(K1, 1),
      look(K1, 1, de, 55, "EARLY", "STRONG_SUCCESS"),
      feel(K1, 1, de, 73, 12, "LONG", "SUCCESS"),
      tickAt(K1, 1.5),
      pick(K1, 1.5, "alarm", 55, "SOUND", "STRONG_SUCCESS", { rusher: de }),
      decide(K1, 1.5, { choice: "SLIDE_POCKET", direction: "LEFT" }),
      threat(K1, 1.5, { ...deRep(K1), etaTick: 3, state: "DELAYED" }),
      tickAt(K1, 2.5),
      hit(K1, 2.5, { qb, rusher: fs, phase: "THROWING", contactSeconds: 2.5, approach: "THROUGH", from: "FRONT", seen: false }),
      ...pass(K1, 2.5, wr, true, 2.62),
      result(K1, 2.5, 12),
    ],
    // the alarm's slide right, then an incompletion
    [
      start(K2, 40),
      tickAt(K2, 0.5),
      threat(K2, 0.5, deRep(K2)),
      tickAt(K2, 1.5),
      pick(K2, 1.5, "alarm", 50, "SOUND", "SUCCESS", { rusher: de }),
      decide(K2, 1.5, { choice: "SLIDE_POCKET", direction: "RIGHT" }),
      threat(K2, 1.5, { ...deRep(K2), etaTick: 3, state: "DELAYED" }),
      tickAt(K2, 2.5),
      ...pass(K2, 2.5, te, false),
      result(K2, 2.5, 0),
    ],
    // the contact pick's sidestep, the dodge won: his DELAYED names the dodge, then his `:return` look; a completion
    [
      start(K3, 40),
      tickAt(K3, 0.5),
      threat(K3, 0.5, fsRep(K3, 2)),
      tickAt(K3, 2),
      threat(K3, 2, { ...fsRep(K3, 2), state: "ARRIVED" }),
      pick(K3, 2, "contact", 40, "SOUND", "SUCCESS", { rusher: fs }),
      decide(K3, 2, { choice: "SIDESTEP" }),
      dodge(K3, 2, fs, 30, 61, "QB_DODGES", "DECISIVE_FAILURE"),
      threat(K3, 2, { ...fsRep(K3, 2.5), rollRef: dodgeLabel(K3, 2, fs), state: "DELAYED" }),
      look(K3, 2, fs, 45, "LATE", "SUCCESS", "return"),
      tickAt(K3, 2.5),
      ...pass(K3, 2.5, wr, true),
      result(K3, 2.5, 8),
    ],
    // the alarm's sidestep, the dodge lost: he arrives and the second arrival's contest sacks him
    [
      start(K4, 40),
      tickAt(K4, 0.5),
      threat(K4, 0.5, deRep(K4)),
      tickAt(K4, 2.5),
      pick(K4, 2.5, "alarm", 20, "RUSHED", "FAILURE", { rusher: de }),
      decide(K4, 2.5, { choice: "SIDESTEP" }),
      dodge(K4, 2.5, de, 90, 20, "RUSHER_CONNECTS", "TOTAL_SUCCESS"),
      threat(K4, 2.5, { ...deRep(K4), state: "ARRIVED" }),
      contest2(K4, 2.5, de, 40, "RUSHER_SACKS", "DECISIVE_SUCCESS"),
      hit(K4, 2.5, { qb, rusher: de, phase: "SACK", contactSeconds: 2.5, rollRef: `${K4.root}/rush/${t(2.5)}/de:contest2`, approach: "ARC", from: "SIDE", seen: true }),
      result(K4, 2.5, -8),
    ],
    // a dodge banded as no contract has it (a newer file's), then an incompletion
    [
      start(K5, 40),
      tickAt(K5, 2),
      threat(K5, 2, { ...deRep(K5, 2), state: "ARRIVED" }),
      pick(K5, 2, "contact", 50, "SOUND", "STRONG_SUCCESS", { rusher: de }),
      decide(K5, 2, { choice: "SIDESTEP" }),
      dodge(K5, 2, de, 50, 40, "BOTH_FALL", "TIE"),
      tickAt(K5, 2.5),
      ...pass(K5, 2.5, wr, false),
      result(K5, 2.5, 0),
    ],
    // the step-up, its TRAVELLING published again on its tick, then a completion
    [
      start(U1, 40),
      tickAt(U1, 0.5),
      threat(U1, 0.5, deRep(U1, 3)),
      tickAt(U1, 2),
      decide(U1, 2, { choice: "STEP_UP" }),
      threat(U1, 2, deRep(U1, 2.5)),
      tickAt(U1, 2.5),
      ...pass(U1, 2.5, wr, true),
      result(U1, 2.5, 9),
    ],
    // the hemmed-in pick's DRILL (two reps, then HOLD), then a completion
    [
      start(H1, 40),
      tickAt(H1, 3),
      boxFeel(H1, 3, 80, "INSIDE", "DOMINANT_SUCCESS"),
      pick(H1, 3, "hemmed", 60, "SOUND", "DECISIVE_SUCCESS", { rollRef: boxLabel(H1, 3) }),
      drillRep(H1, 3, wr, 56, "IN_FRONT", "SUCCESS"),
      drillRep(H1, 3, te, 30, "TRAILING", "STRONG_FAILURE"),
      decide(H1, 3, { choice: "HOLD" }),
      tickAt(H1, 3.5),
      ...pass(H1, 3.5, wr, true),
      result(H1, 3.5, 6),
    ],
    // the alarm's THROWAWAY
    [
      start(A1, 40),
      tickAt(A1, 1.5),
      pick(A1, 1.5, "alarm", 30, "RUSHED", "FAILURE", { rusher: de }),
      decide(A1, 1.5, { choice: "THROWAWAY" }),
      throwaway(A1, 1.5, pickLabel(A1, 1.5, "alarm", de)),
      result(A1, 1.5, 0),
    ],
    // the contact pick's THROWAWAY: the decision, his hit as he gets there, then the act
    [
      start(C1, 40),
      tickAt(C1, 2),
      threat(C1, 2, { ...deRep(C1, 2), state: "ARRIVED" }),
      pick(C1, 2, "contact", 30, "RUSHED", "FAILURE", { rusher: de }),
      decide(C1, 2, { choice: "THROWAWAY" }),
      hit(C1, 2, { qb, rusher: de, phase: "ARRIVAL", contactSeconds: 2, approach: "ARC", from: "SIDE", seen: true }),
      throwaway(C1, 2, pickLabel(C1, 2, "contact", de)),
      result(C1, 2, 0),
    ],
    // a THROWAWAY naming a `:hemmed` label with no CHECK of its play on it: no engine writes one (a cut stream)
    [start(N1, 40), tickAt(N1, 3), decide(N1, 3, { choice: "THROWAWAY" }), throwaway(N1, 3, pickLabel(N1, 3, "hemmed")), result(N1, 3, 0)],
    // the grounding call, each enforcement the rulebook gives it (rulebook/enforce.ts, as pocketGrounding.test.ts reads it):
    // snapped at his own 30, thrown from his own 23, flagged: 10 yards
    grounding(G1, { ballOn: 30, yardLine: 23, enforcement: TEN }),
    // the same throw, not flagged
    grounding(G2, { ballOn: 30, yardLine: 23, flagged: false }),
    // snapped at his own 15, thrown from his own 8: half the distance, 7.5 yards
    grounding(G3, { ballOn: 15, yardLine: 8, enforcement: { safety: false, spot: "PREVIOUS_SPOT", yards: 7.5, halfTheDistance: true, down: "LOSS_OF_DOWN" } }),
    // snapped at the 50, thrown from his own 35: the spot of the pass, 15 yards back, is worse than 10
    grounding(G4, { ballOn: 50, yardLine: 35, enforcement: { safety: false, spot: "PREVIOUS_SPOT", yards: 15, halfTheDistance: false, down: "LOSS_OF_DOWN" } }),
    // snapped at his own 5, thrown from 2 yards deep in his own end zone: a safety
    grounding(G5, { ballOn: 5, yardLine: -2, enforcement: { safety: true, spot: "SPOT_OF_FOUL", yards: 5 } }),
  ];

  function withPlays(file: GameFile, plays: readonly (readonly MatchEvent[])[]): GameFile {
    const at = file.events.findIndex((e) => e.event.type === "DRIVE_END");
    const added = plays.flat().map((event) => ({ seq: 0, at: file.events[0]!.at, event }));
    return { ...file, events: [...file.events.slice(0, at), ...added, ...file.events.slice(at)].map((e, seq) => ({ ...e, seq })) };
  }
  const changed = withPlays(FIXTURE, PLAYS);
  const lineIn = (file: GameFile, p: Play) => buildPlayLog(file).drives[0]!.lines.find((l) => l.playId === p.id)!;
  const line = (p: Play) => lineIn(changed, p);
  /** A line's sack and carry ids, each only when the line has the key (as the step-6 describe reads them). */
  const ids = (p: Play) => {
    const l = line(p);
    return { ...("sack" in l ? { sack: l.sack } : {}), ...("carry" in l ? { carry: l.carry } : {}) };
  };

  it("words the slide from its SLIDE_POCKET, with its direction, after the release and before the hits", () => {
    expect(line(K1)).toMatchObject({ text: "Ada Quinn complete to Wes Reed for 12 yards, ball out at 2.62s, slid the pocket left, hit as he threw by Finn Shaw.", tags: [] });
    expect(line(K2)).toMatchObject({ text: "Ada Quinn incomplete, intended for Ty Ellis, slid the pocket right.", tags: [] });
  });

  it("words the sidestep from its dodge: a won dodge made the rusher miss, a lost one is a sidestep tried, a band it has no words for in its own name", () => {
    expect(line(K3)).toMatchObject({ text: "Ada Quinn complete to Wes Reed for 8 yards, made Finn Shaw miss.", tags: [] });
    expect(line(K4)).toMatchObject({ text: "Ada Quinn sacked by Dez Edge for a loss of 8, tried to sidestep Dez Edge.", tags: ["sack"] });
    expect(ids(K4)).toStrictEqual({ sack: { passer: "qb", sacker: "de", yards: -8 } });
    expect(line(K5).text).toBe("Ada Quinn incomplete, intended for Wes Reed, tried to sidestep Dez Edge (both fall).");
    // A rated or second-arrival contest is no dodge: only the `:dodge` label is read as one.
    expect([K3, K4, K5].map((p) => ids(p))).toStrictEqual([{}, { sack: { passer: "qb", sacker: "de", yards: -8 } }, {}]);
  });

  it("adds nothing for the step-up, the hemmed-in DRILL, the looks, his guesses or his feel for the box (the play detail's)", () => {
    expect(line(U1).text).toBe("Ada Quinn complete to Wes Reed for 9 yards.");
    expect(line(H1).text).toBe("Ada Quinn complete to Wes Reed for 6 yards.");
    // Play 1 without its look and his guess reads as it did with them.
    const bare = PLAYS[0]!.filter((e) => !(e.type === "CHECK" && (e.payload.checkKind === "pocket_sense" || e.payload.checkKind === "pocket_feel")));
    expect(bare.length).toBe(PLAYS[0]!.length - 2);
    expect(lineIn(withPlays(FIXTURE, [bare]), K1)).toEqual(line(K1));
  });

  it("calls a throwaway the hemmed-in pick chose hemmed in, by the pick its rollRef names; the alarm's and the contact pick's stay as before", () => {
    expect(line(G2)).toMatchObject({ text: "Ada Quinn throws it away hemmed in.", tags: [] });
    expect(line(A1)).toMatchObject({ text: "Ada Quinn throws it away.", tags: [] });
    expect(line(C1)).toMatchObject({ text: "Ada Quinn throws it away, Dez Edge got to him.", tags: [] });
    expect(line(N1)).toMatchObject({ text: "Ada Quinn throws it away.", tags: [] });
    // A throwaway is neither a sack nor a rush.
    expect([G2, A1, C1, N1].map((p) => ids(p))).toStrictEqual([{}, {}, {}, {}]);
  });

  it("words the grounding flag as every flag is worded, its ruling from its own fields; an unflagged foul and the officials' look add nothing", () => {
    const away = "Ada Quinn throws it away hemmed in";
    expect(line(G1)).toMatchObject({ text: `${away}. Penalty on Ada Quinn: Intentional grounding, 10 yards and loss of down, accepted.`, tags: ["penalty"] });
    expect(line(G3).text).toBe(`${away}. Penalty on Ada Quinn: Intentional grounding, 7.5 yards (half the distance) and loss of down, accepted.`);
    expect(line(G4).text).toBe(`${away}. Penalty on Ada Quinn: Intentional grounding, 15 yards and loss of down, accepted.`);
    expect(line(G5)).toMatchObject({ text: `${away}. Penalty on Ada Quinn: Intentional grounding, safety.`, tags: ["penalty"] });
    expect([G1, G3, G4, G5].map((p) => ids(p))).toStrictEqual([{}, {}, {}, {}]);
  });

  it("does not word the defense's PENALTY_OPTION: the log is the same with it or without it", () => {
    const alone = withPlays(FIXTURE, [grounding(G1, { ballOn: 30, yardLine: 23, enforcement: TEN, withOption: false })]);
    const decided = withPlays(FIXTURE, [grounding(G1, { ballOn: 30, yardLine: 23, enforcement: TEN })]);
    expect(decided.events.length).toBe(alone.events.length + 1);
    expect(buildPlayLog(decided)).toEqual(buildPlayLog(alone));
  });

  it("leaves every fixture line, the drive chart and the box score as they were", () => {
    const original = buildPlayLog(FIXTURE).drives.flatMap((d) => d.lines);
    const kept = buildPlayLog(changed).drives.flatMap((d) => d.lines).filter((l) => original.some((o) => o.playId === l.playId));
    expect(kept).toEqual(original);
    expect(buildPlayLog(changed).drives[0]!.lines.length).toBe(buildPlayLog(FIXTURE).drives[0]!.lines.length + PLAYS.length);
    expect(readDriveChart(changed)).toEqual(readDriveChart(FIXTURE));
    expect(readBoxScore(changed)).toEqual(readBoxScore(FIXTURE));
  });
});
