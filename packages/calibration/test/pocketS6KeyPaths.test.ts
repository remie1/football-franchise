/**
 * ADR-089 step 6, P-17's s6 half (step-6 plan §8.1, the P-16 and P-17 row: "s6 adds only `direction`,
 * `outsideTackleBox`, `PLAY_START.scoring` and the new CHECKs; no `undefined` value; no `:deadline` or
 * `:drill` outside s6"), as a test. The OFF table's stream rows hold the other half (legacy and
 * `pocket-1.s1` to `pocket-1.s5a` unchanged against the base, `streams6.ts`); none of its rows held this
 * one (`subset.md` §8).
 *
 * It plays the same golden games under `pocket-1.s5a` (`rulesTunables`) and under the `pocket-1.s6`
 * bundle, built as the step-6 tests build it: `step6Bundle()` with `POCKET_1_S6_OUTS`, every part on at
 * the recommended answers, which are the answers AM-13 filed. It was written while `rulesTunables`
 * refused the name; since step 6's bundle-record commit `rulesTunables` builds that same tree. That
 * bundle is `pocket-1.s5a`'s with the outs block, so the two differ by the block alone. On each it
 * collects every payload key path by event type, and for a CHECK by its `checkKind` (an array's items
 * read as `[]`), and holds:
 *  - the s6 set minus the s5a set is exactly the additions the granted petitions make (`GRANTED`, each
 *    with its petition, derived from `petitions.md`, plan §1.3 and §2 and `contracts/src/events.ts`):
 *    `QB_DECISION.direction` (P11), `THROWAWAY.outsideTackleBox` (P10), `PLAY_START.payload.scoring` and
 *    its key (plan §1.3, the engine's own `PassPlayStartPayload`, no petition: contracts types the payload
 *    `unknown`, `petitions.md` §6 item 1) and the new CHECK kind, `scramble_drill`, with its payload keys
 *    (P12). P9 adds a value (`cause` OUT_OF_POCKET), P18 a doc note and P20 a reading of
 *    `QB_HIT.contactSeconds`, so none of them adds a key: a caught escape's `QB_HIT` keeps `QB_HIT`'s
 *    paths, and the caught escapes are on these games (approach BLOCKED, which is written only there);
 *  - the s5a set minus the s6 set is empty: the outs remove no key;
 *  - no value anywhere in an envelope is `undefined`, on either bundle;
 *  - no roll id ending `:deadline` or holding `:drill:` appears under s5a, and both appear under s6;
 *  - the keys outside the payload (the envelope's and the event's own) are the same on both;
 *  - the top-level key lists, in order, that s6 adds are the granted keys in their written places
 *    (`scoring` between `rules` and `snap`, plan §1.3; `outsideTackleBox` and `direction` last, after
 *    `rollRef` and `tier` where those are written; P12's order), and the lists s6 drops are the ones
 *    every s6 pass play and throwaway outgrows (plan §1.3, §2.1).
 * A key no petition grants, or an undefined value, may be a fault in the engine: the test names the
 * event type, the key path and the first play that carries it, so it can be read on the stream.
 *
 * The checks are one function (`problemsOf`), so the last cases hold that it fails on mutants of a
 * played game: an extra key, an undefined value, a lost key, a granted key not written, and a step-6
 * roll id under s5a. Two engine mutants, an extra `THROWAWAY` key under the outs and an undefined
 * `scramble_drill` margin, failed the main case on a scratch copy of the tree (`fix-cal.md`).
 *
 * The games (CHOSEN): the first 10 golden games a league, the pins' first-10 corpus. The difference was
 * the same 21 key paths, with nothing lost and no undefined value, on 3, 10 and 50 games a league
 * (MEASURED, scratch runs of the same folds, `fix-cal.md`), and 10 a league plays the 40 games in
 * about 11 s (MEASURED, `fix-cal.md`), so the test stays well under a minute when the suite runs files
 * side by side. Under `FF_POCKET_ON=1` it plays all 50 a league (about 46 s, MEASURED, `fix-cal.md`).
 */
import type { MatchEventEnvelope } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { beforeAll, describe, expect, it } from "vitest";
import { goldenGames } from "../src/pocket/corpus.js";
import { GOLDEN_LEAGUES } from "../src/pocket/golden.js";
import { overlayDigestOf, POCKET_1_S5A_RULES, POCKET_1_S6_OUTS, POCKET_1_S6_RULES, rulesTunables, step6Bundle } from "../src/pocket/rules.js";
import { STEP1_CALLER } from "../src/pocket/step1.js";

const ON = process.env["FF_POCKET_ON"] === "1";
const FIRST = ON ? 50 : 10;

// --- what the granted petitions add ----------------------------------------------------------------

interface Granted {
  /** The event type, or `CHECK:<checkKind>`. */
  readonly at: string;
  /** The key path inside the payload. */
  readonly path: string;
  /** The petition (or plan line) that grants it, and where. */
  readonly by: string;
  /** Set when the key is written only in a case these games may not hold: why. */
  readonly optional?: string;
}

const P10 = "P10: THROWAWAY.outsideTackleBox, on every throwaway under the outs (petitions.md §2; events.ts THROWAWAY; plan §2.1)";
const P11 = "P11: QB_DECISION.direction, on an escape's SCRAMBLE or HOLD (petitions.md §3; events.ts QB_DECISION; plan §2.6)";
const SCORING = "no petition: PLAY_START.payload.scoring, the engine's own PassPlayStartPayload (plan §1.3, §2.12; petitions.md §6 item 1; contracts types PLAY_START's payload unknown)";
const P12 = "P12: the scramble_drill CHECK, one per covered receiver at an escape he wins (petitions.md §4; events.ts CheckKind and the CHECK payload; plan §2.9)";

/** The `scramble_drill` CHECK's payload: the CHECK payload's keys P12's doc names (no `opposedRoll`), and its `RollDetail`. */
const DRILL_PATHS = [
  ".checkKind",
  ".actors",
  ".roll",
  ".roll.die",
  ".roll.raw",
  ".roll.modifiers",
  ".roll.modifiers[].source",
  ".roll.modifiers[].attr",
  ".roll.modifiers[].value",
  ".roll.total",
  ".roll.rngLabel",
  ".tier",
  ".margin",
  ".testsAttrs",
  ".target",
  ".band",
  ".rollRef",
] as const;

const GRANTED: readonly Granted[] = Object.freeze([
  { at: "QB_DECISION", path: ".direction", by: P11 },
  { at: "THROWAWAY", path: ".outsideTackleBox", by: P10 },
  { at: "PLAY_START", path: ".scoring", by: SCORING },
  { at: "PLAY_START", path: ".scoring.failedScramble", by: SCORING },
  ...DRILL_PATHS.map((path) => ({ at: "CHECK:scramble_drill", path, by: P12 })),
  {
    at: "CHECK:scramble_drill",
    path: ".roll.modifiers[].trait",
    by: `${P12}: the receiver's traits (RollModifier.trait)`,
    optional: "written only for a receiver with a rolled trait; no group of either bundle carries a modifier's trait key on these games",
  },
]);

const key = (at: string, path: string): string => `${at} ${path}`;
const GRANTED_KEYS: ReadonlySet<string> = new Set(GRANTED.map((g) => key(g.at, g.path)));

// --- the fold ----------------------------------------------------------------------------------------

interface Vocabulary {
  /** Group (event type, or `CHECK:<checkKind>`) to its payload key paths. */
  readonly paths: Map<string, Set<string>>;
  /** Event type to the key paths outside its payload (`@envelope...`, `@event...`). */
  readonly outside: Map<string, Set<string>>;
  /** Group to its top-level payload key lists, in order. */
  readonly lists: Map<string, Set<string>>;
  /** `<group> <path>` to the first play that carried it. */
  readonly firstAt: Map<string, string>;
  readonly undefinedAt: string[];
  readonly deadlineIds: string[];
  readonly drillIds: string[];
  games: number;
  events: number;
  blockedHits: number;
  outOfPocket: number;
}

function emptyVocabulary(): Vocabulary {
  return { paths: new Map(), outside: new Map(), lists: new Map(), firstAt: new Map(), undefinedAt: [], deadlineIds: [], drillIds: [], games: 0, events: 0, blockedHits: 0, outOfPocket: 0 };
}

function setOf(m: Map<string, Set<string>>, k: string): Set<string> {
  let s = m.get(k);
  if (s === undefined) m.set(k, (s = new Set()));
  return s;
}

/** Every key path under `v` to `onKey` (an array's items as `[]`), every undefined value to `onUndefined`, every string to `onString`. */
function walk(v: unknown, prefix: string, onKey: (path: string) => void, onUndefined: (path: string) => void, onString: (path: string, s: string) => void): void {
  if (v === undefined) {
    onUndefined(prefix);
    return;
  }
  if (typeof v === "string") {
    onString(prefix, v);
    return;
  }
  if (v === null || typeof v !== "object") return;
  if (Array.isArray(v)) {
    for (const x of v) walk(x, `${prefix}[]`, onKey, onUndefined, onString);
    return;
  }
  for (const k of Object.keys(v)) {
    onKey(`${prefix}.${k}`);
    walk((v as Record<string, unknown>)[k], `${prefix}.${k}`, onKey, onUndefined, onString);
  }
}

const NO_STRING = (): void => {};

const DEADLINE_ID = /:deadline$/;
const DRILL_ID = /:drill:/;

function foldGame(v: Vocabulary, events: readonly MatchEventEnvelope[], game: string): void {
  v.games += 1;
  for (const envelope of events) {
    v.events += 1;
    const { event: e, ...rest } = envelope;
    const event = e as unknown as { readonly type: string; readonly playId?: unknown; readonly payload?: unknown } & Record<string, unknown>;
    const where = `${game} seq ${String(envelope.seq)} ${event.type} ${String(event.playId ?? "(no play)")}`;
    const payload = event.payload;
    const p = typeof payload === "object" && payload !== null ? (payload as Record<string, unknown>) : undefined;
    const group = event.type === "CHECK" ? `CHECK:${String(p?.["checkKind"])}` : event.type;
    const paths = setOf(v.paths, group);
    const onPath = (path: string): void => {
      if (paths.has(path)) return;
      paths.add(path);
      v.firstAt.set(key(group, path), where);
    };
    if ("payload" in event) {
      walk(
        payload,
        "",
        onPath,
        (path) => v.undefinedAt.push(`${where} payload${path}`),
        (_path, s) => {
          if (DEADLINE_ID.test(s)) v.deadlineIds.push(`${where} ${s}`);
          if (DRILL_ID.test(s)) v.drillIds.push(`${where} ${s}`);
        },
      );
    }
    if (p !== undefined) setOf(v.lists, group).add(Object.keys(p).join(","));
    const { payload: _payload, ...own } = event;
    void _payload;
    const outside = setOf(v.outside, event.type);
    const onOutside = (path: string): void => void outside.add(path);
    walk(rest, "@envelope", onOutside, (path) => v.undefinedAt.push(`${where} ${path}`), NO_STRING);
    walk(own, "@event", onOutside, (path) => v.undefinedAt.push(`${where} ${path}`), NO_STRING);
    if (event.type === "QB_HIT" && p?.["approach"] === "BLOCKED") v.blockedHits += 1;
    if (event.type === "THROWAWAY" && p?.["cause"] === "OUT_OF_POCKET") v.outOfPocket += 1;
  }
}

const flatOf = (m: Map<string, Set<string>>): Set<string> => new Set([...m].flatMap(([g, s]) => [...s].map((x) => key(g, x))));
const minus = (a: ReadonlySet<string>, b: ReadonlySet<string>): string[] => [...a].filter((x) => !b.has(x)).sort();

/** The key paths s6 adds to s5a's. */
const addedPaths = (s6: Vocabulary, s5a: Vocabulary): string[] => minus(flatOf(s6.paths), flatOf(s5a.paths));

/** Every way the s6 stream's keys fail P-17's s6 half against s5a's, each with where it was first seen. */
function problemsOf(s6: Vocabulary, s5a: Vocabulary): string[] {
  const problems: string[] = [];
  const added = addedPaths(s6, s5a);
  for (const k of added) if (!GRANTED_KEYS.has(k)) problems.push(`a key no petition grants: ${k}, first at ${s6.firstAt.get(k) ?? "?"}`);
  for (const g of GRANTED) if (g.optional === undefined && !added.includes(key(g.at, g.path))) problems.push(`a granted key not written: ${key(g.at, g.path)} (${g.by})`);
  for (const k of minus(flatOf(s5a.paths), flatOf(s6.paths))) problems.push(`a key s5a writes and s6 does not: ${k}, first at ${s5a.firstAt.get(k) ?? "?"} under s5a`);
  for (const [name, v] of [["s5a", s5a], ["s6", s6]] as const) {
    if (v.undefinedAt.length > 0) problems.push(`${String(v.undefinedAt.length)} undefined values under ${name}, first ${v.undefinedAt.slice(0, 3).join(" | ")}`);
  }
  if (s5a.deadlineIds.length > 0) problems.push(`${String(s5a.deadlineIds.length)} :deadline roll ids under s5a, first ${s5a.deadlineIds[0] ?? ""}`);
  if (s5a.drillIds.length > 0) problems.push(`${String(s5a.drillIds.length)} :drill roll ids under s5a, first ${s5a.drillIds[0] ?? ""}`);
  for (const k of minus(flatOf(s6.outside), flatOf(s5a.outside))) problems.push(`a key outside the payload only under s6: ${k}`);
  for (const k of minus(flatOf(s5a.outside), flatOf(s6.outside))) problems.push(`a key outside the payload only under s5a: ${k}`);
  return problems;
}

// --- the games -----------------------------------------------------------------------------------------

const BUNDLES: Readonly<Record<"s5a" | "s6", () => Tunables>> = { s5a: () => rulesTunables(POCKET_1_S5A_RULES), s6: () => step6Bundle() };

const played = { s5a: emptyVocabulary(), s6: emptyVocabulary() };
/** Each bundle's first game a league, kept for the mutant cases. */
const firstGames: Record<"s5a" | "s6", MatchEventEnvelope[][]> = { s5a: [], s6: [] };
let seconds = 0;

describe(`ADR-089 step 6, P-17's s6 half: pocket-1.s6's payload key paths are pocket-1.s5a's plus exactly the granted additions (the first ${String(FIRST)} golden games a league)`, () => {
  beforeAll(() => {
    const t0 = Date.now();
    for (const name of ["s5a", "s6"] as const) {
      const tunables = BUNDLES[name]();
      for (const league of GOLDEN_LEAGUES) {
        let game = 0;
        goldenGames(
          league,
          (o) => {
            if (game === 0) firstGames[name].push([...o.events]);
            foldGame(played[name], o.events, `${league} game ${String(++game)}`);
          },
          { tunables, callerVersion: STEP1_CALLER, first: FIRST },
        );
      }
    }
    seconds = (Date.now() - t0) / 1000;
  }, 600_000);

  it("the two bundles differ by the outs block alone", () => {
    const s5a = BUNDLES.s5a();
    const s6 = BUNDLES.s6();
    expect(s5a.engineRules?.name).toBe(POCKET_1_S5A_RULES);
    expect(s6.engineRules?.name).toBe(POCKET_1_S6_RULES);
    expect(s5a.pocket.outs).toBeUndefined();
    expect(s6.pocket.outs).toEqual(POCKET_1_S6_OUTS);
    const { outs: _outs, ...pocket } = s6.pocket;
    void _outs;
    expect(overlayDigestOf({ ...s6, pocket } as Tunables), "s6's dials without the outs block are s5a's").toBe(overlayDigestOf(s5a));
  });

  it("s6 adds exactly the granted key paths and loses none; no undefined value; no step-6 roll id under s5a", () => {
    const { s5a, s6 } = played;
    const added = addedPaths(s6, s5a);
    process.stdout.write(
      `pocketS6KeyPaths: ${String(s5a.games)} games a bundle (${String(FIRST)} a league), ${String(s5a.events)} events under s5a and ${String(s6.events)} under s6, ${seconds.toFixed(1)} s; ` +
        `${String(flatOf(s5a.paths).size)} key paths in ${String(s5a.paths.size)} groups under s5a, ${String(flatOf(s6.paths).size)} in ${String(s6.paths.size)} under s6; ` +
        `added ${String(added.length)}: ${added.join(" | ")}; optional granted keys written: ${String(GRANTED.filter((g) => g.optional !== undefined && added.includes(key(g.at, g.path))).length)}; ` +
        `under s6 ${String(s6.deadlineIds.length)} :deadline and ${String(s6.drillIds.length)} :drill roll ids, ${String(s6.outOfPocket)} OUT_OF_POCKET throwaways, ${String(s6.blockedHits)} QB_HITs with approach BLOCKED\n`,
    );
    expect(problemsOf(s6, s5a)).toEqual([]);
    // Exactly the granted additions: every required one, and an optional one only where it is written.
    const required = GRANTED.filter((g) => g.optional === undefined).map((g) => key(g.at, g.path));
    const optionalWritten = GRANTED.filter((g) => g.optional !== undefined).map((g) => key(g.at, g.path)).filter((k) => added.includes(k));
    expect(added).toEqual([...required, ...optionalWritten].sort());
    expect(minus(new Set(s6.paths.keys()), new Set(s5a.paths.keys())), "the one new group").toEqual(["CHECK:scramble_drill"]);
    expect(minus(new Set(s5a.paths.keys()), new Set(s6.paths.keys()))).toEqual([]);
    // P9, P18 and P20 add no key: the OUT_OF_POCKET cause and the deadline pick's and the drill's roll ids are on the s6 stream only,
    // and a caught escape's QB_HIT (approach BLOCKED is written only there) keeps QB_HIT's key paths.
    expect(added.filter((k) => k.startsWith("QB_HIT "))).toEqual([]);
    expect(s6.blockedHits).toBeGreaterThan(0);
    expect(s5a.blockedHits).toBe(0);
    expect(s6.outOfPocket).toBeGreaterThan(0);
    expect(s5a.outOfPocket).toBe(0);
    expect(s6.deadlineIds.length).toBeGreaterThan(0);
    expect(s6.drillIds.length).toBeGreaterThan(0);
  });

  it("the top-level key lists s6 adds are the granted keys in their written places; the lists it drops are the ones every s6 pass play and throwaway outgrows", () => {
    const { s5a, s6 } = played;
    const lists = (v: Vocabulary): Set<string> => new Set([...v.lists].flatMap(([g, s]) => [...s].map((l) => `${g}: ${l}`)));
    expect(minus(lists(s6), lists(s5a))).toEqual([
      "CHECK:scramble_drill: checkKind,actors,roll,tier,margin,testsAttrs,target,band,rollRef",
      "PLAY_START: kind,offense,defense,situation,rules,scoring,snap",
      "QB_DECISION: choice,direction",
      "THROWAWAY: cause,outsideTackleBox",
      "THROWAWAY: cause,rollRef,outsideTackleBox",
    ]);
    // Under the outs every pass play carries the marker (plan §1.3) and every throwaway the flag (plan §2.1).
    expect(minus(lists(s5a), lists(s6))).toEqual(["PLAY_START: kind,offense,defense,situation,rules,snap", "THROWAWAY: cause", "THROWAWAY: cause,rollRef"]);
  });

  describe("the checks fail on mutants of a played game", () => {
    /**
     * The two bundles' first games a league, folded afresh, with `mutate` applied to a copy of `on`'s
     * events: of its first game only (the flat league's), or of every game when `every` is set.
     */
    const verdict = (mutate: (events: MatchEventEnvelope[]) => MatchEventEnvelope[], { on = "s6", every = false }: { readonly on?: "s6" | "s5a"; readonly every?: boolean } = {}): string[] => {
      const v = { s5a: emptyVocabulary(), s6: emptyVocabulary() };
      for (const name of ["s5a", "s6"] as const) {
        for (const [i, events] of firstGames[name].entries()) {
          const mutated = name === on && (every || i === 0);
          foldGame(v[name], mutated ? mutate(events.map((e) => structuredClone(e))) : events, `mutant game ${String(i + 1)}`);
        }
      }
      return problemsOf(v.s6, v.s5a);
    };
    const editFirst = (type: string, edit: (payload: Record<string, unknown>) => Record<string, unknown>, when: (payload: Record<string, unknown>) => boolean = () => true) => (events: MatchEventEnvelope[]): MatchEventEnvelope[] => {
      const i = events.findIndex((e) => e.event.type === type && when(e.event.payload as Record<string, unknown>));
      if (i < 0) throw new Error(`no ${type} to mutate`);
      const e = events[i]!;
      events[i] = { ...e, event: { ...e.event, payload: edit(e.event.payload as Record<string, unknown>) } as MatchEventEnvelope["event"] };
      return events;
    };
    const editAll = (type: string, edit: (payload: Record<string, unknown>) => Record<string, unknown>) => (events: MatchEventEnvelope[]): MatchEventEnvelope[] =>
      events.map((e) => (e.event.type === type ? ({ ...e, event: { ...e.event, payload: edit(e.event.payload as Record<string, unknown>) } } as MatchEventEnvelope) : e));
    const drop = (k: string) => (payload: Record<string, unknown>): Record<string, unknown> => {
      const { [k]: _dropped, ...kept } = payload;
      void _dropped;
      return kept;
    };

    it("the unmutated first games pass", () => {
      expect(firstGames.s6).toHaveLength(GOLDEN_LEAGUES.length);
      expect(verdict((events) => events)).toEqual([]);
    });

    it("an extra key on an s6 event", () => {
      const problems = verdict(editFirst("THROWAWAY", (payload) => ({ ...payload, grounded: false })));
      expect(problems).toHaveLength(1);
      expect(problems[0]).toMatch(/^a key no petition grants: THROWAWAY \.grounded, first at mutant game 1 seq \d+ THROWAWAY /);
    });

    it("an undefined value on an s6 event", () => {
      const problems = verdict(editFirst("QB_DECISION", (payload) => ({ ...payload, direction: undefined }), (payload) => "direction" in payload));
      expect(problems).toHaveLength(1);
      expect(problems[0]).toMatch(/^1 undefined values under s6, first mutant game 1 seq \d+ QB_DECISION .* payload\.direction$/);
    });

    it("a key s5a writes, lost under s6", () => {
      const problems = verdict(editAll("QB_PURSUIT", drop("rollRef")), { every: true });
      expect(problems).toEqual([expect.stringMatching(/^a key s5a writes and s6 does not: QB_PURSUIT \.rollRef, first at mutant game 1 seq \d+ QB_PURSUIT .* under s5a$/)]);
    });

    it("a granted key not written under s6", () => {
      const problems = verdict(editAll("THROWAWAY", drop("outsideTackleBox")), { every: true });
      expect(problems).toEqual([`a granted key not written: THROWAWAY .outsideTackleBox (${P10})`]);
    });

    it("a step-6 roll id under s5a", () => {
      const problems = verdict(
        editFirst("CHECK", (payload) => ({ ...payload, roll: { ...(payload["roll"] as Record<string, unknown>), rngLabel: `${String((payload["roll"] as Record<string, unknown>)["rngLabel"])}:deadline` } }), (payload) => payload["checkKind"] === "pocket_movement"),
        { on: "s5a" },
      );
      expect(problems).toEqual([expect.stringMatching(/^1 :deadline roll ids under s5a, first mutant game 1 seq \d+ CHECK .*:deadline$/)]);
    });
  });
});
