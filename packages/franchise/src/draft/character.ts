/**
 * ADR-102 §7 (build step 4): character reads in the draft.
 *
 * With the personality switch on (`runSeason`'s `personality`), every team reads each prospect's character
 * and its GM weighs the read on his board by his own tolerances. Off, nothing here runs and the draft is
 * today's.
 *
 * - **What a team reads:** five ratings of each prospect, by registry id: volatility, discipline, football
 *   identity, body control and leadership. A read is the team's estimate: the class's typical man (`PRIOR`)
 *   and each measurement it holds, each weighed by how sure it is, so a blurry measurement pulls little and
 *   a read seldom crosses a line on noise alone. The measurements:
 *     - its own scouts', error (1 SD) `read.min + read.span × (1 − readAccuracy / 100)` by its scouting
 *       director's `readAccuracy` (50 with none), times `read.interview` for the men it interviews at the
 *       combine: the first `interviews` on its own list of the class (its director's draw of the board),
 *       the ones the public has a question about (`question`) first, from its top `interviewPool`;
 *     - the public's (background checks, college coaches), error `read.public`, shared by every team;
 *     - each flag that leaked (below), as the leaking team's own measurement.
 * - **Flags:** a read crossing a kind's concern line (`lines`): temper (high volatility with low
 *   discipline), effort (low football identity), his own doctors (high body control), and a leader who can
 *   split a room (high leadership with high volatility). Off-field trouble waits for a trait of its own.
 * - **Leaks:** from OFF_DRAFT week 2, the weeks before the draft (`leak.from`), a flag on a prospect the
 *   public ranks in its top `leak.within` may leak: each team that flags him, when the public does not,
 *   makes it leak with chance `leak.perTeam`. The public then holds the leaker's measurement, and so does
 *   every other team: a team that read him well moves little, one that leaned on the public moves a lot.
 *   The draft buzz says so (contracts P4).
 * - **Boards (Q8 a):** each GM holds a tolerance for each kind, 0 (character first) to 100 (talent first):
 *   one level for the man and a spread for each kind, drawn on his own fork, then held as open keys on his
 *   ratings as his trade traits are (`holdCharacterTolerances`). His line for a kind sits up to
 *   `tolerance.reach` points below or above the concern line. Within it a read changes nothing; past it
 *   the prospect is marked down `mark` grade points a point; `off` points past it he is off the board, the
 *   team's "will not draft" list (`OFF_BOARD`, the board's grade no pick or signing reaches, so every man
 *   stays on every board and `choose` reads them all, never counting him as one the team could take
 *   later; the draft-day trades' read of a team's best left skips him too). The public's own board (the
 *   consensus every team expects the others to follow) marks a man down from the public read by the
 *   middle GM's line, never off; its numbers are worth (ADR-086 §18), so the mark's grade points are
 *   weighed by his position's value, as his grade is.
 *
 * With `runSeason`'s `personality.tolerances` each GM weighs every other man of the league by the same
 * tolerances (ADR-105 §8, `../personality/character.ts`).
 *
 * Every number is CHOSEN (ADR-102 §7), sized against made classes and checked on drafts (§14). The
 * combine's 45 formal interviews a team is the league's rule since 2020 (REPORTED). No position rule.
 * Every draw is on a stream of its own, so with the switch on nothing else moves either.
 */
import {
  attrId, compareStamps, createRng, getAttr,
  type CalendarStamp, type PlayerId, type PlayerState, type StaffState, type TeamId,
} from "@ff/contracts";
import { gmOf } from "../cap/ahead.js";
import type { LeaguePeople } from "../season/people.js";
import { ladderJob } from "../staff/frontOffice.js";
import { rating } from "../staff/ratings.js";
import { clamp, normal } from "../staff/world.js";
import { OFF_BOARD, POSITION_VALUE, boardError, consensusBoard, type Board, type Rate } from "./board.js";

export type CharacterKind = "temper" | "effort" | "doctors" | "split";
export const CHARACTER_KINDS: readonly CharacterKind[] = ["temper", "effort", "doctors", "split"];

/** The ratings a character read covers, by registry id. */
export const CHARACTER_TRAITS = ["volatility", "discipline", "footballIdentity", "bodyControl", "leadership"] as const;
export type CharacterTrait = (typeof CHARACTER_TRAITS)[number];
export type CharacterRead = Readonly<Record<CharacterTrait, number>>;

/**
 * The class's typical man, the estimate before any measurement: about the class maker's spreads
 * (attributes `UNIVERSAL` and `PERSONALITY_RATINGS`; discipline read off three made classes, 57.3).
 */
export const PRIOR: Readonly<Record<CharacterTrait, { readonly mean: number; readonly sd: number }>> = {
  volatility: { mean: 50, sd: 15 },
  discipline: { mean: 58, sd: 12 },
  footballIdentity: { mean: 60, sd: 18 },
  bodyControl: { mean: 40, sd: 18 },
  leadership: { mean: 40, sd: 18 },
};

/** The ratings each kind's concern reads. */
export const KIND_TRAITS: Readonly<Record<CharacterKind, readonly CharacterTrait[]>> = {
  temper: ["volatility", "discipline"],
  effort: ["footballIdentity"],
  doctors: ["bodyControl"],
  split: ["leadership", "volatility"],
};

/** A kind's concern from a read, 0..100: the higher, the more a team worries. */
export function concern(kind: CharacterKind, r: CharacterRead): number {
  switch (kind) {
    case "temper": return (r.volatility + 100 - r.discipline) / 2;
    case "effort": return 100 - r.footballIdentity;
    case "doctors": return r.bodyControl;
    case "split": return (r.leadership + r.volatility) / 2;
  }
}

export const CHARACTER = {
  /** Each kind's concern line: about the 97th percentile of three made classes' true concerns. */
  lines: { temper: 64, effort: 74, doctors: 73, split: 67 } as Readonly<Record<CharacterKind, number>>,
  /** Read errors (1 SD, rating points): a team's own by its director, its interviews', and the public's. */
  read: { min: 6, span: 12, interview: 0.5, public: 14 },
  /** Formal interviews a team holds at the combine (REPORTED: the league's rule since 2020), from its top `interviewPool`. */
  interviews: 45,
  interviewPool: 150,
  /** A public read within this many points of a line is a question mark: the teams interview him first. */
  question: 4,
  /** Leaks: who may leak (the public's top), each flagging team's chance, and when they are known. */
  leak: { within: 100, perTeam: 0.012, from: { phase: "OFF_DRAFT", week: 2, day: 1 } as const },
  /** GMs' tolerances, 0..100: center, the man's level (1 SD), each kind's spread about it (1 SD), and how far his line moves. */
  tolerance: { center: 50, level: 20, spread: 15, reach: 12 },
  /** Grade points off a board a point past the GM's line. */
  mark: 0.5,
  /** Points past his line that take a man off the board. */
  off: 8,
} as const;

// ---- The GMs' tolerances (open keys, held like the trade traits) -----------------------------------------

/** The open keys a GM holds his tolerances under. */
export const TOLERANCE_KEYS: Readonly<Record<CharacterKind, string>> = {
  temper: "toleranceTemper", effort: "toleranceEffort", doctors: "toleranceDoctors", split: "toleranceSplit",
};
export const TOLERANCE_STREAM = "franchise:characterTolerance";
export type Tolerances = Readonly<Record<CharacterKind, number>>;
const MIDDLE: Tolerances = { temper: 50, effort: 50, doctors: 50, split: 50 };

/** His drawn tolerances, whole points 0..100: one level for the man, a spread for each kind. Pure. */
export function drawTolerances(s: Pick<StaffState, "id">, seed: string): Tolerances {
  const t = CHARACTER.tolerance;
  const rng = createRng(seed, TOLERANCE_STREAM).fork(String(s.id));
  const level = t.center + t.level * normal(rng);
  const out = {} as Record<CharacterKind, number>;
  for (const k of CHARACTER_KINDS) out[k] = Math.round(clamp(level + t.spread * normal(rng), 0, 100));
  return out;
}

/** His tolerances: the ones he holds, else the draw; the middle with no GM. */
export function tolerancesOf(s: Pick<StaffState, "id" | "attributes"> | undefined, seed: string): Tolerances {
  if (!s) return MIDDLE;
  if (holdsTolerances(s)) return tolerancesHeld(s);
  const drawn = drawTolerances(s, seed);
  const out = {} as Record<CharacterKind, number>;
  for (const k of CHARACTER_KINDS) out[k] = s.attributes[TOLERANCE_KEYS[k]] ?? drawn[k];
  return out;
}

function tolerancesHeld(s: Pick<StaffState, "attributes">): Tolerances {
  const out = {} as Record<CharacterKind, number>;
  for (const k of CHARACTER_KINDS) out[k] = s.attributes[TOLERANCE_KEYS[k]]!;
  return out;
}

export const holdsTolerances = (s: Pick<StaffState, "attributes">): boolean =>
  CHARACTER_KINDS.every((k) => s.attributes[TOLERANCE_KEYS[k]] !== undefined);

/**
 * The people with every seated GM holding his tolerances for good (`tolerancesOf` the day they are first
 * read), so a later season's seed draws none of them again. The staff changes in both places the walk may
 * keep it, as `holdTradeTraits` does. The same people when every seated GM holds them, or there is no staff.
 */
export function holdCharacterTolerances(people: LeaguePeople, seed: string): LeaguePeople {
  return holdOnGms(people, (gm) => {
    if (holdsTolerances(gm)) return undefined;
    const tol = tolerancesOf(gm, seed);
    return Object.fromEntries(CHARACTER_KINDS.map((k) => [TOLERANCE_KEYS[k], tol[k]]));
  });
}

/** The people with each seated GM holding what `keys` gives him among his ratings; the same people when it gives nobody anything. */
export function holdOnGms(people: LeaguePeople, keys: (gm: StaffState) => Readonly<Record<string, number>> | undefined): LeaguePeople {
  const staff = people.staff;
  if (!staff || staff.length === 0) return people;
  const changed = new Map<string, StaffState>();
  for (const t of people.teams) {
    const gm = gmOf(t.id, staff);
    const more = gm && keys(gm);
    if (gm && more) changed.set(String(gm.id), { ...gm, attributes: { ...gm.attributes, ...more } });
  }
  if (changed.size === 0) return people;
  const swap = (list: readonly StaffState[]): StaffState[] => list.map((s) => changed.get(String(s.id)) ?? s);
  const next = swap(staff);
  const coaching = people.coaching;
  if (!coaching) return { ...people, staff: next };
  const world = coaching.world;
  return { ...people, staff: next, coaching: { ...coaching, world: { ...world, staff: world.staff === staff ? next : swap(world.staff) } } };
}

// ---- The reads -------------------------------------------------------------------------------------------

/** A team's scouting director's read of people (`readAccuracy`), or 50 with none. */
export function readAccuracyOf(team: TeamId, staff: readonly StaffState[] | undefined): number {
  const d = staff?.find((s) => s.role === "SCOUTING_DIRECTOR" && s.retiredAfter === undefined && ladderJob(s)?.team === team);
  return d ? rating(d.attributes, "readAccuracy") : 50;
}

/** The error (1 SD) of a team's own scouts' read of a man, by their director's `readAccuracy`. */
export const scoutsError = (accuracy: number): number => CHARACTER.read.min + CHARACTER.read.span * (1 - clamp(accuracy, 0, 100) / 100);

/** A team's scouting director's eye for talent (`talentEvaluation`), for his list of the class; 50 with none. */
function directorEye(team: TeamId, staff: readonly StaffState[] | undefined): number {
  const d = staff?.find((s) => s.role === "SCOUTING_DIRECTOR" && s.retiredAfter === undefined && ladderJob(s)?.team === team);
  return d ? rating(d.attributes, "talentEvaluation") : 50;
}

/** A leaked flag: whose, which kind, the team that leaked it, and its measurement of the kind's ratings. */
export interface CharacterLeak {
  readonly player: PlayerId;
  readonly kind: CharacterKind;
  readonly by: TeamId;
  readonly read: Readonly<Partial<Record<CharacterTrait, number>>>;
  /** The leaker's error (1 SD) on that measurement. */
  readonly sd: number;
}

export interface DraftCharacterInput {
  readonly draft: number;
  readonly prospects: readonly PlayerState[];
  readonly teams: readonly TeamId[];
  readonly staff: readonly StaffState[] | undefined;
  readonly seed: string;
  /** Each man's plain overall (not on his position's scale), so the lists and the public's top read alike on every day. */
  readonly rate: Rate;
  /** The day of the read: from `CHARACTER.leak.from` before the draft the leaks are known. */
  readonly at: CalendarStamp;
}

export interface DraftCharacter {
  /** The flags that have leaked by the day of the read, the public's top first. */
  readonly leaks: readonly CharacterLeak[];
  /** The men whose flag leaked, by id. */
  readonly leaked: ReadonlySet<string>;
  /** The public's estimate of a man. */
  publicRead(p: PlayerState): CharacterRead;
  /** A team's estimate of a man. */
  teamRead(team: TeamId, p: PlayerState): CharacterRead;
  /** The men a team interviewed at the combine, by id. */
  interviewed(team: TeamId): ReadonlySet<string>;
  /** Does a team's read cross a kind's concern line. */
  flags(team: TeamId, p: PlayerState, kind: CharacterKind): boolean;
  /** Grade points off a team's board for a man, or OFF (off its board). */
  markdown(team: TeamId, p: PlayerState): number | "OFF";
  /** A team's board with its marks. */
  board(team: TeamId, board: Board): Board;
  /** Grade points off the public's board for a man. */
  publicMarkdown(p: PlayerState): number;
  /** The public's board with its marks. */
  consensus(board: Board): Board;
}

/** An estimate of one rating in the making: the weight of what has been measured so far, and its weighted sum (`wx / w` is the estimate). */
export type Estimate = { readonly w: number; readonly wx: number };
/** The estimate before any measurement: the typical man's (`PRIOR`). */
export const priorEstimate = (t: CharacterTrait): Estimate => ({ w: 1 / PRIOR[t].sd ** 2, wx: PRIOR[t].mean / PRIOR[t].sd ** 2 });
/** The estimate with one more measurement, `x`, whose error is `sd` (1 SD). */
export const measured = (a: Estimate, x: number, sd: number): Estimate => ({ w: a.w + 1 / (sd * sd), wx: a.wx + x / (sd * sd) });

/** Five standard normals on a stream, one a rating, in `CHARACTER_TRAITS` order. */
export function characterDraws(seed: string, label: string): Readonly<Record<CharacterTrait, number>> {
  const rng = createRng(seed, label);
  const out = {} as Record<CharacterTrait, number>;
  for (const t of CHARACTER_TRAITS) out[t] = normal(rng);
  return out;
}

/** A man's five ratings as they are. */
export const characterOf = (p: PlayerState): CharacterRead => {
  const out = {} as Record<CharacterTrait, number>;
  for (const t of CHARACTER_TRAITS) out[t] = getAttr(p.attributes.values, attrId(t), PRIOR[t].mean);
  return out;
};

/** A team's line for a kind: the concern line moved by its GM's tolerance. */
export function gmLine(kind: CharacterKind, tolerance: number): number {
  const t = CHARACTER.tolerance;
  return CHARACTER.lines[kind] + t.reach * (tolerance - t.center) / t.center;
}

/** How far a read sits past each kind's line: the points of every kind past it, added, and the most of any kind. */
export function pastLines(r: CharacterRead, line: (k: CharacterKind) => number): { sum: number; most: number } {
  let sum = 0;
  let most = -Infinity;
  for (const k of CHARACTER_KINDS) {
    const by = concern(k, r) - line(k);
    if (by > 0) sum += by;
    if (by > most) most = by;
  }
  return { sum, most };
}

/** The character reads of draft `draft`'s class on day `at`. Pure: the same input gives the same reads. */
export function draftCharacter(input: DraftCharacterInput): DraftCharacter {
  const { draft, prospects, teams, staff, seed, rate, at } = input;
  const c = CHARACTER;
  const byId = new Map(prospects.map((p) => [String(p.bio.id), p]));
  const known = compareStamps(at, { season: draft - 1, ...c.leak.from }) >= 0;

  const truths = new Map<string, CharacterRead>();
  const truth = (p: PlayerState) => {
    const id = String(p.bio.id);
    let t = truths.get(id);
    if (!t) { t = characterOf(p); truths.set(id, t); }
    return t;
  };
  // The public's measurement, raw: the truth plus its one draw of the man.
  const publicRaws = new Map<string, CharacterRead>();
  const publicRaw = (p: PlayerState) => {
    const id = String(p.bio.id);
    let r = publicRaws.get(id);
    if (!r) {
      const z = characterDraws(seed, `character/public/${draft}/${id}`);
      const t = truth(p);
      const out = {} as Record<CharacterTrait, number>;
      for (const k of CHARACTER_TRAITS) out[k] = t[k] + c.read.public * z[k];
      r = out;
      publicRaws.set(id, r);
    }
    return r;
  };
  const estimate = (p: PlayerState, more: (t: CharacterTrait, a: Estimate) => Estimate): CharacterRead => {
    const raw = publicRaw(p);
    const out = {} as Record<CharacterTrait, number>;
    for (const t of CHARACTER_TRAITS) {
      const a = more(t, measured(priorEstimate(t), raw[t], c.read.public));
      out[t] = a.wx / a.w;
    }
    return out;
  };
  const publicBefore = new Map<string, CharacterRead>();
  const publicPre = (p: PlayerState) => {
    const id = String(p.bio.id);
    let r = publicBefore.get(id);
    if (!r) { r = estimate(p, (_t, a) => a); publicBefore.set(id, r); }
    return r;
  };

  // Each team's director: his read of people, and his list of the class for the combine's interviews.
  const accuracy = new Map(teams.map((t) => [String(t), readAccuracyOf(t, staff)]));
  const lists = new Map<string, ReadonlySet<string>>();
  const interviewed = (team: TeamId): ReadonlySet<string> => {
    const key = String(team);
    let set = lists.get(key);
    if (set) return set;
    // The director's list: the board's own draw of each man (`boardError`), on his eye for talent.
    const eye = directorEye(team, staff);
    const graded = prospects.map((p) => ({ p, g: rate(p) + boardError(team, p.bio.id, eye, seed, draft) }))
      .sort((a, b) => b.g - a.g || String(a.p.bio.id).localeCompare(String(b.p.bio.id)));
    const pool = graded.slice(0, c.interviewPool).map((x) => x.p);
    const question = (p: PlayerState) => CHARACTER_KINDS.some((k) => concern(k, publicPre(p)) >= c.lines[k] - c.question);
    const order = [...pool.filter(question), ...pool.filter((p) => !question(p))];
    set = new Set(order.slice(0, c.interviews).map((p) => String(p.bio.id)));
    lists.set(key, set);
    return set;
  };
  const ownSd = (team: TeamId, p: PlayerState) => {
    const base = scoutsError(accuracy.get(String(team)) ?? 50);
    return interviewed(team).has(String(p.bio.id)) ? base * c.read.interview : base;
  };
  const ownRaw = (team: TeamId, p: PlayerState): CharacterRead => {
    const z = characterDraws(seed, `character/${draft}/${String(team)}/${String(p.bio.id)}`);
    const t = truth(p);
    const sd = ownSd(team, p);
    const out = {} as Record<CharacterTrait, number>;
    for (const k of CHARACTER_TRAITS) out[k] = t[k] + sd * z[k];
    return out;
  };
  const teamPre = (team: TeamId, p: PlayerState): CharacterRead => {
    const own = ownRaw(team, p);
    const sd = ownSd(team, p);
    return estimate(p, (t, a) => measured(a, own[t], sd));
  };

  // The leaks, decided on the reads before any leak, the public's top first.
  const leaks: CharacterLeak[] = [];
  if (known) {
    const marked = consensusMarked(consensusBoard(prospects, rate, seed, draft), byId, (p) => publicPre(p));
    const top = [...prospects].sort((a, b) => marked.get(b.bio.id)! - marked.get(a.bio.id)! || String(a.bio.id).localeCompare(String(b.bio.id)))
      .slice(0, c.leak.within);
    for (const p of top) {
      const pub = publicPre(p);
      for (const kind of CHARACTER_KINDS) {
        if (concern(kind, pub) >= c.lines[kind]) continue; // the public already sees it: nothing to leak
        const flagging = teams.filter((t) => concern(kind, teamPre(t, p)) >= c.lines[kind]);
        if (flagging.length === 0) continue;
        const rng = createRng(seed, `character/leak/${draft}/${String(p.bio.id)}/${kind}`);
        if (rng.next() >= 1 - (1 - c.leak.perTeam) ** flagging.length) continue;
        const by = flagging[Math.min(flagging.length - 1, Math.floor(rng.next() * flagging.length))]!;
        const own = ownRaw(by, p);
        const read: Partial<Record<CharacterTrait, number>> = {};
        for (const t of KIND_TRAITS[kind]) read[t] = own[t];
        leaks.push({ player: p.bio.id, kind, by, read, sd: ownSd(by, p) });
      }
    }
  }
  const leaksOf = new Map<string, CharacterLeak[]>();
  for (const l of leaks) leaksOf.set(String(l.player), [...(leaksOf.get(String(l.player)) ?? []), l]);
  // A leak's measurements of a man, each leaker's once a rating, leaving out `but`'s own (it holds it already).
  const withLeaks = (p: PlayerState, but?: TeamId) => (t: CharacterTrait, a: Estimate): Estimate => {
    let out = a;
    const seen = new Set<string>();
    for (const l of leaksOf.get(String(p.bio.id)) ?? []) {
      const x = l.read[t];
      if (x === undefined || l.by === but || seen.has(String(l.by))) continue;
      seen.add(String(l.by));
      out = measured(out, x, l.sd);
    }
    return out;
  };

  const publicAfter = new Map<string, CharacterRead>();
  const publicRead = (p: PlayerState) => {
    const id = String(p.bio.id);
    let r = publicAfter.get(id);
    if (!r) { r = leaksOf.has(id) ? estimate(p, withLeaks(p)) : publicPre(p); publicAfter.set(id, r); }
    return r;
  };
  const teamReads = new Map<string, Map<string, CharacterRead>>();
  const teamRead = (team: TeamId, p: PlayerState) => {
    let m = teamReads.get(String(team));
    if (!m) { m = new Map(); teamReads.set(String(team), m); }
    const id = String(p.bio.id);
    let r = m.get(id);
    if (!r) {
      const own = ownRaw(team, p);
      const sd = ownSd(team, p);
      const more = withLeaks(p, team);
      r = estimate(p, (t, a) => more(t, measured(a, own[t], sd)));
      m.set(id, r);
    }
    return r;
  };
  const tolerance = new Map(teams.map((t) => [String(t), tolerancesOf(gmOf(t, staff), seed)]));
  const markdown = (team: TeamId, p: PlayerState): number | "OFF" => {
    const tol = tolerance.get(String(team)) ?? MIDDLE;
    const { sum, most } = pastLines(teamRead(team, p), (k) => gmLine(k, tol[k]));
    return most >= c.off ? "OFF" : c.mark * sum;
  };
  const publicMarkdown = (p: PlayerState) => c.mark * pastLines(publicRead(p), (k) => c.lines[k]).sum;

  return {
    leaks,
    leaked: new Set(leaks.map((l) => String(l.player))),
    publicRead,
    teamRead,
    interviewed,
    flags: (team, p, kind) => concern(kind, teamRead(team, p)) >= c.lines[kind],
    markdown,
    board: (team, board) => new Map([...board].map(([id, g]) => {
      const p = byId.get(String(id));
      if (!p) return [id, g];
      const m = markdown(team, p);
      return [id, m === "OFF" ? OFF_BOARD : g - m];
    })),
    publicMarkdown,
    consensus: (board) => consensusMarked(board, byId, publicRead),
  };
}

/**
 * The public's board marked from its read: each man down by the middle GM's line (`CHARACTER.mark` grade
 * points a point), never off. The board's numbers are worth (`consensusBoard`, ADR-086 §18), so the grade
 * points are weighed by his position's value: the same as marking his public grade before it is weighed.
 */
function consensusMarked(board: Board, byId: ReadonlyMap<string, PlayerState>, read: (p: PlayerState) => CharacterRead): Board {
  return new Map([...board].map(([id, worth]) => {
    const p = byId.get(String(id));
    return [id, p ? worth - POSITION_VALUE[p.bio.position] * CHARACTER.mark * pastLines(read(p), (k) => CHARACTER.lines[k]).sum : worth];
  }));
}
