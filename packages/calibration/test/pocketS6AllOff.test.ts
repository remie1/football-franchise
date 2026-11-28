/**
 * ADR-089 step 6, P-18b (step-6 plan §8.1): `pocket-1.s5a` plus a `pocket.outs` block with every part
 * off replays `POCKET_1_S5A_PINS`' streams byte for byte, apart from `PLAY_START.rules`. Step 5's form
 * of the proof is `pocketS5AllOff.test.ts`; this is the same proof one step on, ported from the scratch
 * proof the pre-arm subset ran (`p18b6.ts`, its stage note `subset.md` §4).
 *
 * For each arm `POCKET_1_S5A_PINS` pins (F1 to F14, each stamped `pocket-1.s5a` at the overlay digest
 * its pin records), the arm's own tunables get `pocket.outs = outsBlockOf([])`, the block with every
 * part off, and are restamped `pocket-1.s6` at their new overlay digest: no name before step 6's may
 * carry the outs block (`assertBlocksUnderName`), so `PLAY_START.rules` differs in its name as well as
 * its digest, and the restamp passes `checkStamp`. Both trees play the golden games through calibration
 * (`goldenGames`, which plays through `runOneGame` and its `checkStamp`). Then, for each arm and
 * league:
 *  - the arm's own games fold to the pin (the canonical fold, the byte fold and the events count);
 *  - the all-off games have the arm's own events count, game by game;
 *  - every all-off game equals the arm's own byte for byte with `PLAY_START.payload.rules` stripped
 *    and nothing else, and differs with nothing stripped (the strip is what makes them equal);
 *  - every all-off `PLAY_START` that carries the rules stamp names `pocket-1.s6` at the restamped
 *    digest, and every one of the arm's own names the arm's `pocket-1.s5a` stamp. Only a pass play's
 *    `PLAY_START` carries the stamp (ADR-089 §9, reading O20: the overlay acts on pass plays only
 *    until step 8a); a run play's has no `rules` key, which the scratch proof's first trial tripped
 *    on (`subset.md` §4).
 *
 * The negative control (the scratch proof's `P18B_PART=direction`, on the same 2 golden games a
 * league, `subset.md` §4): with one part on, direction, F5's games differ from its own with the rules
 * stripped, every game of them, and they are equal again once `QB_DECISION.payload.direction` is
 * stripped too: the part draws no die and nothing reads the side on its own (step-6 plan §2.6, H6
 * against F5), so the proof fails for that part's own key and nothing else.
 *
 * In the suite: the first 10 golden games a league, against each pin's `first10` (the file took 193.1 s
 * on its own, MEASURED, `fix-cal.md`). Under `FF_POCKET_ON=1`: all 50 a league, against the 50-game
 * folds and the first-10 folds both. The scratch proof on all 50 held in 1,356.6 s of its row's
 * 1,360.6 s (MEASURED, `subset/logs/P-18b.log`, `subset/logs/summary.txt`).
 */
import type { Tunables } from "@ff/engine";
import { describe, expect, it } from "vitest";
import { armById } from "../src/pocket/arms.js";
import { goldenGames } from "../src/pocket/corpus.js";
import { foldDigests, gameBytesDigest, gameDigest, GOLDEN_LEAGUES, type GoldenLeague, type StripEntry } from "../src/pocket/golden.js";
import { checkStamp, outsBlockOf, overlayDigestOf, POCKET_1_S5A_RULES, POCKET_1_S6_RULES, rulesOnPlayStart, type PocketOuts } from "../src/pocket/rules.js";
import { POCKET_1_S5A_PIN_STRIP, POCKET_1_S5A_PINS, S5A_PIN_ARM_IDS } from "../src/pocket/s5Pins.js";
import { STEP1_CALLER } from "../src/pocket/step1.js";

const ON = process.env["FF_POCKET_ON"] === "1";
const FIRST = ON ? 50 : 10;
const ALL_OFF = outsBlockOf([]);

/** The pins' strip (nothing) plus the rules stamp. */
const RULES_STRIP: readonly StripEntry[] = Object.freeze([...POCKET_1_S5A_PIN_STRIP, Object.freeze({ adr: "ADR-089", path: "PLAY_START.payload.rules" })]);
/** The same plus the one key the negative control's part writes (P11). */
const DIRECTION_STRIP: readonly StripEntry[] = Object.freeze([...RULES_STRIP, Object.freeze({ adr: "ADR-089", path: "QB_DECISION.payload.direction" })]);

/** `t` with the outs block `outs`, restamped `pocket-1.s6` at its new overlay digest. */
function withOuts(t: Tunables, outs: PocketOuts): Tunables {
  const added: Tunables = { ...t, pocket: { ...t.pocket, outs } };
  return { ...added, engineRules: { name: POCKET_1_S6_RULES, overlayDigest: overlayDigestOf(added) } };
}

interface Played {
  readonly canonical: string[];
  readonly bytes: string[];
  readonly stripped: string[];
  readonly directionStripped: string[];
  readonly events: number[];
  /** Every distinct rules stamp a PLAY_START carried, as JSON. */
  readonly stamps: Set<string>;
  /** Pass plays' PLAY_STARTs, those of them with the stamp, and every other PLAY_START with a `rules` key. */
  passStarts: number;
  stampedPassStarts: number;
  otherStarts: number;
  otherStartsWithRules: number;
}

/** The first `first` golden games of `league` under `tunables`; `direction` also digests each game with the direction key stripped (the control). */
function play(tunables: Tunables, league: GoldenLeague, first: number = FIRST, direction = false): Played {
  const p: Played = { canonical: [], bytes: [], stripped: [], directionStripped: [], events: [], stamps: new Set(), passStarts: 0, stampedPassStarts: 0, otherStarts: 0, otherStartsWithRules: 0 };
  goldenGames(
    league,
    (o) => {
      const { events } = o;
      p.canonical.push(gameDigest(events, POCKET_1_S5A_PIN_STRIP));
      p.bytes.push(gameBytesDigest(events, POCKET_1_S5A_PIN_STRIP));
      p.stripped.push(gameBytesDigest(events, RULES_STRIP));
      if (direction) p.directionStripped.push(gameBytesDigest(events, DIRECTION_STRIP));
      p.events.push(events.length);
      for (const { event } of events) {
        if (event.type !== "PLAY_START") continue;
        const payload = event.payload as { readonly kind?: unknown } | null | undefined;
        const hasRules = typeof payload === "object" && payload !== null && "rules" in payload;
        if (payload?.kind === "PASS_PLAY_V1") {
          p.passStarts += 1;
          const stamp = rulesOnPlayStart(payload);
          if (stamp !== undefined) {
            p.stampedPassStarts += 1;
            p.stamps.add(JSON.stringify(stamp));
          }
        } else {
          p.otherStarts += 1;
          if (hasRules) p.otherStartsWithRules += 1;
        }
      }
    },
    { tunables, callerVersion: STEP1_CALLER, first },
  );
  return p;
}

const sum = (xs: readonly number[]): number => xs.reduce((s, x) => s + x, 0);
const foldsOf = (p: Played, n: number) => ({ canonicalFold: foldDigests(p.canonical.slice(0, n)), byteFold: foldDigests(p.bytes.slice(0, n)), events: sum(p.events.slice(0, n)) });
const stampOf = (t: Tunables): string => JSON.stringify({ name: t.engineRules!.name, overlayDigest: t.engineRules!.overlayDigest });

describe("ADR-089 step 6, P-18b: s5a with the all-off outs block replays POCKET_1_S5A_PINS", () => {
  it("the block is every part off, and every arm the pins hold is played", () => {
    expect(ALL_OFF).toEqual({ throwawayRule: false, noLateHorizonSack: false, direction: false, caughtAsContact: false, drill: false, drillBySide: false, failedScrambleSack: false });
    expect(Object.keys(POCKET_1_S5A_PINS.arms)).toEqual([...S5A_PIN_ARM_IDS]);
    expect(S5A_PIN_ARM_IDS).toHaveLength(14);
  });

  for (const id of S5A_PIN_ARM_IDS) {
    it(`${id}: the first ${String(FIRST)} golden games a league, byte for byte apart from PLAY_START.rules`, { timeout: 900_000 }, () => {
      const pinned = POCKET_1_S5A_PINS.arms[id];
      const base = armById(id).tunables;
      const off = withOuts(base, ALL_OFF);
      expect(base.engineRules, `${id}: the arm's own stamp`).toEqual({ name: POCKET_1_S5A_RULES, overlayDigest: pinned.stamp.overlayDigest });
      expect(base.pocket.outs, `${id}: the arm carries no outs block`).toBeUndefined();
      expect(off.engineRules!.name).toBe(POCKET_1_S6_RULES);
      expect(off.engineRules!.overlayDigest, `${id}: the restamped digest`).not.toBe(base.engineRules!.overlayDigest);
      expect(() => checkStamp(off, POCKET_1_S6_RULES, `P-18b ${id}`)).not.toThrow();
      for (const league of GOLDEN_LEAGUES) {
        const where = `${id} ${league}`;
        const pin = pinned.leagues[league];
        const own = play(base, league);
        expect(foldsOf(own, FIRST), `${where}: the arm's own games, the pinned stream`).toEqual(ON ? { canonicalFold: pin.canonicalFold, byteFold: pin.byteFold, events: pin.events } : { canonicalFold: pin.first10.canonicalFold, byteFold: pin.first10.byteFold, events: pin.first10.events });
        if (ON) expect(foldsOf(own, 10), `${where}: the arm's own first 10 games, the pinned stream`).toEqual({ canonicalFold: pin.first10.canonicalFold, byteFold: pin.first10.byteFold, events: pin.first10.events });
        const all = play(off, league);
        expect(all.events, `${where}: events, game by game`).toEqual(own.events);
        expect(all.stripped, `${where}: every game, the rules stamp stripped`).toEqual(own.stripped);
        const sameUnstripped = all.bytes.filter((b, i) => b === own.bytes[i]).length;
        expect(sameUnstripped, `${where}: games equal to the arm's own with nothing stripped (the rules stamp should differ)`).toBe(0);
        // The stamps: only a pass play's PLAY_START carries one (O20), and on every pass play.
        expect([...all.stamps], `${where}: the all-off games' stamps`).toEqual([stampOf(off)]);
        expect([...own.stamps], `${where}: the arm's own stamps`).toEqual([stampOf(base)]);
        for (const [who, p] of [["all-off", all], ["own", own]] as const) {
          expect(p.passStarts, `${where} ${who}: pass plays`).toBeGreaterThan(0);
          expect(p.stampedPassStarts, `${where} ${who}: every pass play's PLAY_START carries the stamp`).toBe(p.passStarts);
          expect(p.otherStarts, `${where} ${who}: other plays`).toBeGreaterThan(0);
          expect(p.otherStartsWithRules, `${where} ${who}: no other PLAY_START has a rules key`).toBe(0);
        }
      }
    });
  }

  it("the negative control: with direction on, F5's games differ with the rules stripped, by that part's key alone", { timeout: 600_000 }, () => {
    const base = armById("F5").tunables;
    const one = withOuts(base, outsBlockOf(["direction"]));
    expect(one.pocket.outs?.direction).toBe(true);
    expect(() => checkStamp(one, POCKET_1_S6_RULES, "P-18b control")).not.toThrow();
    for (const league of GOLDEN_LEAGUES) {
      const own = play(base, league, 2, true);
      const got = play(one, league, 2, true);
      expect(got.stripped.filter((s, i) => s === own.stripped[i]).length, `${league}: games equal to F5's with the rules stripped (none should be)`).toBe(0);
      expect(got.directionStripped, `${league}: every game equal to F5's once the direction key is stripped too`).toEqual(own.directionStripped);
      expect(got.events, `${league}: events, game by game`).toEqual(own.events);
    }
  });
});
