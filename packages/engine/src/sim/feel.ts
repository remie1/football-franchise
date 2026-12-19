/**
 * ADR-089 step 7, the second half (step-7 plan §2.12 and §2.13): HIS GUESS AND HIS FEEL FOR THE TACKLE
 * BOX, under `pocket.feel` only.
 *
 * Every function of his guess is reached only when the play's rules carry the feel block with his guess
 * from pocketFeel (`pocket.feel.guess` POCKET_FEEL), which plays only under the registration LOOKS
 * (`sim/sight.ts`'s `assertStep7Built` refuses it, by name, under ONE_ROLL, under FIRST_LOOK and with
 * no registration), and his feel for the box only at the hemmed-in pick (`pocket.feel.hemmed`, plan
 * §2.14: `boxFeelAt` once a pick, the other six inside it under `boxFeel` FEEL; 2.13, below), so `legacy`,
 * every bundle of steps 1 to 6, kind T, shape L before `STEP7_ON_L_BUILT`, P-18c's all-off tree and every
 * first-half arm (J0 among them, the feel at the truth) call nothing in this file. On shape L (once the
 * constant is true) his guess reads the same: E is a percent of the TRUE time left of a live threat
 * (`etaTick - tick`), so no clock shape enters, and a bull rusher there is looked for like any other rusher (owner
 * ruling of 2026-12-18), so every man's one miss is drawn at the look or roll that registers him.
 *
 * THE DRAW (AM-21 `guess`; P22, in contracts since 995805a). At the look that registers a man (a bull
 * rusher, registered with no look, at his push window's first report), one d100 on the play's sight
 * fork, labeled `sight/t<tick>/<rusherId>:feel`, face f, fixes his miss for that man for the play as a
 * whole number E, in percent:
 *
 *   E = round(100 x s x z),
 *
 * z the standard normal quantile of (f - 0.5) / 100 (`FEEL_Z`, the 100 values frozen as literals), s
 * his miss size by pocketFeel (`missSizeAt`: 0.33 at 30, 0.25 at 50, 0.10 at 70, straight lines
 * between, held beyond; CHOSEN, AM-21 `missSizes`, the sizes read as the spread of his miss), and the
 * rounding sends halves away from zero. E is computed once, by that one written expression, in
 * `missAt`; calibration restates it as its own, tied to this one by the digest of E over every
 * pocketFeel 0 to 99 and every face 1 to 100, which each package pins in its own test (plan §3.2;
 * `test/feelDigest.test.ts`). The literals are antisymmetric (z of face 101 - f is minus z of face f),
 * so E's mean over the 100 faces is 0 at every rating, and his guess is right on average. The draw is
 * one `pocket_feel` CHECK (`drawFeel`): actors [quarterback, rusher], testsAttrs [pocketFeel], no
 * target, margin E, band LONG when his guess of the time left is longer than the truth (E above 0: he
 * thinks he has more time than he has), SHORT when it is shorter (below 0), EXACT at 0; its tier is
 * `tierFor(margin)` and carries no meaning, the band decides; its rollRef names the registering look's
 * `pocket_sense` CHECK (none for a bull rusher). One a registered rusher a play: a man registered
 * again after he came round behind keeps his first miss (`SightBook`). With the guess at the truth
 * none is drawn.
 *
 * THE READERS (AM-21; design map G29, option c). From the draw on, his guess of that man's time left
 * is the true time left x (1 + E/100), read in whole tenths, on the tick grid, by an integer test,
 * never a float: with t10 the true time left in tenths, his guess in tenths is
 * g10 = floor((t10 x (100 + E) + 50) / 100), the nearest tenth, half up (`guessTenths`), and c10 =
 * 10 x `arrival.collapsingWithinSeconds`, asserted whole (5 under `pocket-1`), is must act's half
 * second in tenths. Under TO_THE_TENTH (AM-21's filed reading, CHOSEN) every reader compares g10: must
 * act when g10 <= c10, the SIDESTEP window when g10 <= 10, and the order (NEAREST, D36's order of the
 * alarms that share a tick, SET_OFF's men inside the half second) by g10, the smallest first, an equal
 * g10 going to EDGE (`arrival.simultaneousArrivalPriority`), then the rusher's id. Under AT_MOST_HALF
 * every reader compares the product t10 x (100 + E) itself (`guessProduct`): must act at most 100 x c10,
 * the window at most 1000, the order by it. A float build decides some exact ties the other way, (25,
 * -78) for must act and (50, -79), (30, -65), (15, -30), (14, -25) and (7, 50) for the window (plan
 * §2.12), which the integer test does not. What reads his guess: must act's registered part at both
 * call sites (`sim/passPlay.ts`'s tick and `sim/contactTick.ts`'s rebuild after a shed) and the threat
 * that sets it (`sim/sight.ts`'s `mustActSetter`), so D36's fold and must act's table; the SIDESTEP
 * window (`sidestepOpen`); D36's order (`d36Order`); and D15's SET_OFF and NEAREST (`sim/outs.ts`'s
 * `breakSide`, at an escape and at a slide). Looks, arrivals, the contact, the status, the urgency, the
 * catcher's order and his accuracy read the truth: "The hit and the sack still come when the rusher
 * really gets there" (the hand-out page for the pocketFeel rating).
 *
 * A BAIL (AM-21 `bail`: a must-act pick set off by his guess while the true time left was more than
 * half a second) has no field, tag or band of the engine's own: calibration counts it from the stream,
 * where the `:feel` CHECK carries E (its margin), `RUSH_THREAT`'s etaTick and the tick give the true time
 * left, and the `pocket_movement` CHECK on `:movement` with its `QB_DECISION` is the must-act pick.
 *
 * 2.13, HIS FEEL FOR THE TACKLE BOX (AM-21 `boxFeel`; P22's `box_feel`, in contracts since 995805a). It is
 * read at one place only, the hemmed-in pick (plan §2.14, arm JF2: his climb used or not offered, his one
 * escape spent, nobody open on a clean expiry; `sim/passPlay.ts` with `sim/hemmed.ts`), where `boxFeelAt`
 * is called once a play, before the pick, and `pocketRulesOf` refuses his feel for the box without the
 * hemmed-in pick (`pocket.feel.hemmed`). His true spot
 * there is inside the box (CHOSEN, AM-21: as step 6 records every in-pocket throwaway, `outsideTackleBox`
 * false), so feeling outside is always a wrong feel. With his feel for the box (`pocket.feel.boxFeel`
 * FEEL), one d100 on the play's movement fork, labeled `movement/t<tick>:box` (`boxRng`), face f, is his
 * feel there: OUTSIDE, a wrong feel, when f is at most 100 x his wrong-feel chance, else INSIDE (right).
 * The chance is its own CHOSEN value (plan §2.13), set equal to the miss sizes at his rating
 * (`pocket.feel.boxChance`, which `pocketRulesOf` holds to AM-21's sizes): 0.33 at 30, 0.25 at 50, 0.10
 * at 70, straight lines between, held beyond. The rating is the owner's tackle-box answer
 * (`pocket.feel.boxRating`): POCKET_FEEL (One rating, the owner's answer of 2026-12-01T18:59:29Z, REAL)
 * reads pocketFeel, and AWARENESS (Two judgments) reads awareness, each by registry id (`boxRatingAttr`); the
 * engine builds both, and calibration's gate holds a graded bundle to the owner's answer. The line is
 * read exactly, in twentieths (`boxLineTwentieths`): 20 x 100 x the chance is a whole number at every
 * whole rating (660 at 30 and below, 660 - 8 x (rating - 30) up to 50, 500 - 15 x (rating - 50) up to
 * 70, 200 at 70 and above), and the feel is OUTSIDE when 20 x f is at most it (`boxBand`), an integer
 * test, never a float. The draw is one `box_feel` CHECK (`drawBoxFeel`): actors [quarterback], one d100
 * with no modifier, target 100 x the chance (the line / 20, a multiple of 0.05), margin `roll.total`
 * minus target, band OUTSIDE at a margin of 0 or less, else INSIDE (the integer test and the margin's
 * sign agree at every rating 0 to 99 and every face), tier `tierFor(margin)` with the band deciding,
 * testsAttrs the rating the answer names ([pocketFeel] under POCKET_FEEL, as P22's landed words say for
 * the owner's One rating; [awareness] under AWARENESS, as plan §2.13 says Two judgments builds), no
 * `opposedRoll` and no `rollRef`. At the truth (`boxFeel` TRUTH) no `:box` is drawn and he feels INSIDE
 * (`boxFeelAt`).
 */
import type { AttrId, PlayerId, PlayerState, Rng } from "@ff/contracts";
import { getAttr } from "@ff/contracts";
import { ATTR } from "../attrs.js";
import { BOX_FEEL_KIND, POCKET_FEEL_KIND } from "../events.js";
import type { BoxFeelBand, BoxFeelEmission, PocketFeelBand, PocketFeelEmission } from "../events.js";
import { rollD100, tierFor } from "../rolls.js";
import type { BoxRating, FeelCurve, FeelTunables, GuessTick, Tunables } from "../tunables.js";
import type { RushAlignment } from "../types.js";

// --- the draw: E, by one written expression -------------------------------------------------------

/** The faces of the guess's die, 1 to 100. */
export const FEEL_FACES = 100;

/**
 * z for each face f, 1 to 100: the standard normal quantile of (f - 0.5) / 100, frozen as literals
 * (plan §2.12). Each is the double nearest the quantile, printed in the shortest text that reads back
 * to it: Python's `statistics.NormalDist().inv_cdf` refined by Newton's method on an 80-digit normal
 * CDF (step-7 build note part-2.12, `feel_z.py`). Face f is at index f - 1; z of face 101 - f is
 * exactly minus z of face f (`test/pocketFeel.test.ts` holds both, and that each is the quantile).
 */
export const FEEL_Z: readonly number[] = Object.freeze([
  -2.575829303548901, -2.1700903775845606, -1.9599639845400543, -1.8119106729525978, -1.6953977102721363,
  -1.5981931399228175, -1.5141018876192838, -1.439531470938456, -1.3722038089987258, -1.3105791121681287,
  -1.2535654384704507, -1.200358858030859, -1.150349380376008, -1.1030625561995975, -1.0581216176847767,
  -1.0152220332170279, -0.9741138770593093, -0.9345892910734801, -0.8964733640019161, -0.8596173642419116,
  -0.8238936303385573, -0.7891916526582223, -0.7554150263604693, -0.7224790519280626, -0.6903088239330339,
  -0.6588376927361878, -0.6280060144375696, -0.5977601260424784, -0.5680514983389827, -0.5388360302784502,
  -0.5100734569685947, -0.4817268495847303, -0.4537621901698794, -0.42614800784127815, -0.39885506564233675,
  -0.37185608938507464, -0.3451255314704723, -0.31863936396437514, -0.2923748962268042, -0.266310613204095,
  -0.24042603114230796, -0.2147015680017445, -0.1891184262727925, -0.16365848623314128, -0.13830420796140452,
  -0.11303854064456513, -0.08784483789587173, -0.06270677794321379, -0.0376082876612559, -0.012533469508069264,
  0.012533469508069264, 0.0376082876612559, 0.06270677794321379, 0.08784483789587173, 0.11303854064456513,
  0.13830420796140452, 0.16365848623314128, 0.1891184262727925, 0.2147015680017445, 0.24042603114230796,
  0.266310613204095, 0.2923748962268042, 0.31863936396437514, 0.3451255314704723, 0.37185608938507464,
  0.39885506564233675, 0.42614800784127815, 0.4537621901698794, 0.4817268495847303, 0.5100734569685947,
  0.5388360302784502, 0.5680514983389827, 0.5977601260424784, 0.6280060144375696, 0.6588376927361878,
  0.6903088239330339, 0.7224790519280626, 0.7554150263604693, 0.7891916526582223, 0.8238936303385573,
  0.8596173642419116, 0.8964733640019161, 0.9345892910734801, 0.9741138770593093, 1.0152220332170279,
  1.0581216176847767, 1.1030625561995975, 1.150349380376008, 1.200358858030859, 1.2535654384704507,
  1.3105791121681287, 1.3722038089987258, 1.439531470938456, 1.5141018876192838, 1.5981931399228175,
  1.6953977102721363, 1.8119106729525978, 1.9599639845400543, 2.1700903775845606, 2.575829303548901,
]);

/**
 * His miss size s by pocketFeel (AM-21 `missSizes`, CHOSEN): `at30` at 30 and below, `at50` at 50,
 * `at70` at 70 and above, and straight lines between, each written as `at30 + (at50 - at30) x
 * (rating - 30) / 20` and `at50 + (at70 - at50) x (rating - 50) / 20`, in that order of operations
 * (calibration's restatement writes the same).
 */
export function missSizeAt(curve: FeelCurve, pocketFeel: number): number {
  if (pocketFeel <= 30) return curve.at30;
  if (pocketFeel < 50) return curve.at30 + ((curve.at50 - curve.at30) * (pocketFeel - 30)) / 20;
  if (pocketFeel < 70) return curve.at50 + ((curve.at70 - curve.at50) * (pocketFeel - 50)) / 20;
  return curve.at70;
}

/** Rounds to the nearest whole number, halves away from zero (never -0). */
export function roundHalfAway(x: number): number {
  const r = x < 0 ? -Math.round(-x) : Math.round(x);
  return r === 0 ? 0 : r;
}

/**
 * E, his miss in percent for a man, from his pocketFeel and the face of the `:feel` die: the one written
 * expression, `roundHalfAway(100 x s x z)`, multiplied left to right (plan §2.12). A whole number.
 */
export function missAt(curve: FeelCurve, pocketFeel: number, face: number): number {
  const z = FEEL_Z[face - 1];
  if (!Number.isInteger(face) || z === undefined) throw new Error(`@ff/engine: the guess's die shows ${face}, not a face 1 to ${FEEL_FACES}`);
  return roundHalfAway(100 * missSizeAt(curve, pocketFeel) * z);
}

/** P22's band for his miss: LONG above 0 (he thinks he has more time than he has), SHORT below 0, EXACT at 0. */
export function feelBand(miss: number): PocketFeelBand {
  if (miss > 0) return "LONG";
  return miss < 0 ? "SHORT" : "EXACT";
}

/** The fork the guess draws on: `sight/t<tick>/<rusherId>:feel`, beside the looks' labels. */
export function feelRng(sightRng: Rng, tick: number, rusher: PlayerId): Rng {
  return sightRng.fork(`t${tick.toFixed(1)}`).fork(`${String(rusher)}:feel`);
}

/** What the guess's draw reads: the tick it is registered on, the man, his quarterback's pocketFeel and the miss sizes. */
export interface FeelContext {
  readonly tunables: Tunables;
  readonly missSize: FeelCurve;
  readonly qb: PlayerState;
  readonly rusher: PlayerId;
  readonly tick: number;
  /** The play's sight fork (`playRng.fork("sight")`). */
  readonly sightRng: Rng;
  /** The registering look's `pocket_sense` CHECK, by its label; left out for a bull rusher, registered with no look. */
  readonly rollRef?: string;
}

/** The guess's draw: one d100 with no modifier, and the `pocket_feel` CHECK that carries his miss as its margin. */
export function drawFeel(ctx: FeelContext): PocketFeelEmission {
  const roll = rollD100(feelRng(ctx.sightRng, ctx.tick, ctx.rusher), []);
  const miss = missAt(ctx.missSize, getAttr(ctx.qb.attributes.values, ATTR.pocketFeel), roll.raw);
  return {
    checkKind: POCKET_FEEL_KIND,
    actors: [ctx.qb.bio.id, ctx.rusher],
    roll,
    tier: tierFor(ctx.tunables, miss),
    band: feelBand(miss),
    margin: miss,
    testsAttrs: [ATTR.pocketFeel],
    ...(ctx.rollRef === undefined ? {} : { rollRef: ctx.rollRef }),
  };
}

// --- the readers: whole tenths, by an integer test ------------------------------------------------

/**
 * A man's true time left in whole tenths, `round((etaTick - tick) x 10)`: the arithmetic of
 * `sim/sight.ts`'s `remainingTenths` (every tick and every etaTick is held to tenths, so the rounding
 * only clears floating error), kept here so this file imports nothing from the files that read it.
 */
export function trueTenths(etaTick: number, tick: number): number {
  return Math.round((etaTick - tick) * 10);
}

/** `floor(n / 100)` for a whole number n, exact for negative n too (an arrived man's t10 is 0 or less). */
export function floorDiv100(n: number): number {
  if (!Number.isInteger(n)) throw new Error(`@ff/engine: his guess's product ${n} is not a whole number`);
  return (n - (((n % 100) + 100) % 100)) / 100;
}

/** The product the readers compare: t10 x (100 + E), his guess in hundredths of a tenth. A whole number. */
export function guessProduct(t10: number, miss: number): number {
  return t10 * (100 + miss);
}

/** His guess in whole tenths, the nearest tenth, half up: g10 = floor((t10 x (100 + E) + 50) / 100). */
export function guessTenths(t10: number, miss: number): number {
  return floorDiv100(guessProduct(t10, miss) + 50);
}

/** What a reader orders men by, the smallest first: g10 under TO_THE_TENTH, the product itself under AT_MOST_HALF. */
export function guessKey(reading: GuessTick, t10: number, miss: number): number {
  return reading === "TO_THE_TENTH" ? guessTenths(t10, miss) : guessProduct(t10, miss);
}

/**
 * Whether his guess is within `boundTenths`: g10 <= bound under TO_THE_TENTH (his guess, to the tenth
 * of a second, is the bound or less), t10 x (100 + E) <= 100 x bound under AT_MOST_HALF.
 */
export function guessWithin(reading: GuessTick, t10: number, miss: number, boundTenths: number): boolean {
  return reading === "TO_THE_TENTH" ? guessTenths(t10, miss) <= boundTenths : guessProduct(t10, miss) <= 100 * boundTenths;
}

/** `seconds` in whole tenths, asserted whole (plan §2.12: every reader of his guess reads whole tenths). */
export function wholeTenths(seconds: number, what: string): number {
  const tenths = Math.round(seconds * 10);
  if (Math.abs(seconds * 10 - tenths) > 1e-9) {
    throw new Error(`@ff/engine: ${what} is ${seconds} s, not a whole number of tenths, which his guess is read in (step-7 plan §2.12)`);
  }
  return tenths;
}

/** The feel block's dials his guess is drawn and read by, under his guess from pocketFeel. */
export interface GuessDials {
  readonly missSize: FeelCurve;
  readonly guessTick: GuessTick;
}

/** The dials of a feel block whose guess is from pocketFeel (`pocketRulesOf` holds them present exactly then). */
export function guessDialsOf(feel: FeelTunables): GuessDials {
  if (feel.guess !== "POCKET_FEEL" || feel.missSize === undefined || feel.guessTick === undefined) {
    throw new Error("@ff/engine: his guess's dials read from a feel block without his guess from pocketFeel, its tick reading and its miss sizes");
  }
  return { missSize: feel.missSize, guessTick: feel.guessTick };
}

/** How his guess is read on one play: the tick reading, must act's half second in tenths, and his miss for each man. */
export interface GuessRule {
  readonly reading: GuessTick;
  /** c10: 10 x `arrival.collapsingWithinSeconds`, asserted whole (5 under `pocket-1`). */
  readonly halfTenths: number;
  /** His miss E for a man he has registered; a man whose miss was never drawn is an error, never the truth. */
  missOf(rusher: PlayerId): number;
}

/** The play's guess rule: `missOf` answers from the draws (`SightBook`), `undefined` for a man with none. */
export function guessRuleOf(tunables: Tunables, reading: GuessTick, missOf: (rusher: PlayerId) => number | undefined): GuessRule {
  const halfTenths = wholeTenths(tunables.arrival.collapsingWithinSeconds, "arrival.collapsingWithinSeconds");
  return {
    reading,
    halfTenths,
    missOf(rusher: PlayerId): number {
      const miss = missOf(rusher);
      if (miss === undefined) {
        throw new Error(`@ff/engine: his guess of ${String(rusher)}'s time read with no miss drawn for him (step-7 plan §2.12: drawn at the look that registers a man)`);
      }
      return miss;
    },
  };
}

/** What a reader of his guess reads of a man: who he is and when he truly arrives. */
export interface GuessedMan {
  readonly rusher: PlayerId;
  readonly etaTick: number;
  /**
   * ADR-089 distance build (P28b): a man still in his block, felt by his time (`engaged`): his felt time is read by the
   * truth, never guessed (his miss is drawn for the day he is a threat), so a guess of him is his true tenths.
   */
  readonly engaged?: boolean;
}

/** A man in an order: his alignment too, for an equal guess (EDGE first, `arrival.simultaneousArrivalPriority`). */
export interface GuessedThreat extends GuessedMan {
  readonly alignment: RushAlignment;
}

/** The miss his guess of `man` carries: his drawn one, none (0) for a man in his block, whose felt time is the truth. */
function missFor(rule: GuessRule, man: GuessedMan): number {
  return man.engaged === true ? 0 : rule.missOf(man.rusher);
}

/** Whether he guesses `man` within `boundTenths` on `tick` (`guessWithin` on the man's true tenths and his miss). */
export function guessesWithin(rule: GuessRule, man: GuessedMan, tick: number, boundTenths: number): boolean {
  return guessWithin(rule.reading, trueTenths(man.etaTick, tick), missFor(rule, man), boundTenths);
}

/** The key `man` is ordered by on `tick`, the smallest first (`guessKey`). */
export function guessOrderKey(rule: GuessRule, man: GuessedMan, tick: number): number {
  return guessKey(rule.reading, trueTenths(man.etaTick, tick), missFor(rule, man));
}

/**
 * The man he guesses nearest on `tick`: the smallest key (`guessOrderKey`), an equal key going to
 * `priority`'s alignment (EDGE), then to the lower rusher id, as `nearestThreat` orders the truth;
 * `undefined` for no man.
 */
export function nearestByGuess<T extends GuessedThreat>(rule: GuessRule, threats: readonly T[], tick: number, priority: RushAlignment): T | undefined {
  let best: T | undefined;
  let bestKey = 0;
  for (const threat of threats) {
    const key = guessOrderKey(rule, threat, tick);
    if (best === undefined) {
      best = threat;
      bestKey = key;
      continue;
    }
    if (key !== bestKey) {
      if (key < bestKey) {
        best = threat;
        bestKey = key;
      }
      continue;
    }
    if (threat.alignment !== best.alignment) {
      if (threat.alignment === priority) best = threat;
      continue;
    }
    if (String(threat.rusher).localeCompare(String(best.rusher)) < 0) best = threat;
  }
  return best;
}

/**
 * Must act's threat part under his guess (plan §2.12; `resolve/pocket.ts`'s `mustActThreat` with its
 * first minimum read by his guess): a man he has registered whom he guesses within the half second
 * (c10), or any man arrived (`minTtaAll` 0 or less, the truth: "his arrival does"). An arrived man he
 * has registered is within it whatever his miss (his t10 is 0 or less).
 */
export function mustActByGuess(rule: GuessRule, registered: readonly GuessedMan[], minTtaAll: number | undefined, tick: number): boolean {
  return registered.some((t) => guessesWithin(rule, t, tick, rule.halfTenths)) || (minTtaAll !== undefined && minTtaAll <= 0);
}

/** The man who sets must act under his guess: the nearest by his guess among the registered he guesses within the half second; `undefined` when none is. */
export function mustActSetterByGuess<T extends GuessedThreat>(rule: GuessRule, registered: readonly T[], tick: number, priority: RushAlignment): T | undefined {
  return nearestByGuess(
    rule,
    registered.filter((t) => guessesWithin(rule, t, tick, rule.halfTenths)),
    tick,
    priority,
  );
}

// --- 2.13: his feel for the tackle box ------------------------------------------------------------

/** The rating his feel for the box reads, by registry id: pocketFeel under the answer One rating (POCKET_FEEL), awareness under Two judgments (AWARENESS). */
export function boxRatingAttr(rating: BoxRating): AttrId {
  return rating === "POCKET_FEEL" ? ATTR.pocketFeel : ATTR.awareness;
}

/** 100 x `chance` as a whole number, asserted whole (AM-21's sizes are 0.33, 0.25 and 0.10). */
function wholePercent(chance: number, what: string): number {
  const percent = Math.round(chance * 100);
  if (Math.abs(chance * 100 - percent) > 1e-9) {
    throw new Error(`@ff/engine: ${what} is ${chance}, not a whole number of hundredths, which his feel for the box is read in (step-7 plan §2.13)`);
  }
  return percent;
}

/**
 * 20 x 100 x his wrong-feel chance at `rating` (plan §2.13; CHOSEN, equal to the miss sizes): the curve's
 * anchors in whole hundredths, `at30` at 30 and below, `at50` at 50, `at70` at 70 and above, and the
 * straight lines between, each step a whole number of twentieths, so the line is a whole number at every
 * whole rating (under AM-21's sizes 660 at 30, 500 at 50, 200 at 70; 572 at 41, a chance of 0.286).
 */
export function boxLineTwentieths(curve: FeelCurve, rating: number): number {
  const at30 = wholePercent(curve.at30, "pocket.feel.boxChance.at30");
  const at50 = wholePercent(curve.at50, "pocket.feel.boxChance.at50");
  const at70 = wholePercent(curve.at70, "pocket.feel.boxChance.at70");
  if (rating <= 30) return 20 * at30;
  if (rating < 50) return 20 * at30 + (at50 - at30) * (rating - 30);
  if (rating < 70) return 20 * at50 + (at70 - at50) * (rating - 50);
  return 20 * at70;
}

/** P22's band for his feel for the box, by the integer test: OUTSIDE (a wrong feel) when 20 x the face is at most the line in twentieths, else INSIDE. */
export function boxBand(face: number, lineTwentieths: number): BoxFeelBand {
  return 20 * face <= lineTwentieths ? "OUTSIDE" : "INSIDE";
}

/** The fork his feel for the box draws on: `movement/t<tick>:box`, beside the pick's own labels (`:movement`, `:clean`, `:deadline`). */
export function boxRng(movementRng: Rng, tick: number): Rng {
  return movementRng.fork(`t${tick.toFixed(1)}:box`);
}

/** The feel block's dials his feel for the box is drawn by, with his feel for the box on. */
export interface BoxDials {
  readonly boxRating: BoxRating;
  readonly boxChance: FeelCurve;
}

/** The dials of a feel block whose feel for the box is on (`pocketRulesOf` holds them present exactly then). */
export function boxDialsOf(feel: FeelTunables): BoxDials {
  if (feel.boxFeel !== "FEEL" || feel.boxRating === undefined || feel.boxChance === undefined) {
    throw new Error("@ff/engine: his feel for the box's dials read from a feel block without his feel for the box, its tackle-box answer and its wrong-feel chance");
  }
  return { boxRating: feel.boxRating, boxChance: feel.boxChance };
}

/** What his feel for the box reads: the hemmed-in pick's tick, the quarterback, the dials and the play's movement fork. */
export interface BoxFeelContext {
  readonly tunables: Tunables;
  readonly dials: BoxDials;
  readonly qb: PlayerState;
  readonly tick: number;
  /** The play's movement fork (`playRng.fork("movement")`). */
  readonly movementRng: Rng;
}

/**
 * His feel for the box, drawn: one d100 with no modifier on `:box`, and the `box_feel` CHECK. Its target is
 * the line / 20, its margin `roll.total` minus the target, its band the integer test's (`boxBand`), which
 * agrees with the margin's sign: OUTSIDE at 0 or less.
 */
export function drawBoxFeel(ctx: BoxFeelContext): BoxFeelEmission {
  const attr = boxRatingAttr(ctx.dials.boxRating);
  const line = boxLineTwentieths(ctx.dials.boxChance, getAttr(ctx.qb.attributes.values, attr));
  const roll = rollD100(boxRng(ctx.movementRng, ctx.tick), []);
  const target = line / 20;
  const margin = roll.total - target;
  return {
    checkKind: BOX_FEEL_KIND,
    actors: [ctx.qb.bio.id],
    roll,
    target,
    tier: tierFor(ctx.tunables, margin),
    band: boxBand(roll.total, line),
    margin,
    testsAttrs: [attr],
  };
}

/** What he feels at the hemmed-in pick: the band, and the `box_feel` CHECK when one was drawn (none at the truth). */
export interface BoxFeelRead {
  readonly band: BoxFeelBand;
  readonly check?: BoxFeelEmission;
}

/**
 * His feel for the box at the hemmed-in pick (plan §2.13): at the truth (`boxFeel` TRUTH) no `:box` is drawn
 * and he feels INSIDE, his true spot there; with his feel for the box, one draw (`drawBoxFeel`), whose band
 * he feels. Called once a play, at the hemmed-in pick, before its CHECK (`sim/passPlay.ts`, plan §2.14).
 */
export function boxFeelAt(feel: FeelTunables, at: Omit<BoxFeelContext, "dials">): BoxFeelRead {
  if (feel.boxFeel === "TRUTH") return { band: "INSIDE" };
  const check = drawBoxFeel({ ...at, dials: boxDialsOf(feel) });
  return { band: check.band, check };
}
