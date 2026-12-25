/**
 * ADR-089 step 7, PART 2.7 (step-7 plan §2.7 and §2's tick order, step 5; D14, ADR:651-659; AM-20
 * `contactChoice`; engine finding F6, D-p): THE RANKED CONTACT CHOICE, behind `pocket.sight` with
 * `contactChoice`: arm J6, the choice alone, on H0's tree and as a block on the step-7 test tree, S7LW,
 * which reads the INTERIOR lane; the choice beside the sidestep alone (SIDESTEP at the leaf's own
 * appeal) and beside the looks alone (a man he has not registered at contact has no choice); and every
 * part built so far with it, under the looks, where SIDESTEP is offered at its table's row, at the
 * stand-in look target and at a hard one.
 *
 * 1. Its parts, as pure arithmetic: the list (`rankContactChoice`: FIGHT always, THROWAWAY and SIDESTEP
 *    where offered, best first, a tie in that order; §2.19's contact rows at flat ratings; the PUSH or
 *    BLOCKED bonus; FIGHT's slope 0); when THROWAWAY is offered (`contactThrowawayOpen`: the in-pocket
 *    rule, never on the free-run clock, never from BEHIND); SIDESTEP's appeal at contact
 *    (`contactSidestepAppeal`: his approach's table row under the alarm, the leaf's own without it); and
 *    SIDESTEP's eligibility at contact (`sidestepOpen` with `atContact`: contact meets the window).
 * 2. In play, read off the stream and the parts' calls through pass-through spies (nothing changed): each
 *    option offered only by its rule; the pick is today's ranked pick at urgency 3, one `pocket_movement`
 *    CHECK on `movement/t<tick>/<rusherId>:contact`; FIGHT as HOLD then his contest and its QB_HIT; a
 *    throwaway with a hand on him as QB_HIT ARRIVAL then THROWAWAY POCKET_DURESS naming the `:contact`
 *    CHECK, the play's last act; SIDESTEP as 2.4's dodge, a loss his contest with no second ARRIVED;
 *    every arrived man in the grid's order, and two men arriving on one tick under each choice; no
 *    `:contact` for a NEVER man; a lost dodge gets no contact choice (the side review's outcomes-4, the
 *    Orchestrator's item 11); SIDESTEP's two play-state inputs at contact (`used`, `contested`) are the
 *    play's own, derived from the stream (the side review's site-1 and tests-1, the Orchestrator's item
 *    22); the bar on a throwaway on a contest tick lifts on the leaf only; M6's branches; throw first
 *    under the leaf; the arm is its base up to the contact site; the gate and the refusals; the same
 *    stream twice (rule 4).
 * 3. A man dodged at the contact site (the Orchestrator's ruling B, item 27): he stays live, DELAYED and
 *    unregistered, so a pick can follow on the tick and a caught escape can name him, on the contest label
 *    not yet drawn for him; a lost dodge he shed, caught on the same tick; a won dodge is not a shed for
 *    the catch's label; the rest of the tick after a won dodge at contact and after a dodge at a pick.
 *
 * Ratings are named by registry id (strength, agility, decisionMaking, awareness). The counts each test
 * asserts a floor for are MEASURED on these seeds: when the test was written (the stage notes,
 * part-2.7.md and, for the side review's items 22 and 23, part-2.9.md, give them), and again on
 * 2026-12-03, once the bull rush was played once a round, not twice (each line gives its log).
 */
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * What the pass play asked of the contact choice's parts, in the order it asked (pass-through spies;
 * nothing changed), and the play's event log, so a read of the in-pocket rule knows where it stands in
 * the stream (the seq the next event will carry).
 */
const H = vi.hoisted(() => ({ seq: [] as unknown[], log: undefined as { readonly nextSeq: number } | undefined }));

vi.mock("../src/events.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/events.js")>();
  /** The play's own log, unchanged, kept where the spies can read its next seq. */
  class SpiedLog extends real.PlayEventLog {
    constructor(...args: ConstructorParameters<typeof real.PlayEventLog>) {
      super(...args);
      H.log = this;
    }
  }
  return { ...real, PlayEventLog: SpiedLog };
});

vi.mock("../src/sim/sight.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/sight.js")>();
  return {
    ...real,
    rankContactChoice: vi.fn((a: Parameters<typeof real.rankContactChoice>[0]) => {
      const ranked = real.rankContactChoice(a);
      H.seq.push({
        kind: "rank",
        qb: String(a.qb.bio.id),
        approach: a.approach,
        urgency: a.urgency,
        throwawayOffered: a.throwawayOffered,
        sidestepAppeal: a.sidestepAppeal,
        ranked: ranked.map((x) => ({ response: x.response, appeal: x.appeal })),
      });
      return ranked;
    }),
    contactThrowawayOpen: vi.fn((f: Parameters<typeof real.contactThrowawayOpen>[0]) => {
      const open = real.contactThrowawayOpen(f);
      H.seq.push({ kind: "throwaway", legal: f.legal, onFreeRunClock: f.onFreeRunClock, from: f.from, open });
      return open;
    }),
    contactSidestepAppeal: vi.fn((a: Parameters<typeof real.contactSidestepAppeal>[0]) => {
      const appeal = real.contactSidestepAppeal(a);
      H.seq.push({ kind: "sidestepAppeal", approach: a.approach, tables: a.tables !== undefined, appeal });
      return appeal;
    }),
    sidestepOpen: vi.fn((a: Parameters<typeof real.sidestepOpen>[0]) => {
      const open = real.sidestepOpen(a);
      H.seq.push({
        kind: "sidestepOpen",
        rusher: String(a.threat.rusher),
        tick: a.tick,
        atContact: a.atContact === true,
        used: a.used,
        contested: a.contested,
        approach: a.threat.approach,
        sees: a.sight.sees(a.threat.rusher),
        grade: a.sight.gradeOf(a.threat.rusher),
        open,
      });
      return open;
    }),
  };
});
vi.mock("../src/sim/outs.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/outs.js")>();
  return {
    ...real,
    throwawayLegalInPocket: vi.fn((f: Parameters<typeof real.throwawayLegalInPocket>[0]) => {
      const legal = real.throwawayLegalInPocket(f);
      H.seq.push({ kind: "legal", tick: f.tick, legal, seq: H.log?.nextSeq ?? -1 });
      return legal;
    }),
  };
});

import { playerId } from "@ff/contracts";
import type { ContactFrom, MatchEvent, MatchEventEnvelope, PlayerState } from "@ff/contracts";
import { ATTR } from "../src/attrs.js";
import { simulatePassPlay } from "../src/index.js";
import type { ThreatApproach } from "../src/events.js";
import { appealFrom } from "../src/resolve/pocketMovement.js";
import { PocketRulesError } from "../src/sim/pocketRules.js";
import { simulatePassPlayWith } from "../src/sim/passPlay.js";
import { contactSidestepAppeal, contactThrowawayOpen, rankContactChoice, sidestepOpen } from "../src/sim/sight.js";
import type { ContactResponse, SidestepOpenArgs, SightGrade, SightView } from "../src/sim/sight.js";
import type { SightTunables, Tunables } from "../src/tunables.js";
import type { MatchGameState, PlayCalls, RushAlignment } from "../src/types.js";
import { buildScenario, makePlayer } from "./fixtures.js";
import { PASS_FIXTURES, L5_TUNABLES } from "./pocketTunables.js";
import { frontWithPicture, withPicture } from "./snapFixtures.js";
import { CONTACT_FILED, withStep4 } from "./step4Fixtures.js";
import { restampS5 } from "./step5Fixtures.js";
import { OUTS_FILED, withOuts } from "./step6Fixtures.js";
import {
  ALARM_TABLES_FILED,
  CONTACT_CHOICE_FILED,
  GRANTED_S7,
  J3L_TUNABLES,
  J3_TUNABLES,
  J6L_TUNABLES,
  J6_TUNABLES,
  LOOKS_FILED,
  OUTS_UNSEEN,
  S7LW_TUNABLES,
  S7_TUNABLES,
  SIDESTEP_FILED,
  SIGHT_J0_BUILT,
  SIGHT_J0_BUILT_NO_CHOICE,
  withDeclaredAlignments,
  withQbRatings,
  withStep7,
} from "./step7Fixtures.js";
import { playS7 } from "./step7Fixtures.js";
import type { Step7Record } from "./step7Fixtures.js";

afterEach(() => {
  H.seq.length = 0;
});

// --- 1. the parts ---------------------------------------------------------------------------------------

describe("ADR-089 step 7, 2.7: the contact choice's parts, as pure arithmetic", () => {
  const T = J6_TUNABLES;
  /** A passer with every rating the list reads (strength, agility, decisionMaking, awareness) at `v`. */
  const flat = (v: number, more: Readonly<Record<string, number>> = {}): PlayerState =>
    makePlayer(`qb${v}`, "Flat", "QB", { strength: v, agility: v, decisionMaking: v, awareness: v, ...more });
  const list = (qb: PlayerState, approach: ThreatApproach | "BLOCKED", throwawayOffered: boolean, sidestep?: number, urgency = 3): string[] =>
    rankContactChoice({
      tunables: T,
      qb,
      choice: CONTACT_CHOICE_FILED,
      approach,
      urgency,
      throwawayOffered,
      ...(sidestep === undefined ? {} : { sidestepAppeal: sidestep }),
    }).map((x) => `${x.response} ${x.appeal}`);

  it("rankContactChoice: §2.19's contact rows at flat ratings 30, 50, 60, 70 and 90 at urgency 3 (INFERRED there): a FREE man with no throwaway against the free-run clock, a THROUGH or ARC man, a PUSH or BLOCKED man", () => {
    const rows: Readonly<Record<string, readonly string[]>> = {
      FREE: ["SIDESTEP 60, FIGHT 24", "SIDESTEP 60, FIGHT 32", "SIDESTEP 60, FIGHT 36", "SIDESTEP 60, FIGHT 40", "SIDESTEP 60, FIGHT 48"],
      THROUGH: [
        "SIDESTEP 40, THROWAWAY 26, FIGHT 24",
        "SIDESTEP 40, THROWAWAY 37, FIGHT 32",
        "THROWAWAY 44, SIDESTEP 40, FIGHT 36",
        "THROWAWAY 49, FIGHT 40, SIDESTEP 40",
        "THROWAWAY 61, FIGHT 48, SIDESTEP 40",
      ],
      PUSH: ["FIGHT 34, THROWAWAY 26", "FIGHT 42, THROWAWAY 37", "FIGHT 46, THROWAWAY 44", "FIGHT 50, THROWAWAY 49", "THROWAWAY 61, FIGHT 58"],
    };
    [30, 50, 60, 70, 90].forEach((v, k) => {
      expect(list(flat(v), "FREE", false, 60).join(", "), `FREE at ${v}`).toBe(rows["FREE"]![k]);
      for (const approach of ["THROUGH", "ARC"] as const) expect(list(flat(v), approach, true, 40).join(", "), `${approach} at ${v}`).toBe(rows["THROUGH"]![k]);
      for (const approach of ["PUSH", "BLOCKED"] as const) expect(list(flat(v), approach, true).join(", "), `${approach} at ${v}`).toBe(rows["PUSH"]![k]);
    });
    // FIGHT's appeal is the leaf's own (base 40, strength/5 and agility/5) and THROWAWAY's today's, each as appealFrom computes it.
    for (const v of [30, 55, 81]) {
      const qb = flat(v, { strength: v + 7, agility: v - 9 });
      const ranked = rankContactChoice({ tunables: T, qb, choice: CONTACT_CHOICE_FILED, approach: "ARC", urgency: 3, throwawayOffered: true });
      expect(ranked.find((x) => x.response === "FIGHT")?.appeal).toBe(appealFrom(T, qb, CONTACT_CHOICE_FILED.fight, 3));
      expect(ranked.find((x) => x.response === "THROWAWAY")?.appeal).toBe(appealFrom(T, qb, T.pocketMovement.appeal.throwaway, 3));
    }
  });

  it("rankContactChoice: a tie keeps FIGHT, THROWAWAY, SIDESTEP; FIGHT is always on the list, THROWAWAY and SIDESTEP only when offered; FIGHT's slope is 0 and THROWAWAY's today's 8 a step", () => {
    // strength 90 and agility 95 at flat 70: FIGHT 40 + 4 + 5 = 49, THROWAWAY 49, SIDESTEP set to 49 beside them.
    expect(list(flat(70, { strength: 90, agility: 95 }), "THROUGH", true, 49)).toEqual(["FIGHT 49", "THROWAWAY 49", "SIDESTEP 49"]);
    expect(list(flat(70), "THROUGH", true, 49)).toEqual(["THROWAWAY 49", "SIDESTEP 49", "FIGHT 40"]);
    expect(list(flat(70), "THROUGH", false, 40)).toEqual(["FIGHT 40", "SIDESTEP 40"]);
    expect(list(flat(70), "THROUGH", false)).toEqual(["FIGHT 40"]);
    expect(list(flat(70), "PUSH", false)).toEqual(["FIGHT 50"]);
    expect(list(flat(70), "FREE", false)).toEqual(["FIGHT 40"]);
    for (const [urgency, expected] of [
      [0, ["FIGHT 40", "THROWAWAY 25"]],
      [1, ["FIGHT 40", "THROWAWAY 33"]],
      [2, ["THROWAWAY 41", "FIGHT 40"]],
      [3, ["THROWAWAY 49", "FIGHT 40"]],
      [4, ["THROWAWAY 57", "FIGHT 40"]],
    ] as const) {
      expect(list(flat(70), "ARC", true, undefined, urgency), `urgency ${urgency}`).toEqual(expected);
    }
  });

  it("contactThrowawayOpen: THROWAWAY with a hand on him only where the in-pocket rule allows it, never against a man on the free-run clock (D19), never from BEHIND", () => {
    let open = 0;
    for (const legal of [true, false]) {
      for (const onFreeRunClock of [true, false]) {
        for (const from of ["FRONT", "SIDE", "BEHIND"] as const satisfies readonly ContactFrom[]) {
          const offered = contactThrowawayOpen({ legal, onFreeRunClock, from });
          expect(offered, `${legal} ${onFreeRunClock} ${from}`).toBe(legal && !onFreeRunClock && from !== "BEHIND");
          if (offered) open += 1;
        }
      }
    }
    // Two of the twelve: legal, off the free-run clock, from the FRONT or the SIDE.
    expect(open).toBe(2);
  });

  it("contactSidestepAppeal: under the alarm his approach's table row (FREE 60, ARC 40, THROUGH 40; none for a PUSH man); without it the leaf's own, base 40 and slope 0, at every urgency", () => {
    const qb = flat(60);
    const at = (approach: ThreatApproach, urgency: number, tables?: typeof ALARM_TABLES_FILED): number | undefined =>
      contactSidestepAppeal({ tunables: J6_TUNABLES, qb, sidestep: SIDESTEP_FILED, ...(tables === undefined ? {} : { tables }), approach, urgency });
    expect((["FREE", "ARC", "THROUGH", "PUSH"] as const).map((a) => at(a, 3, ALARM_TABLES_FILED))).toEqual([60, 40, 40, undefined]);
    for (const urgency of [0, 1, 2, 3, 4]) for (const a of ["FREE", "ARC", "THROUGH"] as const) expect(at(a, urgency), `${a} ${urgency}`).toBe(40);
  });

  it("sidestepOpen at contact: contact meets the window, so a man there registered EARLY, FREE, ARC or THROUGH, is open; never once he has sidestepped, never after a contest or a dodge drawn on the tick, never a PUSH man or one with no approach, never a man unregistered or registered LATE", () => {
    const view = (sees: boolean, grade: SightGrade | undefined): SightView => ({ sees: () => sees, gradeOf: () => grade });
    const there = (approach?: ThreatApproach): SidestepOpenArgs["threat"] => ({ rusher: playerId("de1"), etaTick: 2.0, ...(approach === undefined ? {} : { approach }) });
    const open = (over: Partial<SidestepOpenArgs>): boolean =>
      sidestepOpen({ sidestep: SIDESTEP_FILED, sight: view(true, "EARLY"), threat: there("FREE"), tick: 2.0, used: false, contested: false, atContact: true, ...over });
    for (const approach of ["FREE", "ARC", "THROUGH"] as const) {
      expect(open({ threat: there(approach) }), approach).toBe(true);
      // Before contact the same man, 0 s out, is outside the window (0 < r10 <= 10).
      expect(open({ threat: there(approach), atContact: false }), approach).toBe(false);
      expect(open({ threat: there(approach), used: true }), approach).toBe(false);
      expect(open({ threat: there(approach), contested: true }), approach).toBe(false);
      expect(open({ threat: there(approach), sight: view(true, "LATE") }), approach).toBe(false);
      expect(open({ threat: there(approach), sight: view(false, "EARLY") }), approach).toBe(false);
    }
    expect(open({ threat: there("PUSH") })).toBe(false);
    expect(open({ threat: there() })).toBe(false);
  });
});

// --- the corpus -----------------------------------------------------------------------------------------

type Fixtures = readonly (readonly [string, () => { readonly state: MatchGameState; readonly calls: PlayCalls }])[];
const pictured: Fixtures = PASS_FIXTURES.map(([name, build]) => [
  `${name}, pictured`,
  () => {
    const { state, calls } = build();
    return { state, calls: withPicture(state, calls) };
  },
] as const);
/** H0's fixtures (H0's tree needs the snap picture). */
const H0_FIXTURES: Fixtures = [
  ...pictured,
  [
    "front +2",
    () => {
      const f = frontWithPicture({ extras: 2 });
      return { state: f.scenario.state, calls: f.calls };
    },
  ],
  [
    "front +2, a stunt",
    () => {
      const f = frontWithPicture({ extras: 2, stunts: [{ penetrator: playerId("dt1"), looper: playerId("de1"), complexity: "T_E" }] });
      return { state: f.scenario.state, calls: f.calls };
    },
  ],
];
/** The arms without the picture: the pass fixtures, which end with the bull rusher. */
const L_FIXTURES: Fixtures = PASS_FIXTURES;

/** The looks at a hard stand-in target (100, a test value), so that looks miss and men arrive unregistered (NEVER). */
const HARD: SightTunables["registration"] = { ...LOOKS_FILED, target: 100 };
/** A sight block on a tree with `caughtSeen` UNSEEN_IF_UNREGISTERED, as the looks need. */
const underLooks = (tree: Tunables, sight: SightTunables): Tunables => withStep7(withOuts(tree, OUTS_UNSEEN), { sight });

/** The choice beside the sidestep alone (J3's block, no looks and no alarm): SIDESTEP at the leaf's own appeal. */
const WITH_SIDESTEP: SightTunables = { sidestep: SIDESTEP_FILED, contactChoice: CONTACT_CHOICE_FILED };
/** The choice beside the looks alone (J1's block): a man not registered at contact has no choice, and no SIDESTEP. */
const WITH_LOOKS: SightTunables = { registration: LOOKS_FILED, contactChoice: CONTACT_CHOICE_FILED };

interface Arm {
  readonly name: string;
  readonly tunables: Tunables;
  /** The same tree without the contact choice. */
  readonly base: Tunables;
  readonly fixtures: Fixtures;
  /** Under a registration that rolls (this corpus's only one is the looks): a man not registered at contact (NEVER) has no choice. Without one every man has one. */
  readonly looks: boolean;
  /** SIDESTEP at contact: never (NONE), at the leaf's own appeal (OWN, the sidestep alone), or at his table's row (TABLES, under the alarm). */
  readonly sidestep: "NONE" | "OWN" | "TABLES";
}
const ARMS: readonly Arm[] = [
  { name: "J6 on H0's tree", tunables: J6_TUNABLES, base: S7_TUNABLES, fixtures: H0_FIXTURES, looks: false, sidestep: "NONE" },
  { name: "J6's block on the step-7 test tree", tunables: J6L_TUNABLES, base: S7LW_TUNABLES, fixtures: L_FIXTURES, looks: false, sidestep: "NONE" },
  {
    name: "the choice and the sidestep on H0's tree",
    tunables: withStep7(S7_TUNABLES, { sight: WITH_SIDESTEP }),
    base: J3_TUNABLES,
    fixtures: H0_FIXTURES,
    looks: false,
    sidestep: "OWN",
  },
  {
    name: "the choice and the sidestep on the step-7 test tree",
    tunables: withStep7(S7LW_TUNABLES, { sight: WITH_SIDESTEP }),
    base: J3L_TUNABLES,
    fixtures: L_FIXTURES,
    looks: false,
    sidestep: "OWN",
  },
  {
    name: "the choice and the looks on the step-7 test tree",
    tunables: underLooks(S7LW_TUNABLES, WITH_LOOKS),
    base: underLooks(S7LW_TUNABLES, { registration: LOOKS_FILED }),
    fixtures: L_FIXTURES,
    looks: true,
    sidestep: "NONE",
  },
  {
    name: "every built part on H0's tree",
    tunables: underLooks(S7_TUNABLES, SIGHT_J0_BUILT),
    base: underLooks(S7_TUNABLES, SIGHT_J0_BUILT_NO_CHOICE),
    fixtures: H0_FIXTURES,
    looks: true,
    sidestep: "TABLES",
  },
  {
    name: "every built part on the step-7 test tree",
    tunables: underLooks(S7LW_TUNABLES, SIGHT_J0_BUILT),
    base: underLooks(S7LW_TUNABLES, SIGHT_J0_BUILT_NO_CHOICE),
    fixtures: L_FIXTURES,
    looks: true,
    sidestep: "TABLES",
  },
  {
    name: "every built part at a hard look target on H0's tree",
    tunables: underLooks(S7_TUNABLES, { ...SIGHT_J0_BUILT, registration: HARD }),
    base: underLooks(S7_TUNABLES, { ...SIGHT_J0_BUILT_NO_CHOICE, registration: HARD }),
    fixtures: H0_FIXTURES,
    looks: true,
    sidestep: "TABLES",
  },
];
const SEEDS = 160;

interface LegalRead {
  readonly kind: "legal";
  readonly tick: number;
  readonly legal: boolean;
  /** Where the read stands in the stream: the seq of the next event, so every event with a lower seq came before it. */
  readonly seq: number;
}
interface ThrowawayCall {
  readonly kind: "throwaway";
  readonly legal: boolean;
  readonly onFreeRunClock: boolean;
  readonly from: ContactFrom;
  readonly open: boolean;
}
interface SidestepOpenCall {
  readonly kind: "sidestepOpen";
  readonly rusher: string;
  readonly tick: number;
  readonly atContact: boolean;
  readonly used: boolean;
  readonly contested: boolean;
  readonly approach: ThreatApproach | undefined;
  readonly sees: boolean;
  readonly grade: SightGrade | undefined;
  readonly open: boolean;
}
interface SidestepAppealCall {
  readonly kind: "sidestepAppeal";
  readonly approach: ThreatApproach;
  readonly tables: boolean;
  readonly appeal: number | undefined;
}
interface RankCall {
  readonly kind: "rank";
  readonly qb: string;
  readonly approach: ThreatApproach | "BLOCKED";
  readonly urgency: number;
  readonly throwawayOffered: boolean;
  readonly sidestepAppeal: number | undefined;
  readonly ranked: readonly { readonly response: ContactResponse; readonly appeal: number }[];
}
type Entry = LegalRead | ThrowawayCall | SidestepOpenCall | SidestepAppealCall | RankCall;

/** What the contact site asked for one man, in its order: the rule's read, THROWAWAY's, SIDESTEP's (where the sidestep is on) and the list. */
interface ContactCalls {
  readonly legal: LegalRead;
  readonly throwaway: ThrowawayCall;
  readonly sidestepOpen: SidestepOpenCall | undefined;
  readonly sidestepAppeal: SidestepAppealCall | undefined;
  readonly rank: RankCall;
}

/** The spies' entries cut into one group a man at the contact site, closed by his list. */
function contactCallsOf(seq: readonly Entry[]): { readonly groups: readonly ContactCalls[]; readonly legal: readonly LegalRead[] } {
  const groups: ContactCalls[] = [];
  let open: { legal?: LegalRead; throwaway?: ThrowawayCall; sidestepOpen?: SidestepOpenCall; sidestepAppeal?: SidestepAppealCall } = {};
  seq.forEach((e, k) => {
    if (e.kind === "throwaway") {
      const before = seq[k - 1];
      if (before?.kind !== "legal") throw new Error("a contact's THROWAWAY asked with no read of the in-pocket rule just before it");
      open = { legal: before, throwaway: e };
    } else if (e.kind === "sidestepOpen" && e.atContact) {
      open = { ...open, sidestepOpen: e };
    } else if (e.kind === "sidestepAppeal") {
      open = { ...open, sidestepAppeal: e };
    } else if (e.kind === "rank") {
      if (open.legal === undefined || open.throwaway === undefined) throw new Error("a contact list with no THROWAWAY asked before it");
      groups.push({ legal: open.legal, throwaway: open.throwaway, sidestepOpen: open.sidestepOpen, sidestepAppeal: open.sidestepAppeal, rank: e });
      open = {};
    }
  });
  return { groups, legal: seq.filter((e): e is LegalRead => e.kind === "legal") };
}

interface Played {
  readonly arm: Arm;
  readonly fixture: string;
  readonly build: () => { readonly state: MatchGameState; readonly calls: PlayCalls };
  readonly where: string;
  readonly seed: string;
  readonly state: MatchGameState;
  readonly events: readonly MatchEventEnvelope[];
  readonly ticks: readonly number[];
  readonly records: readonly Step7Record[];
  readonly calls: readonly ContactCalls[];
  readonly legal: readonly LegalRead[];
}

/** One play under step 7's petitions, its alignments declared, with what its contact site asked. */
function played(arm: Arm, fixture: string, build: Played["build"], seed: string, tunables: Tunables = arm.tunables): Played {
  H.seq.length = 0;
  const { state, calls } = build();
  const declared = withDeclaredAlignments(state, calls, tunables);
  const { events, records } = playS7(state, declared, seed, tunables);
  const { groups, legal } = contactCallsOf(H.seq as Entry[]);
  H.seq.length = 0;
  return { arm, fixture, build, where: `${arm.name} ${fixture} ${seed}`, seed, state, events, ticks: ticksOf(events), records, calls: groups, legal };
}

let corpusCache: readonly Played[] | undefined;
/** Every arm's plays, once (17,920 plays: SEEDS 160 a fixture, CHOSEN; the plays INFERRED by arithmetic over the arms' fixtures). */
function corpus(): readonly Played[] {
  corpusCache ??= ARMS.flatMap((arm) => arm.fixtures.flatMap(([fixture, build]) => Array.from({ length: SEEDS }, (_, i) => played(arm, fixture, build, `contact-${i}`))));
  return corpusCache;
}

/**
 * Two men arriving on one tick are rare in the corpus with the first man throwing it away or
 * sidestepping, so the grid's test also reads more seeds of the two fixtures where men arrive together
 * most (front +2 and the bull rusher), from seed 160: to 799 under the choice alone and for the bull
 * rusher beside the sidestep on the step-7 test tree, and to 5,499 for front +2 there, where the first of
 * two men dodging at contact, losing and then shedding him comes (the side review's tests-2: none before
 * seed 2,517, MEASURED).
 */
const TWO_MEN: readonly (readonly [arm: string, fixture: string, seeds: number])[] = [
  ["J6's block on the step-7 test tree", "front +2", 800],
  ["J6's block on the step-7 test tree", "bull rush", 800],
  ["the choice and the sidestep on the step-7 test tree", "front +2", 5500],
  ["the choice and the sidestep on the step-7 test tree", "bull rush", 800],
];
let twoMenCache: readonly Played[] | undefined;
function twoMenCorpus(): readonly Played[] {
  twoMenCache ??= TWO_MEN.flatMap(([name, fixture, seeds]) => {
    const arm = ARMS.find((x) => x.name === name);
    const build = arm?.fixtures.find(([f]) => f === fixture)?.[1];
    if (arm === undefined || build === undefined) throw new Error(`no ${fixture} under ${name}`);
    return Array.from({ length: seeds - SEEDS }, (_, i) => played(arm, fixture, build, `contact-${SEEDS + i}`));
  });
  return twoMenCache;
}

// --- reading the stream -----------------------------------------------------------------------------------

/** Each event's tick (an event without one stands on the last TICK's). */
function ticksOf(events: readonly MatchEventEnvelope[]): number[] {
  let tick = 0;
  return events.map((e) => {
    if (e.event.type === "TICK") tick = e.event.payload.tick;
    return (e.event as { tick?: number }).tick ?? tick;
  });
}
const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;
type CheckPayload = Extract<MatchEvent, { type: "CHECK" }>["payload"];
const checkOf = (e: MatchEventEnvelope | undefined): CheckPayload | undefined => (e?.event.type === "CHECK" ? e.event.payload : undefined);
/** The man and the name a rusher's label carries (`.../t<tick>/<rusherId>:<name>`). */
const MAN = /\/t(\d+\.\d)\/([^/:]+):([a-z0-9]+)$/;
function manOf(label: string | undefined): { readonly tick: number; readonly rusher: string; readonly name: string } | undefined {
  const m = MAN.exec(label ?? "");
  return m === null ? undefined : { tick: Number(m[1]), rusher: m[2]!, name: m[3]! };
}

interface Pick {
  readonly index: number;
  readonly seq: number;
  readonly tick: number;
  readonly rusher: string;
  readonly qb: string;
  readonly label: string;
  readonly check: CheckPayload;
  readonly response: ContactResponse;
  readonly calls: ContactCalls;
}

/** Every `:contact` pick of the play, with what followed it and what its contact site asked for him. */
function picksOf(p: Played): Pick[] {
  const found = p.events.flatMap((e, index) => {
    const c = checkOf(e);
    const man = manOf(c?.roll?.rngLabel);
    return c?.checkKind === "pocket_movement" && man?.name === "contact" ? [{ index, e, c, man }] : [];
  });
  if (found.length !== p.calls.length) throw new Error(`${p.where}: ${found.length} :contact picks against ${p.calls.length} lists asked`);
  return found.map(({ index, e, c, man }, k) => {
    const next = p.events[index + 1];
    let response: ContactResponse;
    if (next?.event.type === "QB_DECISION" && next.event.payload.choice === "HOLD") response = "FIGHT";
    else if (next?.event.type === "QB_DECISION" && next.event.payload.choice === "THROWAWAY") response = "THROWAWAY";
    else if (manOf(checkOf(next)?.roll?.rngLabel)?.name === "dodge" && p.records.some((r) => r.kind === "decision" && r.payload.choice === "SIDESTEP" && r.at.seq === next?.seq)) {
      response = "SIDESTEP";
    } else throw new Error(`${p.where}: a :contact pick followed by ${next?.event.type ?? "nothing"}`);
    return { index, seq: e.seq, tick: p.ticks[index]!, rusher: man.rusher, qb: String(c.actors[0]), label: c.roll!.rngLabel, check: c, response, calls: p.calls[k]! };
  });
}

/** A man's latest RUSH_THREAT before `index`. */
function threatBefore(p: Played, index: number, rusher: string): { readonly approach?: ThreatApproach; readonly alignment: RushAlignment; readonly etaTick: number; readonly state: string; readonly origin: string } | undefined {
  for (let i = index - 1; i >= 0; i--) {
    const e = p.events[i]!;
    if (e.event.type === "RUSH_THREAT" && String(e.event.payload.rusher) === rusher) return e.event.payload;
  }
  return undefined;
}

/** An act at the contact site: a man's `:contact` pick, or the contest of a man with no choice (NEVER). */
interface Act {
  readonly index: number;
  readonly tick: number;
  readonly rusher: string;
  readonly kind: "PICK" | "CONTEST";
}

/**
 * The contact site's acts, in stream order. A contest on a tick after a `scramble` CHECK on it is the
 * escape's (a caught escape, 2.8 of step 6), one after his own `:dodge` on the tick is the dodge's loss,
 * and one after his own `:contact` pick on the tick is that pick's FIGHT, so none of them is an act of
 * its own.
 */
function actsOf(p: Played): Act[] {
  const acts: Act[] = [];
  const escapes = new Set<number>();
  const before = new Set<string>();
  p.events.forEach((e, index) => {
    const c = checkOf(e);
    if (c === undefined) return;
    const tick = p.ticks[index]!;
    if (c.checkKind === "scramble") escapes.add(tick);
    const man = manOf(c.roll?.rngLabel);
    if (man === undefined) return;
    const his = `${tick}/${man.rusher}`;
    if (c.checkKind === "pocket_movement" && man.name === "contact") acts.push({ index, tick, rusher: man.rusher, kind: "PICK" });
    if (c.checkKind === "arrival_contest" && (man.name === "contest" || man.name === "contest2") && !escapes.has(tick) && !before.has(his)) {
      acts.push({ index, tick, rusher: man.rusher, kind: "CONTEST" });
    }
    if (man.name === "dodge" || man.name === "contact") before.add(his);
  });
  return acts;
}

/** The QB_HIT a contest names (the event right after it). */
function hitAfter(p: Played, index: number): { readonly rusher: string; readonly phase: string; readonly seen?: boolean; readonly from?: ContactFrom; readonly rollRef?: string } | undefined {
  const next = p.events[index + 1];
  return next?.event.type === "QB_HIT" ? { ...next.event.payload, rusher: String(next.event.payload.rusher) } : undefined;
}

/** The grid's order (§4.5 items 4 to 6): etaTick, then the priority alignment, then the rusher's id. */
function gridCompare(a: { readonly etaTick: number; readonly alignment: RushAlignment; readonly rusher: string }, b: typeof a): number {
  const priority = J6_TUNABLES.arrival.simultaneousArrivalPriority;
  if (!near(a.etaTick, b.etaTick)) return a.etaTick - b.etaTick;
  if (a.alignment !== b.alignment) return a.alignment === priority ? -1 : b.alignment === priority ? 1 : 0;
  return a.rusher.localeCompare(b.rusher);
}

/** M6's broken receiver (`m6Contact.brokenReceiverAt`, restated: the engine reads no calibration code): a route's latest phase at or before the tick is OPEN, SETTLED or DECAYING. */
function brokenReceiverAt(p: Played, tick: number): boolean {
  const latest = new Map<string, string>();
  p.events.forEach((e, i) => {
    if (e.event.type === "ROUTE_STATUS" && p.ticks[i]! <= tick + 1e-9) latest.set(String(e.event.payload.receiver), e.event.payload.phase);
  });
  return [...latest.values()].some((phase) => phase === "OPEN" || phase === "SETTLED" || phase === "DECAYING");
}

/** The in-pocket throwaways (POCKET_DURESS or CLOCK_EXPIRED), each with its index and tick. */
function pocketThrowawaysOf(p: Played): { readonly index: number; readonly tick: number; readonly rollRef: string | undefined }[] {
  return p.events.flatMap((e, index) =>
    e.event.type === "THROWAWAY" && e.event.payload.cause !== "OUT_OF_POCKET" ? [{ index, tick: p.ticks[index]!, rollRef: e.event.payload.rollRef }] : [],
  );
}

/**
 * Each caught escape (2.8 of step 6): a `scramble` CHECK banded CAUGHT_FROM_BEHIND, the events after it on
 * its tick up to the first `arrival_contest` CHECK or QB_HIT, and that contest's index when one is drawn
 * (none when the catch named nobody, or when the catcher's label was drawn already on the tick).
 */
function caughtEscapesOf(p: Played): { readonly index: number; readonly tick: number; readonly between: readonly MatchEventEnvelope[]; readonly contest: number | undefined }[] {
  return p.events.flatMap((e, index) => {
    const c = checkOf(e);
    if (c?.checkKind !== "scramble" || c.band !== "CAUGHT_FROM_BEHIND") return [];
    const tick = p.ticks[index]!;
    let end = index + 1;
    while (end < p.events.length && near(p.ticks[end]!, tick) && checkOf(p.events[end])?.checkKind !== "arrival_contest" && p.events[end]!.event.type !== "QB_HIT") end += 1;
    const contest = end < p.events.length && near(p.ticks[end]!, tick) && checkOf(p.events[end])?.checkKind === "arrival_contest" ? end : undefined;
    return [{ index, tick, between: p.events.slice(index + 1, end), contest }];
  });
}

/** The quarterback of the play's state. */
function qbOf(p: Played, id: string): PlayerState {
  const qb = p.state.players[id];
  if (qb === undefined) throw new Error(`${p.where}: no player ${id}`);
  return qb;
}

const LABEL_PREFIX = (label: string): string => label.slice(0, label.indexOf("/movement/"));

/**
 * The contact site's contests: each `:contest` or `:contest2` CHECK with no `scramble` CHECK and no
 * `:dodge` before it on its tick (a caught escape's contest and a lost dodge's are drawn at a pick, after
 * the contact site), with the seq it carries.
 */
function contactSiteContestsOf(p: Played): { readonly i: number; readonly tick: number; readonly seq: number }[] {
  const found: { readonly i: number; readonly tick: number; readonly seq: number }[] = [];
  const after = new Set<number>();
  p.events.forEach((e, i) => {
    const c = checkOf(e);
    if (c === undefined) return;
    const tick = p.ticks[i]!;
    const name = manOf(c.roll?.rngLabel)?.name;
    if (c.checkKind === "scramble" || name === "dodge") after.add(Math.round(tick * 10));
    if (c.checkKind === "arrival_contest" && (name === "contest" || name === "contest2") && !after.has(Math.round(tick * 10))) found.push({ i, tick, seq: e.seq });
  });
  return found;
}

/** M6's step-4 fold: each QB_DECISION THROWAWAY (its index) while some rusher's latest published state is ARRIVED. */
function throwawaysWithArrived(p: Played): number[] {
  const latest = new Map<string, string>();
  return p.events.flatMap((e, i) => {
    if (e.event.type === "RUSH_THREAT") latest.set(String(e.event.payload.rusher), e.event.payload.state);
    return e.event.type === "QB_DECISION" && e.event.payload.choice === "THROWAWAY" && [...latest.values()].includes("ARRIVED") ? [i] : [];
  });
}

/**
 * Item 22's two inputs at each `:contact` pick of a play under the sidestep, read from the stream alone
 * and asserted equal to what the contact site passed (`used`: a `:dodge` CHECK earlier in the play;
 * `contested`: an `arrival_contest` CHECK, a contest or a dodge, before the pick on its tick, so SIDESTEP
 * is shut), and AM-20 `sidestep`'s two clauses (R-4 item 37's): at most one `:dodge` a play, and none
 * after an `arrival_contest` on its tick. Returns what it read, for the counts.
 */
function sidestepInputsHold(p: Played): { readonly picks: readonly { readonly ss: SidestepOpenCall; readonly used: boolean; readonly contested: boolean }[]; readonly dodges: number; readonly contactDodges: number } {
  // Every arrival_contest CHECK of the play (a contest or a dodge), in stream order.
  const drawn = p.events.flatMap((e, i) => {
    const c = checkOf(e);
    return c?.checkKind === "arrival_contest" ? [{ i, tick: p.ticks[i]!, name: manOf(c.roll?.rngLabel)?.name }] : [];
  });
  const dodges = drawn.filter((c) => c.name === "dodge");
  expect(dodges.length, p.where).toBeLessThanOrEqual(1);
  for (const d of dodges) expect(drawn.filter((c) => c.i < d.i && near(c.tick, d.tick)), p.where).toEqual([]);
  const picks = picksOf(p).map((pick) => {
    const ss = pick.calls.sidestepOpen;
    if (ss === undefined) throw new Error(`${p.where}: no SIDESTEP asked at contact under the sidestep`);
    // The site's two inputs, from the stream alone.
    const used = dodges.some((d) => d.i < pick.index);
    const contested = drawn.some((c) => c.i < pick.index && near(c.tick, pick.tick));
    expect([ss.used, ss.contested], p.where).toEqual([used, contested]);
    if (used || contested) expect(ss.open, p.where).toBe(false);
    return { ss, used, contested };
  });
  const contactDodges = dodges.filter((d) => manOf(checkOf(p.events[d.i - 1])?.roll?.rngLabel)?.name === "contact").length;
  return { picks, dodges: dodges.length, contactDodges };
}

/** Every roll label anywhere in a play's events and step-7 records (each `rngLabel`, a roll's or its opposed roll's). */
function labelsOf(p: Played): string[] {
  const out: string[] = [];
  const walk = (x: unknown): void => {
    if (Array.isArray(x)) for (const y of x) walk(y);
    else if (x !== null && typeof x === "object") {
      for (const [k, v] of Object.entries(x)) {
        if (k === "rngLabel" && typeof v === "string") out.push(v);
        else walk(v);
      }
    }
  };
  for (const e of p.events) walk(e.event.payload);
  for (const r of p.records) walk(r.payload);
  return out;
}

/**
 * R-4 item 45's rules, restated on one play (rollAccounting.test.ts plays its own corpus): no roll label
 * twice, the records' rolls counted with the stream's; each `:contact` pick on its event's tick against a
 * man ARRIVED then, at most one a rusher a tick, never after its tick's `scramble` CHECK (a caught escape
 * takes no contact choice, ruling A).
 */
function rollsAndContactPicksHold(p: Played): void {
  const labels = labelsOf(p);
  expect(new Set(labels).size, p.where).toBe(labels.length);
  const arrivedAt = new Set<string>();
  const picked = new Set<string>();
  const escapes = new Set<number>();
  p.events.forEach((e, i) => {
    const tick = p.ticks[i]!;
    if (e.event.type === "RUSH_THREAT") {
      const key = `${tick.toFixed(1)}/${String(e.event.payload.rusher)}`;
      if (e.event.payload.state === "ARRIVED") arrivedAt.add(key);
      else arrivedAt.delete(key);
    }
    const c = checkOf(e);
    if (c?.checkKind === "scramble") escapes.add(Math.round(tick * 10));
    const man = manOf(c?.roll?.rngLabel);
    if (c?.checkKind !== "pocket_movement" || man?.name !== "contact") return;
    const key = `${man.tick.toFixed(1)}/${man.rusher}`;
    expect(near(man.tick, tick), p.where).toBe(true);
    expect(escapes.has(Math.round(tick * 10)), `${p.where}: ${key} after its tick's scramble CHECK`).toBe(false);
    expect(arrivedAt.has(key), `${p.where}: ${key} not ARRIVED`).toBe(true);
    expect(picked.has(key), `${p.where}: ${key} twice`).toBe(false);
    picked.add(key);
  });
}

// --- 2. in play ---------------------------------------------------------------------------------------------

describe("ADR-089 step 7, 2.7: the contact choice in play (alone, beside the sidestep or the looks alone, and with every part built so far)", () => {
  it("each option is offered only by its rule: FIGHT always; THROWAWAY where the in-pocket rule allows it (read just before, the bar lifted), never on the free-run clock, never from BEHIND; SIDESTEP only where 2.4's eligibility holds at contact, at his table's row or the leaf's own appeal, never without the sidestep; never on a caught escape", () => {
    const n = { picks: 0, throwawayOffered: 0, illegal: 0, freeRunClock: 0, behind: 0, sidestepOffered: 0, sidestepShut: 0, push: 0 };
    for (const p of corpus()) {
      for (const pick of picksOf(p)) {
        n.picks += 1;
        const { legal, throwaway, sidestepOpen: ss, sidestepAppeal, rank } = pick.calls;
        const responses = rank.ranked.map((x) => x.response);
        expect(new Set(responses).size, p.where).toBe(responses.length);
        expect(responses, p.where).toContain("FIGHT");
        // The rule's own read, on the pick's tick, is THROWAWAY's `legal`: with the leaf on, the bar on a contest tick is lifted.
        expect(near(legal.tick, pick.tick), p.where).toBe(true);
        expect(throwaway.legal, p.where).toBe(legal.legal);
        expect(throwaway.open, p.where).toBe(throwaway.legal && !throwaway.onFreeRunClock && throwaway.from !== "BEHIND");
        expect(responses.includes("THROWAWAY"), p.where).toBe(throwaway.open);
        expect(rank.throwawayOffered, p.where).toBe(throwaway.open);
        if (throwaway.open) n.throwawayOffered += 1;
        else if (!throwaway.legal) n.illegal += 1;
        else if (throwaway.onFreeRunClock) n.freeRunClock += 1;
        else n.behind += 1;
        // His approach is his threat's; a man on the free-run clock came by no won rep.
        const threat = threatBefore(p, pick.index, pick.rusher);
        expect(threat?.state, p.where).toBe("ARRIVED");
        expect(rank.approach, p.where).toBe(threat?.approach);
        if (throwaway.onFreeRunClock) expect(threat?.origin, p.where).not.toBe("WON_REP");
        if (rank.approach === "PUSH") n.push += 1;
        // The list's appeals: FIGHT the leaf's own (plus 10 against a PUSH man), THROWAWAY today's, at urgency 3.
        expect(rank.urgency, p.where).toBe(3);
        const qb = qbOf(p, pick.qb);
        const bonus = rank.approach === "PUSH" || rank.approach === "BLOCKED" ? CONTACT_CHOICE_FILED.pushOrBlockedBonus : 0;
        expect(rank.ranked.find((x) => x.response === "FIGHT")?.appeal, p.where).toBe(appealFrom(p.arm.tunables, qb, CONTACT_CHOICE_FILED.fight, 3) + bonus);
        if (throwaway.open) expect(rank.ranked.find((x) => x.response === "THROWAWAY")?.appeal, p.where).toBe(appealFrom(p.arm.tunables, qb, p.arm.tunables.pocketMovement.appeal.throwaway, 3));
        // SIDESTEP: asked only where the sidestep is on, for this man, at contact.
        if (p.arm.sidestep === "NONE") {
          expect(ss, p.where).toBeUndefined();
          expect(sidestepAppeal, p.where).toBeUndefined();
          expect(responses, p.where).not.toContain("SIDESTEP");
          continue;
        }
        if (ss === undefined) throw new Error(`${p.where}: no SIDESTEP asked at contact under the sidestep`);
        expect([ss.rusher, near(ss.tick, pick.tick), ss.atContact], p.where).toEqual([pick.rusher, true, true]);
        expect(ss.open, p.where).toBe(!ss.used && !ss.contested && ss.approach !== undefined && ss.approach !== "PUSH" && ss.sees && ss.grade === "EARLY");
        if (ss.open) {
          if (sidestepAppeal === undefined) throw new Error(`${p.where}: SIDESTEP open with no appeal asked`);
          // Under the alarm, his approach's table row: FREE 60, ARC and THROUGH 40 (AM-20 approachTables);
          // beside the sidestep alone, the leaf's own (base 40, slope 0).
          if (p.arm.sidestep === "TABLES") expect([sidestepAppeal.tables, sidestepAppeal.appeal], p.where).toEqual([true, ss.approach === "FREE" ? 60 : 40]);
          else expect([sidestepAppeal.tables, sidestepAppeal.appeal], p.where).toEqual([false, appealFrom(p.arm.tunables, qb, SIDESTEP_FILED.appeal, 3)]);
          expect(rank.sidestepAppeal, p.where).toBe(sidestepAppeal.appeal);
          expect(rank.ranked.find((x) => x.response === "SIDESTEP")?.appeal, p.where).toBe(sidestepAppeal.appeal);
          n.sidestepOffered += 1;
        } else {
          expect(sidestepAppeal, p.where).toBeUndefined();
          expect(responses, p.where).not.toContain("SIDESTEP");
          n.sidestepShut += 1;
        }
      }
    }
    // Never on a caught escape (the Orchestrator's ruling A on the side review's offer-1, site-2 and tests-4;
    // the build's FL3 readings, item 41): a caught escape's contact is the escape's own contest, drawn at
    // once. Between the scramble CHECK banded CAUGHT_FROM_BEHIND and that contest stands nothing but a live
    // catcher's ARRIVED: no :contact CHECK, no :dodge, no QB_DECISION. Under the sidestep no SIDESTEP and no
    // :dodge follows on its tick, also for a catcher who would meet sidestepOpen's other inputs at contact
    // (live and seen, his approach FREE, ARC or THROUGH, no dodge yet in the play, no contest yet on the tick).
    const caught = { total: 0, liveSeen: 0, liveUnseen: 0, blockedSeen: 0, blockedUnseen: 0, noContest: 0, liveSeenOnJ6: 0, sidestepArms: 0, wouldMeetSidestep: 0 };
    for (const p of corpus()) {
      for (const c of caughtEscapesOf(p)) {
        caught.total += 1;
        // No CHECK and no decision after the escape roll on its tick before his contest, and at most one threat
        // published, the catcher's ARRIVED (with no contest, a catch that named nobody, the play's end follows).
        expect(c.between.filter((e) => e.event.type === "CHECK" || e.event.type === "QB_DECISION").map((e) => e.seq), p.where).toEqual([]);
        const threats = c.between.flatMap((e) => (e.event.type === "RUSH_THREAT" ? [e.event.payload] : []));
        expect(threats.map((t) => t.state), p.where).toEqual(threats.length === 0 ? [] : ["ARRIVED"]);
        const live = threats[0];
        if (c.contest === undefined) {
          caught.noContest += 1;
        } else {
          expect(c.between.length, p.where).toBe(threats.length);
          const hit = hitAfter(p, c.contest);
          const contest = checkOf(p.events[c.contest]);
          expect(hit?.rollRef, p.where).toBe(contest?.roll?.rngLabel);
          if (live !== undefined) expect(manOf(contest?.roll?.rngLabel)?.rusher, p.where).toBe(String(live.rusher));
          const key = `${live === undefined ? "blocked" : "live"}${hit?.seen === false ? "Unseen" : "Seen"}` as "liveSeen" | "liveUnseen" | "blockedSeen" | "blockedUnseen";
          caught[key] += 1;
          if (key === "liveSeen" && p.arm.name === "J6 on H0's tree") caught.liveSeenOnJ6 += 1;
        }
        if (p.arm.sidestep === "NONE") continue;
        caught.sidestepArms += 1;
        const rest = p.events.slice(c.index + 1).filter((_, i) => near(p.ticks[c.index + 1 + i]!, c.tick));
        expect(rest.filter((e) => manOf(checkOf(e)?.roll?.rngLabel)?.name === "dodge").map((e) => e.seq), p.where).toEqual([]);
        expect(p.records.filter((r) => r.kind === "decision" && r.payload.choice === "SIDESTEP" && rest.some((e) => e.seq === r.at.seq)), p.where).toEqual([]);
        const dodgedBefore = p.events.slice(0, c.index).some((e) => manOf(checkOf(e)?.roll?.rngLabel)?.name === "dodge");
        const contestedBefore = p.events.slice(0, c.index).some((e, i) => checkOf(e)?.checkKind === "arrival_contest" && near(p.ticks[i]!, c.tick));
        const seen = c.contest !== undefined && hitAfter(p, c.contest)?.seen !== false;
        if (live !== undefined && seen && live.approach !== undefined && live.approach !== "PUSH" && !dodgedBefore && !contestedBefore) caught.wouldMeetSidestep += 1;
      }
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 581 picks; THROWAWAY offered 65,
    // shut 428 by the rule, 85 by the free-run clock, 3 from BEHIND; SIDESTEP offered 73, shut 134; 12 against a
    // PUSH man. Caught escapes: 318, a live catcher seen 151 (69 on J6's arm) and unseen 7, a blocked catcher
    // seen 43 and unseen 13, no contest 104 (a catch that named nobody, or his label drawn already); 193 under
    // the sidestep, 74 of them by a catcher who would meet sidestepOpen's other inputs at contact.
    expect(caught.total).toBeGreaterThan(170);
    expect(caught.liveSeen).toBeGreaterThan(75);
    expect(caught.liveSeenOnJ6).toBeGreaterThan(30);
    expect(caught.liveUnseen).toBeGreaterThan(2);
    expect(caught.blockedSeen).toBeGreaterThan(20);
    expect(caught.blockedUnseen).toBeGreaterThan(6);
    expect(caught.wouldMeetSidestep).toBeGreaterThan(35);
    expect(n.picks).toBeGreaterThan(300);
    expect(n.throwawayOffered).toBeGreaterThan(30);
    expect(n.illegal).toBeGreaterThan(200);
    expect(n.freeRunClock).toBeGreaterThan(40);
    expect(n.behind).toBeGreaterThan(1);
    expect(n.sidestepOffered).toBeGreaterThan(40);
    expect(n.sidestepShut).toBeGreaterThan(70);
    expect(n.push).toBeGreaterThan(0);
  });

  it("the pick is today's ranked pick: one pocket_movement CHECK on movement/t<tick>/<rusherId>:contact, the quarterback its one actor, today's target and terms (on every pick, the arm's own pocketMovement.checkTerms by registry id), its band naming the rank on the list (clamped to its length)", () => {
    const today = J6_TUNABLES.pocketMovement;
    const takeRank = new Map<string, number>(today.bands.map((b) => [b.label, b.takeRank]));
    // A term's registry id, as the pick writes it in testsAttrs (pocketMovement.ts's attrIdOf, restated).
    const termIds = (t: Tunables): unknown[] => t.pocketMovement.checkTerms.map((term) => (ATTR as Readonly<Record<string, unknown>>)[term.attr]);
    const n = { picks: 0, beside: 0 };
    for (const p of corpus()) {
      const terms = termIds(p.arm.tunables);
      // Every arm here keeps today's terms (poise and awareness), J6's own.
      expect(terms, p.where).toEqual(termIds(J6_TUNABLES));
      const movement = p.events.flatMap((e) => (checkOf(e)?.checkKind === "pocket_movement" && /:movement$/.test(checkOf(e)?.roll?.rngLabel ?? "") ? [checkOf(e)!] : []));
      for (const pick of picksOf(p)) {
        expect(pick.label, p.where).toBe(`${LABEL_PREFIX(pick.label)}/movement/t${pick.tick.toFixed(1)}/${pick.rusher}:contact`);
        expect(pick.check.actors.map(String), p.where).toEqual([pick.qb]);
        expect(pick.check.target, p.where).toBe(today.target);
        // Today's terms on every pick; and the same as must act's own pick on this play, where it has one.
        expect(pick.check.testsAttrs, p.where).toEqual(terms);
        if (movement[0] !== undefined) {
          expect(pick.check.testsAttrs, p.where).toEqual(movement[0].testsAttrs);
          n.beside += 1;
        }
        const rank = takeRank.get(String(pick.check.band));
        if (rank === undefined) throw new Error(`${p.where}: a band ${String(pick.check.band)} not on today's table`);
        const ranked = pick.calls.rank.ranked;
        expect(pick.response, p.where).toBe(ranked[Math.min(rank, ranked.length - 1)]!.response);
        n.picks += 1;
      }
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 581 picks, 552 of them on a play
    // with must act's own pick.
    expect(n.picks).toBeGreaterThan(300);
    expect(n.beside).toBeGreaterThan(280);
  });

  it("FIGHT is published as HOLD, then his contest (:contest, or :contest2 after the play's first shed) on the tick's rush fork and the QB_HIT naming it, SHED or SACK, seen, from where THROWAWAY's rule read it", () => {
    const n = { fight: 0, shed: 0, sack: 0 };
    for (const p of corpus()) {
      for (const pick of picksOf(p).filter((x) => x.response === "FIGHT")) {
        n.fight += 1;
        const decision = p.events[pick.index + 1]!;
        expect(decision.event.type === "QB_DECISION" ? decision.event.payload : undefined, p.where).toEqual({ choice: "HOLD" });
        const contest = checkOf(p.events[pick.index + 2]);
        const shedBefore = p.events.slice(0, pick.index).some((e) => e.event.type === "QB_HIT" && e.event.payload.phase === "SHED");
        const rush = `${LABEL_PREFIX(pick.label)}/rush/t${pick.tick.toFixed(1)}/${pick.rusher}`;
        expect([contest?.checkKind, contest?.roll?.rngLabel, contest?.actors.map(String)], p.where).toEqual([
          "arrival_contest",
          `${rush}:${shedBefore ? "contest2" : "contest"}`,
          [pick.rusher, pick.qb],
        ]);
        const hit = hitAfter(p, pick.index + 2);
        expect([hit?.rusher, hit?.rollRef, hit?.seen, hit?.from], p.where).toEqual([pick.rusher, contest?.roll?.rngLabel, true, pick.calls.throwaway.from]);
        expect(["SHED", "SACK"], p.where).toContain(hit?.phase);
        if (hit?.phase === "SACK") n.sack += 1;
        else n.shed += 1;
      }
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 483 FIGHTs, 151 shed, 332 sacks.
    expect(n.fight).toBeGreaterThan(240);
    expect(n.shed).toBeGreaterThan(75);
    expect(n.sack).toBeGreaterThan(160);
  });

  it("a throwaway with a hand on him: QB_DECISION THROWAWAY, QB_HIT ARRIVAL for him (no rollRef, seen), then THROWAWAY POCKET_DURESS naming the :contact CHECK, in the tackle box; the play's last act, on a tick the in-pocket rule allows it", () => {
    let n = 0;
    for (const p of corpus()) {
      for (const pick of picksOf(p).filter((x) => x.response === "THROWAWAY")) {
        n += 1;
        const [decision, hit, act] = [p.events[pick.index + 1]!, p.events[pick.index + 2]!, p.events[pick.index + 3]!];
        expect(decision.event.type === "QB_DECISION" ? decision.event.payload : undefined, p.where).toEqual({ choice: "THROWAWAY" });
        if (hit.event.type !== "QB_HIT") throw new Error(`${p.where}: no QB_HIT after a throwaway with a hand on him`);
        const h = hit.event.payload;
        expect([String(h.qb), String(h.rusher), h.phase, h.rollRef, h.seen, h.from, h.approach], p.where).toEqual([
          pick.qb,
          pick.rusher,
          "ARRIVAL",
          undefined,
          true,
          pick.calls.throwaway.from,
          pick.calls.rank.approach,
        ]);
        expect(act.event.type === "THROWAWAY" ? act.event.payload : undefined, p.where).toEqual({ cause: "POCKET_DURESS", rollRef: pick.label, outsideTackleBox: false });
        expect(pick.calls.legal.legal, p.where).toBe(true);
        // The ball is gone: no CHECK, decision, hit or threat after it.
        const after = p.events.slice(pick.index + 4).filter((e) => ["CHECK", "QB_DECISION", "QB_HIT", "RUSH_THREAT", "THROWAWAY", "PASS"].includes(e.event.type));
        expect(after.map((e) => e.event.type), p.where).toEqual([]);
      }
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 54.
    expect(n).toBeGreaterThan(25);
  });

  it("SIDESTEP at contact is 2.4's dodge: the decision on the recorder, then its :dodge CHECK; a win DELAYED naming it, and the contact site goes on; a loss his contest, with no second ARRIVED for him and no pick between", () => {
    const n = { sidestep: 0, won: 0, lost: 0 };
    for (const p of corpus()) {
      for (const pick of picksOf(p).filter((x) => x.response === "SIDESTEP")) {
        n.sidestep += 1;
        const dodge = checkOf(p.events[pick.index + 1]);
        const rush = `${LABEL_PREFIX(pick.label)}/rush/t${pick.tick.toFixed(1)}`;
        expect([dodge?.checkKind, dodge?.roll?.rngLabel, dodge?.opposedRoll?.rngLabel], p.where).toEqual([
          "arrival_contest",
          `${rush}/${pick.rusher}:dodge`,
          `${rush}/${pick.qb}:dodge:${pick.rusher}`,
        ]);
        const next = p.events[pick.index + 2]!;
        if (dodge?.band === "QB_DODGES") {
          n.won += 1;
          expect(next.event.type === "RUSH_THREAT" ? [String(next.event.payload.rusher), next.event.payload.state, next.event.payload.rollRef] : [], p.where).toEqual([
            pick.rusher,
            "DELAYED",
            dodge.roll?.rngLabel,
          ]);
          continue;
        }
        n.lost += 1;
        expect(dodge?.band, p.where).toBe("RUSHER_CONNECTS");
        // He is there already: his contest comes next, with no RUSH_THREAT for him and no pick between.
        const contest = checkOf(next);
        expect([contest?.checkKind, manOf(contest?.roll?.rngLabel)?.rusher, ["contest", "contest2"].includes(manOf(contest?.roll?.rngLabel)?.name ?? "")], p.where).toEqual([
          "arrival_contest",
          pick.rusher,
          true,
        ]);
        expect(hitAfter(p, pick.index + 2)?.rollRef, p.where).toBe(contest?.roll?.rngLabel);
      }
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 44 SIDESTEPs at contact, 22 won,
    // 22 lost.
    expect(n.sidestep).toBeGreaterThan(24);
    expect(n.won).toBeGreaterThan(10);
    expect(n.lost).toBeGreaterThan(10);
  });

  it("every arrived man in the grid's order at the contact site, until a sack or a throwaway ends the play; two men arriving on one tick under each choice: after FIGHT, a shed lets the next man act; after THROWAWAY nobody does; after SIDESTEP, a won dodge or a shed lets him; the next man acting is counted by the first man's choice (the side review's tests-2)", () => {
    const n = { ticks: 0, twoMen: 0, firstFight: 0, firstThrowaway: 0, firstSidestep: 0, firstNever: 0, ended: 0 };
    // The second man acting, by the first man's choice: FIGHT then a shed, a won dodge, or a lost dodge then
    // a shed (after THROWAWAY nobody acts, asserted below).
    const next = { afterFight: 0, afterWonDodge: 0, afterLostDodgeShed: 0 };
    for (const p of [...corpus(), ...twoMenCorpus()]) {
      const acts = actsOf(p);
      const picks = new Map(picksOf(p).map((x) => [x.index, x]));
      const ticks = [...new Set(acts.map((a) => a.tick))];
      for (const tick of ticks) {
        n.ticks += 1;
        const here = acts.filter((a) => near(a.tick, tick));
        expect(new Set(here.map((a) => a.rusher)).size, p.where).toBe(here.length);
        // The men ARRIVED when the contact site began, in the grid's order.
        const first = here[0]!.index;
        const men = new Map<string, { etaTick: number; alignment: RushAlignment; rusher: string; state: string }>();
        p.events.slice(0, first).forEach((e, i) => {
          if (e.event.type !== "RUSH_THREAT") return;
          const rusher = String(e.event.payload.rusher);
          // A man ARRIVED at the top of this tick whom the line battle then DELAYED on the same tick is still one
          // of the tick's arrived men at the contact site.
          if (e.event.payload.state === "DELAYED" && men.get(rusher)?.state === "ARRIVED" && near(p.ticks[i]!, tick)) return;
          men.set(rusher, { ...e.event.payload, rusher });
        });
        const arrived = [...men.values()].filter((m) => m.state === "ARRIVED" && m.etaTick <= tick + 1e-9).sort(gridCompare);
        expect(here.map((a) => a.rusher), p.where).toEqual(arrived.slice(0, here.length).map((m) => m.rusher));
        if (here.length < arrived.length) {
          // The play ended at the last man who acted: his sack or his throwaway.
          const last = here.at(-1)!;
          const ended = p.events.slice(last.index).some((e) => (e.event.type === "QB_HIT" && e.event.payload.phase === "SACK") || e.event.type === "THROWAWAY");
          expect(ended, p.where).toBe(true);
          n.ended += 1;
        }
        if (arrived.length < 2) continue;
        n.twoMen += 1;
        const lead = picks.get(here[0]!.index);
        const second = here.length > 1;
        if (lead === undefined) {
          n.firstNever += 1;
          expect(second, p.where).toBe(hitAfter(p, here[0]!.index)?.phase === "SHED");
        } else if (lead.response === "FIGHT") {
          n.firstFight += 1;
          expect(second, p.where).toBe(hitAfter(p, lead.index + 2)?.phase === "SHED");
          if (second) next.afterFight += 1;
        } else if (lead.response === "THROWAWAY") {
          n.firstThrowaway += 1;
          expect(second, p.where).toBe(false);
        } else {
          n.firstSidestep += 1;
          const dodge = checkOf(p.events[lead.index + 1]);
          const won = dodge?.band === "QB_DODGES";
          expect(second, p.where).toBe(won || hitAfter(p, lead.index + 2)?.phase === "SHED");
          if (second && won) next.afterWonDodge += 1;
          if (second && !won) next.afterLostDodgeShed += 1;
        }
      }
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 3,233 contact ticks, 278 ended
    // before every arrived man acted; 400 with two men or more arrived, the first man's FIGHT 348, THROWAWAY 11,
    // SIDESTEP 35, no choice (NEVER) 6; the next man acted after FIGHT 96 times, after a won dodge 21 and after a
    // lost dodge then a shed 5.
    expect(n.ticks).toBeGreaterThan(750);
    expect(n.ended).toBeGreaterThan(110);
    expect(n.twoMen).toBeGreaterThan(150);
    expect(n.firstFight).toBeGreaterThan(140);
    expect(n.firstThrowaway).toBeGreaterThan(6);
    expect(n.firstSidestep).toBeGreaterThan(2);
    expect(n.firstNever).toBeGreaterThan(3);
    expect(next.afterFight).toBeGreaterThan(48);
    expect(next.afterWonDodge).toBeGreaterThan(10);
    expect(next.afterLostDodgeShed).toBeGreaterThan(2);
  });

  it("no :contact for a NEVER man: his contest comes with no pick, unseen (QB_HIT seen false), and only under a registration that rolls (this corpus's one is the looks); every man with a pick is seen at his hit", () => {
    const n = { never: 0 };
    for (const p of corpus()) {
      const picks = picksOf(p);
      for (const act of actsOf(p)) {
        const hit = hitAfter(p, act.index);
        if (act.kind === "PICK") continue;
        // A contest with no pick of his own on its tick.
        expect(picks.some((x) => x.rusher === act.rusher && near(x.tick, act.tick)), p.where).toBe(false);
        // A man he has not registered needs a registration that rolls; this corpus has no ONE_ROLL arm, so here it is the looks.
        expect(p.arm.looks, `${p.where}: a contest with no choice without a registration that rolls`).toBe(true);
        expect(hit?.seen, p.where).toBe(false);
        n.never += 1;
      }
      for (const pick of picks) {
        const hits = p.events.slice(pick.index).filter((e, i) => e.event.type === "QB_HIT" && String(e.event.payload.rusher) === pick.rusher && near(p.ticks[pick.index + i]!, pick.tick));
        for (const h of hits) expect(h.event.type === "QB_HIT" ? h.event.payload.seen : undefined, p.where).toBe(true);
      }
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 19.
    expect(n.never).toBeGreaterThan(9);
  });

  it("a lost dodge gets no contact choice (the side review's outcomes-4), with the contact choice and the sidestep both on: at the alarm or must act and at contact, his contest follows the dodge with no pick between and no :contact for him after it on its tick", () => {
    const n = { lostAtPicks: 0, lostAtContact: 0 };
    for (const p of corpus().filter((x) => x.arm.sidestep !== "NONE")) {
      p.events.forEach((e, index) => {
        const c = checkOf(e);
        const man = manOf(c?.roll?.rngLabel);
        if (c?.checkKind !== "arrival_contest" || man?.name !== "dodge" || c.band !== "RUSHER_CONNECTS") return;
        const tick = p.ticks[index]!;
        const atContact = manOf(checkOf(p.events[index - 1])?.roll?.rngLabel)?.name === "contact";
        if (atContact) n.lostAtContact += 1;
        else n.lostAtPicks += 1;
        // The contest: next at contact (he is there already); after his ARRIVED at the alarm or must act.
        const at = atContact ? index + 1 : index + 2;
        if (!atContact) {
          const arrived = p.events[index + 1]!;
          expect(arrived.event.type === "RUSH_THREAT" ? [String(arrived.event.payload.rusher), arrived.event.payload.state] : [], p.where).toEqual([man.rusher, "ARRIVED"]);
        }
        const contest = checkOf(p.events[at]);
        expect([contest?.checkKind, manOf(contest?.roll?.rngLabel)?.rusher], p.where).toEqual(["arrival_contest", man.rusher]);
        expect(hitAfter(p, at)?.rollRef, p.where).toBe(contest?.roll?.rngLabel);
        // No pick between the dodge and the hit, and no :contact for him after the dodge on its tick.
        expect(p.events.slice(index + 1, at + 2).some((x) => checkOf(x)?.checkKind === "pocket_movement"), p.where).toBe(false);
        const later = p.events.slice(index + 1).filter((x, i) => near(p.ticks[index + 1 + i]!, tick) && manOf(checkOf(x)?.roll?.rngLabel)?.name === "contact" && manOf(checkOf(x)?.roll?.rngLabel)?.rusher === man.rusher);
        expect(later, p.where).toEqual([]);
      });
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 379 lost at the alarm or must act,
    // 22 at contact.
    expect(n.lostAtPicks).toBeGreaterThan(190);
    expect(n.lostAtContact).toBeGreaterThan(12);
  });

  it("SIDESTEP's two play-state inputs at the contact site are the play's own (the side review's site-1 and tests-1): used exactly when a :dodge CHECK stands earlier in the play, contested exactly when an arrival_contest CHECK (:contest, :contest2 or :dodge) stands before the pick on its tick; at most one :dodge a play, and no arrival_contest before a :dodge on its tick", () => {
    const n = { picks: 0, used: 0, contested: 0, usedAlone: 0, contestedAlone: 0, dodges: 0, contactDodges: 0 };
    for (const p of [...corpus(), ...twoMenCorpus()].filter((x) => x.arm.sidestep !== "NONE")) {
      const read = sidestepInputsHold(p);
      n.dodges += read.dodges;
      n.contactDodges += read.contactDodges;
      for (const { ss, used, contested } of read.picks) {
        n.picks += 1;
        // Each shut case by its cause; "alone" where every other condition of 2.4's eligibility holds, so
        // that cause alone shuts SIDESTEP for him.
        const otherwise = ss.approach !== undefined && ss.approach !== "PUSH" && ss.sees && ss.grade === "EARLY";
        if (used) n.used += 1;
        if (contested) n.contested += 1;
        if (used && !contested && otherwise) n.usedAlone += 1;
        if (contested && !used && otherwise) n.contestedAlone += 1;
      }
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 2,346 picks under the sidestep;
    // SIDESTEP shut by used 2,090 (2,052 by that alone) and by contested 36 (3 by that alone); 6,307 :dodge CHECKs,
    // 170 of them at contact.
    expect(n.picks).toBeGreaterThan(1100);
    expect(n.used).toBeGreaterThan(1000);
    expect(n.usedAlone).toBeGreaterThan(1000);
    expect(n.contested).toBeGreaterThan(15);
    expect(n.contestedAlone).toBeGreaterThan(0);
    expect(n.contactDodges).toBeGreaterThan(80);
  });

  it("the bar on a throwaway on a contest tick lifts on the contactChoice leaf only: with it a throwaway can follow a contest or a dodge drawn on its tick (at the contact site, or later on the tick after a shed); without it (each arm's base, step 6's bar) none does, and a read the bar turned down is a legal read after a contact-site contest on its tick", () => {
    const n = { legalAfterContest: 0, laterAfterContest: 0, base: 0, barredInBase: 0, basePlays: 0, baseWithArrived: 0 };
    // A contest or a dodge drawn on the tick (each is an `arrival_contest` CHECK, and each sets the bar).
    const drawnOf = (p: Played): { readonly i: number; readonly tick: number }[] =>
      p.events.flatMap((e, i) => (checkOf(e)?.checkKind === "arrival_contest" ? [{ i, tick: p.ticks[i]! }] : []));
    for (const p of [...corpus(), ...twoMenCorpus()]) {
      const drawn = drawnOf(p);
      // At the contact site, THROWAWAY's rule read legal after a contest or a dodge drawn on his tick. The
      // proof that the leaf lifts the bar there is the each-option test's check that THROWAWAY's `legal` is
      // the rule's own read just before it: these reads are where that check bites. (None of them was
      // offered and no throwaway with a hand on him followed a contest on its tick on these seeds, the
      // free-run clock or BEHIND shutting it, MEASURED; that is the seeds', not a rule, so neither is held.)
      for (const pick of picksOf(p)) {
        if (!drawn.some((c) => near(c.tick, pick.tick) && c.i < pick.index)) continue;
        if (pick.calls.throwaway.legal) n.legalAfterContest += 1;
      }
      for (const t of pocketThrowawaysOf(p)) if (drawn.some((c) => near(c.tick, t.tick) && c.i < t.index) && manOf(t.rollRef)?.name !== "contact") n.laterAfterContest += 1;
    }
    // Each arm's base: the same plays without the leaf keep step 6's bar. In the base every read of the rule
    // is at a pick or CLOCK_EXPIRED, after the contact site on its tick. A read the bar turned down is one the
    // rule calls legal with a contact-site contest before it on its tick, by stream position (the read's
    // seq); a caught escape's contest (after a scramble CHECK) and a :dodge or a lost dodge's contest at a
    // pick are drawn after that pick's reads, so none of them counts.
    for (const arm of ARMS) {
      for (const [fixture, build] of arm.fixtures) {
        for (let i = 0; i < SEEDS; i += 4) {
          const b = played(arm, fixture, build, `contact-${i}`, arm.base);
          n.basePlays += 1;
          const drawn = drawnOf(b);
          for (const t of pocketThrowawaysOf(b)) if (drawn.some((c) => near(c.tick, t.tick) && c.i < t.index)) n.base += 1;
          const site = contactSiteContestsOf(b);
          for (const read of b.legal) {
            expect(read.seq, b.where).toBeGreaterThan(0);
            if (read.legal && site.some((c) => near(c.tick, read.tick) && c.seq < read.seq)) n.barredInBase += 1;
          }
          // M6's step-4 fold on the base: no THROWAWAY decision while a man stands ARRIVED before step 7's leaf.
          n.baseWithArrived += throwawaysWithArrived(b).length;
          expect(b.calls, b.where).toEqual([]);
        }
      }
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): with the leaf, 2 reads legal at the
    // contact site after a contest on its tick and 46 throwaways later on such a tick; in the bases (4,480 plays),
    // none, no THROWAWAY decision while a man stood ARRIVED, and 18 legal reads the bar turned down (part-2.7.md
    // and readings-for-fl3.md item 27 give the earlier counts and the way they were counted).
    expect(n.base).toBe(0);
    expect(n.baseWithArrived).toBe(0);
    expect(n.legalAfterContest).toBeGreaterThan(0);
    expect(n.laterAfterContest).toBeGreaterThan(20);
    expect(n.barredInBase).toBeGreaterThan(8);
  });

  it("M6's branches: every man at the contact site ends in one branch (FIGHT, a throwaway with a hand on him, SIDESTEP, or no choice for a NEVER man); every throwaway with a hand on him has a receiver past his break (M6's bound, its rule restated, the engine reading no calibration code); THROWAWAY decisions while a man stands ARRIVED, none before step 7 (each arm's base, held in the bar's test), come with the leaf only, each right after a :contact pick", () => {
    const n = { contacts: 0, FIGHT: 0, THROWAWAY: 0, SIDESTEP: 0, NEVER: 0, fightSacks: 0, withArrived: 0 };
    for (const p of corpus()) {
      const picks = new Map(picksOf(p).map((x) => [x.index, x]));
      for (const act of actsOf(p)) {
        n.contacts += 1;
        const pick = picks.get(act.index);
        if (pick === undefined) {
          // No choice (NEVER): his contest, and the QB_HIT naming it.
          const contest = checkOf(p.events[act.index]);
          expect([hitAfter(p, act.index)?.rusher, hitAfter(p, act.index)?.rollRef], p.where).toEqual([act.rusher, contest?.roll?.rngLabel]);
          n.NEVER += 1;
          continue;
        }
        n[pick.response] += 1;
        if (pick.response === "FIGHT" && hitAfter(p, pick.index + 2)?.phase === "SACK") n.fightSacks += 1;
        if (pick.response === "THROWAWAY") expect(brokenReceiverAt(p, pick.tick), p.where).toBe(true);
      }
      // M6's step-4 fold: a THROWAWAY decision while some rusher's latest published state is ARRIVED. On the
      // leaf each is a throwaway with a hand on him, right after his :contact pick.
      for (const k of throwawaysWithArrived(p)) {
        expect(picks.get(k - 1)?.response, p.where).toBe("THROWAWAY");
        n.withArrived += 1;
      }
    }
    // And each throwaway with a hand on him is one of them: his man stands ARRIVED when he lets it go.
    expect(n.withArrived).toBe(n.THROWAWAY);
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 600 men at the contact site: FIGHT
    // 483 (332 of them sacks), THROWAWAY 54, SIDESTEP 44, NEVER 19; 54 THROWAWAY decisions with a man ARRIVED.
    expect(n.FIGHT).toBeGreaterThan(240);
    expect(n.fightSacks).toBeGreaterThan(160);
    expect(n.THROWAWAY).toBeGreaterThan(25);
    expect(n.SIDESTEP).toBeGreaterThan(24);
    expect(n.NEVER).toBeGreaterThan(9);
  });

  it("throw first under the leaf (contactWiring's step-4 check, carried onto this corpus): every QB_HIT ARRIVAL with no rollRef after a QB_DECISION THROW or CHECKDOWN on its tick has no :contact CHECK before it on that tick", () => {
    let n = 0;
    for (const p of corpus()) {
      p.events.forEach((e, k) => {
        if (e.event.type !== "QB_HIT" || e.event.payload.phase !== "ARRIVAL" || e.event.payload.rollRef !== undefined) return;
        const tick = p.ticks[k]!;
        const onTick = p.events.slice(0, k).filter((_, i) => near(p.ticks[i]!, tick));
        const thrown = onTick.some((x) => x.event.type === "QB_DECISION" && (x.event.payload.choice === "THROW" || x.event.payload.choice === "CHECKDOWN"));
        if (!thrown) return;
        n += 1;
        expect(onTick.filter((x) => manOf(checkOf(x)?.roll?.rngLabel)?.name === "contact").map((x) => x.seq), p.where).toEqual([]);
      });
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 678.
    expect(n).toBeGreaterThan(340);
  });

  it("the arm is its base up to the contact site: each arm is the same tree without the leaf up to the contact site's first act (without a registration that rolls, its first :contact), and a play with no contact act is its base's whole play", () => {
    const n = { whole: 0, prefix: 0, parted: 0 };
    for (const p of corpus()) {
      const b = played(p.arm, p.fixture, p.build, p.seed, p.arm.base);
      const first = actsOf(p)[0];
      if (first === undefined) {
        expect(JSON.stringify(p.events), p.where).toBe(JSON.stringify(b.events));
        expect(JSON.stringify(p.records), p.where).toBe(JSON.stringify(b.records));
        n.whole += 1;
        continue;
      }
      // Without a registration that rolls every man has a choice: the contact site's first act is a pick. This corpus
      // has no ONE_ROLL arm, so the branch holds only while that stays so.
      if (!p.arm.looks) expect(first.kind, p.where).toBe("PICK");
      expect(JSON.stringify(p.events.slice(0, first.index)), p.where).toBe(JSON.stringify(b.events.slice(0, first.index)));
      const upTo = (records: readonly Step7Record[]) => records.filter((x) => x.at.seq < p.events[first.index]!.seq);
      expect(JSON.stringify(upTo(p.records)), p.where).toBe(JSON.stringify(upTo(b.records)));
      n.prefix += 1;
      if (JSON.stringify(p.events) !== JSON.stringify(b.events)) n.parted += 1;
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 17,376 plays with no contact act,
    // 544 with one, 529 of them parted after it.
    expect(n.whole).toBeGreaterThan(9000);
    expect(n.prefix).toBeGreaterThan(290);
    expect(n.parted).toBeGreaterThan(280);
  });

  it("the gate: J6 waits for P13 (refused with P13 withheld, before any event; it plays under the build's own petitions); the leaf is refused without the contact block and under the contact order CONTEST_BEFORE_THROW when the play starts, whatever the petitions", () => {
    const { state, calls } = buildScenario();
    for (const t of [J6L_TUNABLES, withStep7(withOuts(S7LW_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_J0_BUILT })]) {
      const declared = withDeclaredAlignments(state, calls, t);
      // The build's own flags are lifted: the tree plays.
      expect(() => simulatePassPlay(state, declared, "gate", t)).not.toThrow();
      expect(() => simulatePassPlayWith(state, declared, "gate", t, { petitions: { ...GRANTED_S7, P13: false } })).toThrow(
        /the (registration LOOKS|alarm|contact choice) \(pocket\.sight\.[a-zA-Z]+\) is refused until petition P13 is lifted/,
      );
    }
    const declared = withDeclaredAlignments(state, calls, J6L_TUNABLES);
    expect(() => simulatePassPlayWith(state, declared, "gate", J6L_TUNABLES, { petitions: { ...GRANTED_S7, P13: false } })).toThrow(
      "the contact choice (pocket.sight.contactChoice) is refused until petition P13 is lifted: its pick is a pocket_movement CHECK on :contact, a label P13's roll accounting writes",
    );
    // Without the contact block, and under CONTEST_BEFORE_THROW: refused whatever the petitions.
    const noCaught: Record<string, unknown> = { ...OUTS_FILED, caughtAsContact: false };
    delete noCaught["caughtSeen"];
    const noContact = withStep7(withOuts(restampS5(L5_TUNABLES, "fnv1a:7f700006", "pocket-1.s7"), noCaught), { sight: { contactChoice: CONTACT_CHOICE_FILED } });
    const before = withStep7(withStep4(S7LW_TUNABLES, { contact: { ...CONTACT_FILED, order: "CONTEST_BEFORE_THROW" } }), { sight: { contactChoice: CONTACT_CHOICE_FILED } });
    for (const [t, words] of [
      [noContact, "the contact choice (pocket.sight.contactChoice) without the contact block (pocket.contact)"],
      [before, "the contact choice (pocket.sight.contactChoice) with the contact order CONTEST_BEFORE_THROW (pocket.contact.order, information only)"],
    ] as const) {
      const d = withDeclaredAlignments(state, calls, t);
      for (const play of [() => simulatePassPlay(state, d, "gate", t), () => simulatePassPlayWith(state, d, "gate", t, { petitions: GRANTED_S7 })]) {
        expect(play).toThrow(PocketRulesError);
        expect(play).toThrow(words);
      }
    }
  });

  it("the same stream and the same records twice (rule 4)", () => {
    for (const arm of ARMS) {
      for (const [fixture, build] of arm.fixtures.slice(0, 5)) {
        for (const seed of ["twice-a", "twice-b", "contact-7"]) {
          const a = played(arm, fixture, build, seed);
          const b = played(arm, fixture, build, seed);
          expect(JSON.stringify(b.events), a.where).toBe(JSON.stringify(a.events));
          expect(JSON.stringify(b.records), a.where).toBe(JSON.stringify(a.records));
          expect(JSON.stringify(b.calls), a.where).toBe(JSON.stringify(a.calls));
        }
      }
    }
  });
});

// --- 3. a man dodged at the contact site (the Orchestrator's ruling B) ------------------------------------------

/**
 * Ruling B's case, a man dodged at the contact site who catches the same tick's escape, is rare. A scan of
 * seeds 0 to 2,999 on the arms with the sidestep and the choice (on H0's tree and the step-7 test tree,
 * without and with the looks, each fixture, at the fixtures' own passers and at one with agility and
 * awareness 95) reached it on one play, the step-7 test tree with the sidestep and the choice, the base
 * fixture at contact-2132 (zone and overlapping zone play the same play there); a passer with mobility 20,
 * improvisation 20 and agility 90 reached it once more, on the bull rusher at contact-2869; no arm with
 * the looks reached it. A catch by a man dodged on an earlier tick came most on front +2 under every
 * built part on the step-7 test tree (8 of the 15 in that scan, of 18 catches by a man dodged before,
 * MEASURED, part-2.9.md). So these tests play those three, to seed 2,999, beside the corpus and the
 * two-men corpus (from seed 160 where the corpus plays the same arm and fixture).
 */
const DODGE_CATCH: readonly (readonly [arm: string, fixture: string, ratings: Partial<Record<keyof typeof ATTR, number>> | undefined, from: number])[] = [
  ["the choice and the sidestep on the step-7 test tree", "base", undefined, SEEDS],
  ["the choice and the sidestep on the step-7 test tree", "bull rush", { mobility: 20, improvisation: 20, agility: 90 }, 0],
  ["every built part on the step-7 test tree", "front +2", undefined, SEEDS],
];
const DODGE_CATCH_SEEDS = 3000;
let dodgeCatchCache: readonly Played[] | undefined;
function dodgeCatchCorpus(): readonly Played[] {
  dodgeCatchCache ??= DODGE_CATCH.flatMap(([name, fixture, ratings, from]) => {
    const arm = ARMS.find((x) => x.name === name);
    const build = arm?.fixtures.find(([f]) => f === fixture)?.[1];
    if (arm === undefined || build === undefined) throw new Error(`no ${fixture} under ${name}`);
    const rated: Played["build"] = () => {
      const { state, calls } = build();
      return { state: ratings === undefined ? state : withQbRatings(state, ratings), calls };
    };
    const label = ratings === undefined ? fixture : `${fixture}, a passer rated ${JSON.stringify(ratings)}`;
    return Array.from({ length: DODGE_CATCH_SEEDS - from }, (_, i) => played(arm, label, rated, `contact-${from + i}`));
  });
  return dodgeCatchCache;
}

/** Every play of the three corpora on an arm with the sidestep and the choice (J0 and its family, where ruling B's case can come). */
const withSidestep = (): readonly Played[] => [...corpus(), ...twoMenCorpus(), ...dodgeCatchCorpus()].filter((x) => x.arm.sidestep !== "NONE");

/** A contact-site `:dodge` (right after the same man's `:contact` pick on its tick) and a caught escape later on that tick: where each stands. */
interface DodgeThenCaught {
  readonly rusher: string;
  readonly tick: number;
  readonly dodge: number;
  readonly won: boolean;
  readonly scramble: number;
}
function dodgesThenCaught(p: Played): DodgeThenCaught[] {
  return p.events.flatMap((e, dodge) => {
    const c = checkOf(e);
    const man = manOf(c?.roll?.rngLabel);
    if (c?.checkKind !== "arrival_contest" || man?.name !== "dodge") return [];
    const pick = manOf(checkOf(p.events[dodge - 1])?.roll?.rngLabel);
    if (pick?.name !== "contact" || pick.rusher !== man.rusher) return [];
    const tick = p.ticks[dodge]!;
    const scramble = p.events.findIndex((x, j) => j > dodge && near(p.ticks[j]!, tick) && checkOf(x)?.checkKind === "scramble" && checkOf(x)?.band === "CAUGHT_FROM_BEHIND");
    return scramble < 0 ? [] : [{ rusher: man.rusher, tick, dodge, won: c.band === "QB_DODGES", scramble }];
  });
}

/** Whether a QB_HIT SHED (anyone's) stands before `index` in the play: the play's first shed turns `:contest` into `:contest2`. */
const shedBefore = (p: Played, index: number): boolean => p.events.slice(0, index).some((e) => e.event.type === "QB_HIT" && e.event.payload.phase === "SHED");

/** The first of his events of a type after `from` on `tick` (-1 when none). */
function hisNext(p: Played, from: number, tick: number, rusher: string, match: (e: MatchEventEnvelope) => boolean): number {
  return p.events.findIndex((e, j) => j > from && near(p.ticks[j]!, tick) && match(e) && String((e.event.payload as { rusher?: unknown }).rusher) === rusher);
}

describe("ADR-089 step 7, 2.7: a man dodged at the contact site (the Orchestrator's ruling B: he stays live, DELAYED and unregistered, and the tick goes on)", () => {
  it("a man dodged at the contact site can catch that tick's escape: DELAYED naming the :dodge, no QB_HIT for him before the escape, a pick (:movement or :alarm) and its scramble CHECK, then his ARRIVED and his contest on the label not yet drawn for him (:contest before the play's first shed, :contest2 after), from BEHIND, seen as his registration after his :return look, then his sack or a shed that holds the tick; item 22's inputs and R-4 item 45's rules hold on those plays", () => {
    const n = { seen: 0, unseen: 0, sacks: 0, sheds: 0 };
    for (const p of withSidestep()) {
      for (const d of dodgesThenCaught(p).filter((x) => x.won)) {
        const arrived = hisNext(p, d.scramble, d.tick, d.rusher, (e) => e.event.type === "RUSH_THREAT" && e.event.payload.state === "ARRIVED");
        // The catch named another man, or nobody.
        if (arrived < 0) continue;
        const where = `${p.where} t${d.tick}`;
        const dodgeLabel = checkOf(p.events[d.dodge])?.roll?.rngLabel;
        // He stays live, DELAYED by the dodge (its rollRef the :dodge CHECK's label), and no hand is on him before the escape.
        const delayed = hisNext(p, d.dodge, d.tick, d.rusher, (e) => e.event.type === "RUSH_THREAT" && e.event.payload.state === "DELAYED");
        expect(delayed > d.dodge && delayed < d.scramble, where).toBe(true);
        const delayedEvent = p.events[delayed]!.event;
        expect(delayedEvent.type === "RUSH_THREAT" ? delayedEvent.payload.rollRef : undefined, where).toBe(dodgeLabel);
        expect(p.events.slice(d.dodge + 1, d.scramble).filter((e) => e.event.type === "QB_HIT" && String(e.event.payload.rusher) === d.rusher), where).toEqual([]);
        // A pick after the DELAYED, and its escape: an ESCAPE publishes no QB_DECISION (QbDecisionChoice has no
        // ESCAPE), its scramble CHECK is the act, so nothing stands between the pick and the scramble CHECK.
        const pick = p.events.reduce((last, e, j) => (j < d.scramble && checkOf(e)?.checkKind === "pocket_movement" ? j : last), -1);
        expect(pick > delayed, where).toBe(true);
        expect(checkOf(p.events[pick])?.roll?.rngLabel, where).toMatch(/\/movement\/t\d+\.\d(\/[^/:]+)?:(movement|alarm)$/);
        expect(p.events.slice(pick + 1, d.scramble).filter((e) => e.event.type === "CHECK" || e.event.type === "QB_DECISION"), where).toEqual([]);
        // His catch: ARRIVED, then the contest label not yet drawn for him on the tick (a won :dodge is no contest
        // label and no shed): :contest before the play's first shed, :contest2 after.
        const contest = arrived + 1;
        const c = checkOf(p.events[contest]);
        const man = manOf(c?.roll?.rngLabel);
        expect([c?.checkKind, man?.rusher, man?.tick], where).toEqual(["arrival_contest", d.rusher, Number(d.tick.toFixed(1))]);
        expect(man?.name, where).toBe(shedBefore(p, contest) ? "contest2" : "contest");
        const drawnBefore = p.events.slice(0, contest).filter((e, j) => near(p.ticks[j]!, d.tick) && manOf(checkOf(e)?.roll?.rngLabel)?.rusher === d.rusher && manOf(checkOf(e)?.roll?.rngLabel)?.name === man?.name);
        expect(drawnBefore, where).toEqual([]);
        // From BEHIND (a man he dodged), seen as his registration after his :return look (every man is seen where no book reads sight).
        const hit = hitAfter(p, contest);
        expect([hit?.rusher, hit?.from, hit?.rollRef], where).toEqual([d.rusher, "BEHIND", c?.roll?.rngLabel]);
        const registered =
          !p.arm.looks ||
          p.records.some((r) => r.kind === "pocketSense" && r.payload.roll.rngLabel.endsWith(`/t${d.tick.toFixed(1)}/${d.rusher}:return`) && r.payload.band !== "MISSED");
        expect(hit?.seen, where).toBe(registered);
        if (registered) n.seen += 1;
        else n.unseen += 1;
        // Then his sack, or a shed: QB_DECISION HOLD and no further pick on the tick.
        if (hit?.phase === "SHED") {
          n.sheds += 1;
          const next = p.events[contest + 2];
          expect(next?.event.type === "QB_DECISION" ? next.event.payload.choice : next?.event.type, where).toBe("HOLD");
          expect(p.events.filter((e, j) => j > contest && near(p.ticks[j]!, d.tick) && checkOf(e)?.checkKind === "pocket_movement"), where).toEqual([]);
        } else {
          expect(hit?.phase, where).toBe("SACK");
          n.sacks += 1;
        }
        // Item 22's label checks and R-4 item 45 on the play.
        sidestepInputsHold(p);
        rollsAndContactPicksHold(p);
      }
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 2 plays (the base fixture at
    // contact-2132 and the rated passer on the bull rusher at contact-2869), both seen, both his sack; none unseen
    // and no shed (no arm with the looks reached the case, as at part-2.9.md).
    expect(n.seen + n.unseen).toBeGreaterThan(0);
  });

  it("a lost dodge at the contact site, his contest shed and the rebuild, then a caught escape naming him on that tick: his catch draws :contest2 when that label is not yet drawn for him on the tick, else no CHECK and the play ends in his sack (AM-13, ADR:4277); item 22's inputs and R-4 item 45's rules hold on those plays", () => {
    let n = 0;
    for (const p of withSidestep()) {
      for (const d of dodgesThenCaught(p).filter((x) => !x.won)) {
        // His loss is his contest, right after the dodge; here shed.
        const lost = d.dodge + 1;
        if (hitAfter(p, lost)?.phase !== "SHED" || hitAfter(p, lost)?.rusher !== d.rusher) continue;
        const after = p.events.slice(d.scramble + 1).filter((_, j) => near(p.ticks[d.scramble + 1 + j]!, d.tick));
        const named = after.some((e) => (e.event.type === "RUSH_THREAT" || e.event.type === "QB_HIT") && String(e.event.payload.rusher) === d.rusher);
        if (!named) continue;
        const where = `${p.where} t${d.tick}`;
        const lostName = manOf(checkOf(p.events[lost])?.roll?.rngLabel)?.name;
        const contest = after.find((e) => checkOf(e)?.checkKind === "arrival_contest");
        if (lostName === "contest") {
          expect(manOf(checkOf(contest)?.roll?.rngLabel), where).toMatchObject({ rusher: d.rusher, name: "contest2" });
        } else {
          expect(contest, where).toBeUndefined();
          expect(after.filter((e) => e.event.type === "CHECK"), where).toEqual([]);
          expect(after.some((e) => e.event.type === "QB_HIT" && String(e.event.payload.rusher) === d.rusher && e.event.payload.phase === "SACK"), where).toBe(true);
        }
        sidestepInputsHold(p);
        rollsAndContactPicksHold(p);
        n += 1;
      }
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 0, so no floor (the Orchestrator's
    // item 27 asks one only where the fixture reaches it): no play of the three corpora reached this case, nor the
    // scan of seeds 0 to 2,999 on every arm with the sidestep and the choice (part-2.9.md). Its rule stands here for
    // the case when it comes.
    void n;
  });

  it("a won dodge is not a shed for the catch: every caught escape's contest for a man with an earlier QB_DODGES :dodge in the play is on :contest, unless a QB_HIT SHED stands earlier in the play", () => {
    const n = { contest: 0, contest2: 0 };
    for (const p of withSidestep()) {
      for (const escape of caughtEscapesOf(p)) {
        if (escape.contest === undefined) continue;
        const man = manOf(checkOf(p.events[escape.contest])?.roll?.rngLabel);
        const dodgedBefore = p.events
          .slice(0, escape.index)
          .some((e) => checkOf(e)?.band === "QB_DODGES" && manOf(checkOf(e)?.roll?.rngLabel)?.name === "dodge" && manOf(checkOf(e)?.roll?.rngLabel)?.rusher === man?.rusher);
        if (!dodgedBefore) continue;
        const expected = shedBefore(p, escape.contest) ? "contest2" : "contest";
        expect(man?.name, `${p.where} t${escape.tick}`).toBe(expected);
        n[expected] += 1;
      }
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 10, all on :contest: 8 by a man
    // dodged on an earlier tick (front +2 under every built part on the step-7 test tree) and 2 on the dodge's
    // own tick (the case above); none after a shed.
    expect(n.contest).toBeGreaterThan(4);
  });

  it("the rest of the tick: when the contact site's only act was a won dodge, a pick can follow after his DELAYED (readings item 26 as built); after a dodge drawn at a pick (an alarm or must act), no other pick on its tick", () => {
    const n = { wonAlone: 0, pickAfter: 0, atPick: 0 };
    for (const p of withSidestep()) {
      const acts = actsOf(p);
      for (const act of acts) {
        if (act.kind !== "PICK" || acts.filter((a) => near(a.tick, act.tick)).length !== 1) continue;
        const dodge = act.index + 1;
        if (manOf(checkOf(p.events[dodge])?.roll?.rngLabel)?.name !== "dodge" || checkOf(p.events[dodge])?.band !== "QB_DODGES") continue;
        n.wonAlone += 1;
        const delayed = hisNext(p, dodge, act.tick, act.rusher, (e) => e.event.type === "RUSH_THREAT" && e.event.payload.state === "DELAYED");
        expect(delayed, p.where).toBeGreaterThan(dodge);
        const picks = p.events.flatMap((e, j) => (j > dodge && near(p.ticks[j]!, act.tick) && checkOf(e)?.checkKind === "pocket_movement" ? [j] : []));
        for (const j of picks) expect(j, p.where).toBeGreaterThan(delayed);
        if (picks.length > 0) n.pickAfter += 1;
      }
      p.events.forEach((e, i) => {
        if (manOf(checkOf(e)?.roll?.rngLabel)?.name !== "dodge") return;
        const pick = checkOf(p.events[i - 1])?.roll?.rngLabel ?? "";
        if (!/:(movement|alarm)$/.test(pick)) return;
        n.atPick += 1;
        const tick = p.ticks[i]!;
        expect(p.events.filter((x, j) => j > i && near(p.ticks[j]!, tick) && checkOf(x)?.checkKind === "pocket_movement"), p.where).toEqual([]);
      });
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 91 ticks whose contact site's only
    // act was a won dodge, 26 of them with a pick after it; 8,885 dodges at a pick.
    expect(n.pickAfter).toBeGreaterThan(10);
    expect(n.atPick).toBeGreaterThan(3000);
  });
});
