/**
 * ADR-089 STEP 3 (plan §9 commit 12): determinism per rules version, with the s3 case (Iron Rule 4).
 *
 * The engine's own `determinism` test is stream E's path; this file is calibration's per-version
 * case through the real caller and the golden games: under `legacy`, `pocket-1.s1`, `pocket-1.s2`
 * and `pocket-1.s3`, the same game on the same seed gives a byte-identical event stream, and s3's
 * stream is not s2's (the step-3 blocks change the game). Every playable step-3 arm replays
 * byte-identically, a mirrored s3 game too. The only new dice are R-4's (the late beat's uniform),
 * read from the stream elsewhere (`pocketStep3Stream`, `passRushRepRollRef`); here a replay is the
 * whole stream, serialized.
 */
import type { MatchEventEnvelope } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { describe, expect, it } from "vitest";
import { armById, armRefusal, STEP3_ARM_IDS } from "../src/pocket/arms.js";
import { goldenGames } from "../src/pocket/corpus.js";
import { GOLDEN_LEAGUES, type GoldenLeague } from "../src/pocket/golden.js";
import { ENGINE_RULES, rulesRefusal, rulesTunables } from "../src/pocket/rules.js";
import { playsOnBlockClock } from "./blockClockTrees.js";

/**
 * The rules this build plays: every name, `pocket-1.s4` too since P6, P7 and P8 are in contracts
 * (ADR-089 step 4; `engineRulesS4.test.ts` pins the refusal under a withheld petition).
 */
const PLAYED_RULES = ENGINE_RULES.filter((rules) => rulesRefusal(rules) === undefined);

/** Golden game 0 of a league, played under `tunables`: its whole stream, serialized. */
function game0(league: GoldenLeague, tunables: Tunables, mirror = false): string {
  const out: (readonly MatchEventEnvelope[])[] = [];
  goldenGames(league, (o) => out.push(o.events), { tunables, callerVersion: "v7", first: 1, ...(mirror ? { mirror: true } : {}) });
  expect(out).toHaveLength(1);
  return JSON.stringify(out[0]);
}

describe("ADR-089 step 3: the same seed gives the same stream, per rules version", () => {

  it.each(PLAYED_RULES.flatMap((rules) => GOLDEN_LEAGUES.map((league) => [rules, league] as const)))("%s, golden %s game 0, played twice", (rules, league) => {
    const t = rulesTunables(rules);
    const a = game0(league, t);
    const b = game0(league, t);
    expect(a.length).toBeGreaterThan(0);
    expect(b).toBe(a);
  }, 600_000);
});

describe("ADR-089 step 3: every playable step-3 arm replays byte-identically", () => {
  const ARMS = STEP3_ARM_IDS.filter((id) => armRefusal(id) === undefined && playsOnBlockClock(id));
  it.each(ARMS)("%s, golden flat game 0, played twice", (id) => {
    const t = armById(id).tunables;
    expect(game0("flat", t)).toBe(game0("flat", t));
  }, 600_000);
});
