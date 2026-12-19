/**
 * THE DRAFT CLASS MAKER (ADR-086 §3, D2; attributes.md §5 "rookie-class generator").
 *
 * Each spring, about 900 made-up college players: about 260 are drafted, several hundred more sign
 * undrafted to fill 90-man offseason rosters, and the rest go home. Each prospect is made the way a
 * league player is (generate.ts): a hidden talent, measurements from his position's body, ratings on
 * ADR-079's absolute scale. Prospects are 21 to 23 and carry draft status "PROSPECT" (with growth on
 * and the `aging` option at `"ability"`, 20 to 25 by ADR-087 §12.5's draft-day shares, below).
 *
 * The position mix follows the real draft's (`CLASS_MIX`); each class's overall strength and its depth at each
 * position wobble a little from year to year. Same seed and draft year → the same class.
 *
 * Growth is ADR-087's: with `development` on, each prospect also gets his growth rate, body and
 * patience, and his combine drills go on his bio (P2), from another fork of his own
 * (`development/<player id>`, `development.ts`); with the `aging` option at `"ability"` too, his
 * fade shifts (§12.2.3), on that fork's `"aging"` fork. His talent is drawn from the growth-on class
 * talent (`PROSPECT_TALENT_WITH_GROWTH`, D5b), from the same draw, so switching it on moves no name,
 * position or age here; only the ratings that follow from his talent.
 *
 * Rookie ages (ADR-087 §12.5, AB4): with growth on and `aging` at `"ability"`, his age is drawn on his
 * development stream's `"age"` fork, linked to his talent so the less talented, who go undrafted, run
 * older (`drawRookieAge`). Today's `21 + rng.int(0, 2)` is still drawn, and thrown away, so every value
 * after it in his stream is unchanged; every other field of the class is what `"position"` makes.
 */
import { createRng, playerId, type DraftClass, type PlayerState, type Position, type Rng } from "@ff/contracts";
import type { Measurements } from "./derive.js";
import { drawRookieAge, ROOKIE_AGE, withDevelopment, type AgingOption } from "./development.js";
import { gauss, measure, overallAt, rateAttributes } from "./generate.js";
import { drawNameFirst } from "./names.js";
import { rollSheet } from "./personality.js";
import { POSITION_ORDER } from "./shape.js";

/** Prospects in a class. */
export const DRAFT_CLASS_SIZE = 900;
/**
 * Prospect talent, on the generator's talent scale (a team's first-string slot is centred at 0.6).
 * CHOSEN, provenance NONE; D7 tunes it so a top-10 pick usually starts and most 7th-rounders do not stick.
 */
export const PROSPECT_TALENT = { mean: -0.8, sd: 0.75 } as const;
/**
 * Prospect talent when growth is on (ADR-087 D5b, the owner's Rookies card: draft-class talent may be
 * tuned together with growth, each change with a draft re-check). With D5b's learning rate most of a
 * career's growth comes in the first two seasons, so fast and slow developers drift apart less; a
 * lower, wider class keeps the spread within each position group near the league file's and the
 * undrafted share near the real one. CHOSEN, tuned by the D5b check on the four tuning seeds (20
 * seasons, growth and injuries on, after ADR-085 step 13): against `PROSPECT_TALENT` it brings the
 * pooled spread back into its line (7.52 against 5.94; line 6.55-8.00) and the undrafted share to
 * 24.6% (32.2%; real 25.7%), and moves the D7 starter rates by at most 0.03 (ADR-087 §11, "Tuning
 * round 1: the class talent"). Used only when `development` is on, so a league without growth is
 * unchanged.
 */
export const PROSPECT_TALENT_WITH_GROWTH = { mean: -1.5, sd: 1.15 } as const;
/** How much a class's strength, and its depth at one position, wobble from year to year (talent units). */
export const CLASS_WOBBLE = { overall: 0.1, position: 0.15 } as const;

export interface GenerateDraftClassInput {
  readonly seed: string;
  /** The draft's year. */
  readonly draft: number;
  readonly size?: number;
  /** Names already in the league, so a prospect never shares one. Not changed. */
  readonly usedNames?: ReadonlySet<string>;
  /** ADR-087: give each prospect his development record (P1, no snaps), combine record (P2) and patience (P6). Off by default. */
  readonly development?: boolean;
  /**
   * ADR-087 §12.1: how the prospects age. `"ability"` gives each his fade shifts (P7) and §12.5's
   * rookie age (AB4); `"position"`, the default, gives none, and the class is exactly what it was
   * before the option. Acts only with `development` on.
   */
  readonly aging?: AgingOption;
}

export interface GeneratedDraftClass {
  readonly draftClass: DraftClass;
  readonly players: PlayerState[];
  /** Combine numbers, by player id: public and exact (ADR-086 Q3). Moves to `PlayerBio.combine` with ADR-087 P2. */
  readonly combine: Readonly<Record<string, Measurements>>;
  /** Each prospect's overall at his position, by player id (attributes' `overallAt`), for boards and depth. */
  readonly overall: Readonly<Record<string, number>>;
}

/**
 * A class's positions, per 1,000 prospects (ADR-086 §15). The groups follow the real draft: all 3,581
 * picks of 2011-2024 (COUNTED from nflverse-data `draft_picks.csv`), the table's LB, ILB and OLB picks
 * split into pass rushers and off-ball men by career sacks a game (above 0.26 a pass rusher, CHOSEN;
 * under 16 games, by the label): QB 4.5%, RB 8.8, WR 12.5, TE 5.4, OL 17.0, EDGE 9.7, IDL 9.2, LB 10.4,
 * DB 20.6. Within a group, positions share by the roster shape. Kickers, punters and snappers keep the
 * roster shape's 3 in 53, most of them undrafted (the real draft takes 1.8%). Before this a class
 * followed the roster shape, which carried a third more pass rushers and about half the inside
 * linebackers of a real draft.
 */
export const CLASS_MIX: Readonly<Record<Position, number>> = {
  QB: 43, RB: 64, FB: 21, WR: 120, TE: 52,
  LT: 36, LG: 36, C: 36, RG: 36, RT: 18,
  DE: 53, DT: 71, NT: 18, OLB: 40, MLB: 67, ILB: 33,
  CB: 119, FS: 40, SS: 40, K: 19, P: 19, LS: 19,
};
const CLASS_MIX_TOTAL = Object.values(CLASS_MIX).reduce((a, b) => a + b, 0);

/** A prospect's position, in the class mix. */
function drawPosition(rng: Rng): Position {
  let x = rng.next() * CLASS_MIX_TOTAL;
  for (const p of POSITION_ORDER) {
    x -= CLASS_MIX[p];
    if (x < 0) return p;
  }
  return POSITION_ORDER[POSITION_ORDER.length - 1]!;
}

export function generateDraftClass(input: GenerateDraftClassInput): GeneratedDraftClass {
  const size = input.size ?? DRAFT_CLASS_SIZE;
  const root = createRng(input.seed, `attributes:draft-class/${input.draft}`);
  const used = new Set(input.usedNames ?? []);
  const yearLevel = CLASS_WOBBLE.overall * gauss(root.fork("year"));
  const depth: Partial<Record<Position, number>> = {};
  for (const p of POSITION_ORDER) depth[p] = CLASS_WOBBLE.position * gauss(root.fork(`depth/${p}`));

  const classTalent = input.development ? PROSPECT_TALENT_WITH_GROWTH : PROSPECT_TALENT;
  // ADR-087 §12.5 (AB4): rookie ages by the draft-day shares, with growth on only.
  const ability = input.development === true && input.aging === "ability";
  const players: PlayerState[] = [];
  const combine: Record<string, Measurements> = {};
  const overall: Record<string, number> = {};
  for (let i = 0; i < size; i++) {
    const rng = root.fork(`prospect/${i}`);
    const position = drawPosition(rng);
    // His talent's own standard score: the copula's z_talent (§12.5), with no class year or position depth in it.
    const talentZ = gauss(rng);
    const talent = classTalent.mean + yearLevel + depth[position]! + classTalent.sd * talentZ;
    const m = measure(rng, position, talent);
    const ratings = rateAttributes(rng, position, talent, m);
    const id = playerId(`d:${input.draft}:${String(i).padStart(4, "0")}`);
    combine[String(id)] = m;
    overall[String(id)] = overallAt(position, ratings);
    // ADR-086 §14: a clash with a name in use is re-drawn on its own fork, so no later draw moves.
    const displayName = drawNameFirst(rng, root.fork(`name/${String(id)}`), used);
    // Today's age draw, made on either path in its place in his stream (thrown away under "ability").
    const drawnAge = 21 + rng.int(0, 2);
    const age = ability ? drawRookieAge(root.fork(`development/${String(id)}`).fork("age"), talentZ, ROOKIE_AGE) : drawnAge;
    const prospect: PlayerState = {
      bio: {
        id,
        displayName,
        position,
        age,
        heightIn: m.heightIn,
        weightLb: m.weightLb,
        draft: "PROSPECT",
      },
      attributes: { kind: "true", values: ratings, traits: new Set<string>() },
      condition: { stamina: 100, morale: 0 },
      // ADR-102 §4.1: his needs and type, on the sheet fork of his stream (`personality.ts`).
      personality: rollSheet(rng),
    };
    players.push(input.development
      ? withDevelopment(prospect, root.fork(`development/${String(id)}`), {
        measurements: m, ...(input.aging === "ability" ? { aging: "ability" as const } : {}),
      })
      : prospect);
  }
  return { draftClass: { draft: input.draft, prospects: players.map((p) => p.bio.id) }, players, combine, overall };
}
