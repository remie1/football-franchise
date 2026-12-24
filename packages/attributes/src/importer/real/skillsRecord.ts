/**
 * THE SKILL MEASURES (ADR-088 R7): what the free per-player tracking, charting and play-by-play say about single
 * skills the importer's first pass leaves to the made-up league's dice.
 *
 * The first pass (`rate.ts`, `tracking.ts`) sets each man's level well from his pay, draft slot, playing time and
 * depth chart, but only eleven measures reach single ratings, so a man's particular strengths are mostly drawn.
 * This reads eight more, each over last season and this one so far (regular season only):
 *
 *   QB          the longest throws in the air (NGS: his three longest weekly maxima)   -> armStrength
 *   EDGE, IDL   pressures per defensive snap (PFR charting, snap counts)               -> passRush, firstStep
 *   LB, S, CB   pressures per blitz (PFR charting)                                     -> passRush
 *   CB, S, LB   passes defended and interceptions per target (play-by-play, PFR)       -> ballSkills
 *   every man   flags per offensive or defensive snap, temper flags left out (they     -> discipline
 *               lean volatility, ADR-102), kickers, punters and snappers left out
 *   K           field goals made over the league's rate at each distance               -> kickAccuracy
 *   K           kickoff distance                                                       -> kickPower
 *   P           gross punt distance                                                    -> puntPower
 *
 * How a measure moves a rating (`resortSkills`): inside each rating group, the men the measure has enough of are
 * ordered by it (a normal score, shrunk toward average by sample size), and the group's own values of that rating,
 * among those same men, are handed back out in that order. Each man then moves part of the way from his value to
 * the one his place earns: `trust x n / (n + k)`. So the league's spread of the rating is kept (the absolute
 * scale, ADR-079), a man with no sample keeps his value, and a backup's ten snaps say little. `trust` is below 1
 * where the measure also carries the scheme or the team (the longest throws need deep calls; pressures need a
 * plan that rushes him).
 *
 * Release, decision making, poise, speed and the linemen's skills have no free measure that is the player's
 * own (time to throw, interception rate and sacks per pressure were tried and follow the scheme and the line,
 * ADR-088 R7), so they stay as drawn, or take a named fix from the override list (`skillsCommand.ts`).
 */
import { clampRating, type Position } from "@ff/contracts";
import { TEMPER_FLAGS } from "./personalityRecord.js";
import { RATING_GROUP } from "./rate.js";

/** Seasons read: last season and this one so far. */
export const SKILLS_SEASONS = 2;

export type SkillMeasureId = "armStrength" | "rushRate" | "blitzRate" | "ballSkills" | "discipline" | "fieldGoals" | "kickoffs" | "punts";

export interface SkillMeasure {
  /** Rating groups (`RATING_GROUP`) the measure orders, each on its own. */
  readonly groups: readonly string[];
  /** The ratings it moves. */
  readonly attrs: readonly string[];
  /** The sample below which a man is not ordered, and the sample at which he counts half. */
  readonly minVolume: number;
  readonly k: number;
  /** How far the measure is the man's own, not his scheme's or team's (0 to 1). */
  readonly trust: number;
  /** What the sample counts, for the printout. */
  readonly volume: string;
}

/** CHOSEN (ADR-088 R7, provenance NONE): sample floors, half-weights and trust, checked against ESPN's list. */
export const SKILL_MEASURES: Readonly<Record<SkillMeasureId, SkillMeasure>> = {
  armStrength: { groups: ["QB"], attrs: ["armStrength"], minVolume: 20, k: 60, trust: 0.5, volume: "attempts" },
  rushRate: { groups: ["EDGE", "IDL"], attrs: ["passRush", "firstStep"], minVolume: 150, k: 300, trust: 0.8, volume: "defensive snaps" },
  blitzRate: { groups: ["LB", "S", "CB"], attrs: ["passRush"], minVolume: 15, k: 30, trust: 0.5, volume: "blitzes" },
  ballSkills: { groups: ["CB", "S", "LB"], attrs: ["ballSkills"], minVolume: 20, k: 50, trust: 0.7, volume: "targets" },
  discipline: { groups: ["QB", "RB", "WR", "TE", "OT", "IOL", "EDGE", "IDL", "LB", "CB", "S"], attrs: ["discipline"], minVolume: 200, k: 500, trust: 0.6, volume: "snaps" },
  fieldGoals: { groups: ["K"], attrs: ["kickAccuracy"], minVolume: 10, k: 25, trust: 0.8, volume: "field goal tries" },
  kickoffs: { groups: ["K"], attrs: ["kickPower"], minVolume: 15, k: 30, trust: 0.8, volume: "kickoffs" },
  punts: { groups: ["P"], attrs: ["puntPower"], minVolume: 20, k: 40, trust: 0.8, volume: "punts" },
};

/** Longest-throw measure: the mean of his this many longest weekly maxima. */
export const LONGEST_THROWS = 3;
/** Field goal distances are binned in this many yards (the last bin holds everything past 60). */
export const FG_BIN_YARDS = 5;
const FG_LAST_BIN = 12;

/** One play, as nflverse's play-by-play gives it (the columns read). */
export interface SkillPlayRow {
  readonly season: number | null;
  readonly season_type: string | null;
  readonly interception: number | null;
  readonly interception_player_id: string | null;
  readonly pass_defense_1_player_id: string | null;
  readonly pass_defense_2_player_id: string | null;
  readonly penalty: number | null;
  readonly penalty_player_id: string | null;
  readonly penalty_type: string | null;
  readonly field_goal_attempt: number | null;
  readonly field_goal_result: string | null;
  readonly kickoff_attempt: number | null;
  readonly punt_attempt: number | null;
  readonly punt_blocked: number | null;
  readonly kick_distance: number | null;
  readonly kicker_player_id: string | null;
  readonly punter_player_id: string | null;
}

/** One passer's week, as Next Gen Stats gives it (week 0 is the season's line, not read). */
export interface SkillNgsPassRow {
  readonly season: number | null;
  readonly season_type: string | null;
  readonly week: number | null;
  readonly player_gsis_id: string | null;
  readonly attempts: number | null;
  readonly max_air_distance: number | null;
}

/** One defender's season, as PFR's advanced charting gives it. */
export interface SkillDefRow {
  readonly season: number | null;
  readonly pfr_id: string | null;
  readonly tgt: number | null;
  readonly bltz: number | null;
  readonly prss: number | null;
}

/** One man's game, as the snap counts give it. */
export interface SkillSnapRow {
  readonly season: number | null;
  readonly game_type: string | null;
  readonly pfr_player_id: string | null;
  readonly offense_snaps: number | null;
  readonly defense_snaps: number | null;
}

/** The players list's join from gsis to pfr ids. */
export interface SkillPlayerRow {
  readonly gsis_id: string | null;
  readonly pfr_id: string | null;
}

export const SKILL_PLAY_COLUMNS: readonly (keyof SkillPlayRow)[] = [
  "season", "season_type", "interception", "interception_player_id", "pass_defense_1_player_id", "pass_defense_2_player_id",
  "penalty", "penalty_player_id", "penalty_type", "field_goal_attempt", "field_goal_result", "kickoff_attempt", "punt_attempt",
  "punt_blocked", "kick_distance", "kicker_player_id", "punter_player_id",
];
export const SKILL_NGS_PASS_COLUMNS: readonly (keyof SkillNgsPassRow)[] = ["season", "season_type", "week", "player_gsis_id", "attempts", "max_air_distance"];
export const SKILL_DEF_COLUMNS: readonly (keyof SkillDefRow)[] = ["season", "pfr_id", "tgt", "bltz", "prss"];
export const SKILL_SNAP_COLUMNS: readonly (keyof SkillSnapRow)[] = ["season", "game_type", "pfr_player_id", "offense_snaps", "defense_snaps"];
export const SKILL_PLAYER_COLUMNS: readonly (keyof SkillPlayerRow)[] = ["gsis_id", "pfr_id"];

/** One measure of one man: the rate, higher better, and its sample. */
export interface SkillReading {
  readonly score: number;
  readonly volume: number;
}

export interface SkillReadInput {
  /** The seasons read (`SKILLS_SEASONS` up to the file's). */
  readonly seasons: readonly number[];
  readonly plays: Iterable<SkillPlayRow>;
  readonly ngsPass: Iterable<SkillNgsPassRow>;
  readonly def: Iterable<SkillDefRow>;
  readonly snaps: Iterable<SkillSnapRow>;
  readonly players: Iterable<SkillPlayerRow>;
  /** Stand-in id to gsis id, for the file's men. */
  readonly standIns: ReadonlyMap<string, string>;
}

const REGULAR = "REG";
const isNum = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);

/** Each man's readings by measure (stand-in id, measure, reading), before any sample floor. */
export function skillReadings(input: SkillReadInput): Map<string, Map<SkillMeasureId, SkillReading>> {
  const seasons = new Set(input.seasons);
  const inWindow = (season: number | null, type: string | null) => season !== null && seasons.has(season) && type === REGULAR;
  const temper = new Set(TEMPER_FLAGS);
  type Tally = {
    maxes: number[]; attempts: number; pd: number; ints: number; flags: number; fg: [number, number][];
    koYards: number; ko: number; puntYards: number; punts: number; tgt: number; bltz: number; prss: number; offSnaps: number; defSnaps: number;
  };
  const tallies = new Map<string, Tally>();
  const tally = (gsis: string): Tally => {
    let t = tallies.get(gsis);
    if (t === undefined) {
      t = { maxes: [], attempts: 0, pd: 0, ints: 0, flags: 0, fg: [], koYards: 0, ko: 0, puntYards: 0, punts: 0, tgt: 0, bltz: 0, prss: 0, offSnaps: 0, defSnaps: 0 };
      tallies.set(gsis, t);
    }
    return t;
  };
  for (const p of input.plays) {
    if (!inWindow(p.season, p.season_type)) continue;
    for (const id of [p.pass_defense_1_player_id, p.pass_defense_2_player_id]) if (id !== null) tally(id).pd++;
    if (p.interception === 1 && p.interception_player_id !== null) tally(p.interception_player_id).ints++;
    if (p.penalty === 1 && p.penalty_player_id !== null && !temper.has(p.penalty_type ?? "")) tally(p.penalty_player_id).flags++;
    if (p.field_goal_attempt === 1 && p.kicker_player_id !== null && isNum(p.kick_distance)) {
      tally(p.kicker_player_id).fg.push([p.kick_distance, p.field_goal_result === "made" ? 1 : 0]);
    }
    if (p.kickoff_attempt === 1 && p.kicker_player_id !== null && isNum(p.kick_distance)) {
      const t = tally(p.kicker_player_id);
      t.ko++;
      t.koYards += p.kick_distance;
    }
    if (p.punt_attempt === 1 && p.punt_blocked !== 1 && p.punter_player_id !== null && isNum(p.kick_distance)) {
      const t = tally(p.punter_player_id);
      t.punts++;
      t.puntYards += p.kick_distance;
    }
  }
  for (const r of input.ngsPass) {
    if (!inWindow(r.season, r.season_type) || !isNum(r.week) || r.week <= 0 || r.player_gsis_id === null) continue;
    const t = tally(r.player_gsis_id);
    if (isNum(r.max_air_distance)) t.maxes.push(r.max_air_distance);
    t.attempts += r.attempts ?? 0;
  }
  const gsisOfPfr = new Map<string, string>();
  for (const p of input.players) if (p.gsis_id !== null && p.pfr_id !== null) gsisOfPfr.set(p.pfr_id, p.gsis_id);
  for (const r of input.def) {
    if (r.season === null || !seasons.has(r.season) || r.pfr_id === null) continue;
    const gsis = gsisOfPfr.get(r.pfr_id);
    if (gsis === undefined) continue;
    const t = tally(gsis);
    t.tgt += r.tgt ?? 0;
    t.bltz += r.bltz ?? 0;
    t.prss += r.prss ?? 0;
  }
  for (const r of input.snaps) {
    if (!inWindow(r.season, r.game_type) || r.pfr_player_id === null) continue;
    const gsis = gsisOfPfr.get(r.pfr_player_id);
    if (gsis === undefined) continue;
    const t = tally(gsis);
    t.offSnaps += r.offense_snaps ?? 0;
    t.defSnaps += r.defense_snaps ?? 0;
  }

  // The league's make rate at each distance, from every kick read (the file's men or not).
  const bins = new Map<number, [number, number]>();
  const binOf = (yards: number) => Math.min(Math.floor(yards / FG_BIN_YARDS), FG_LAST_BIN);
  for (const t of tallies.values()) for (const [yards, made] of t.fg) {
    const b = bins.get(binOf(yards)) ?? [0, 0];
    bins.set(binOf(yards), [b[0] + made, b[1] + 1]);
  }
  const rate = (yards: number) => { const b = bins.get(binOf(yards))!; return b[0] / b[1]; };

  const out = new Map<string, Map<SkillMeasureId, SkillReading>>();
  for (const [id, gsis] of input.standIns) {
    const t = tallies.get(gsis);
    if (t === undefined) continue;
    const m = new Map<SkillMeasureId, SkillReading>();
    if (t.maxes.length > 0) {
      const top = [...t.maxes].sort((a, b) => b - a).slice(0, LONGEST_THROWS);
      m.set("armStrength", { score: top.reduce((a, b) => a + b, 0) / top.length, volume: t.attempts });
    }
    if (t.defSnaps > 0) m.set("rushRate", { score: t.prss / t.defSnaps, volume: t.defSnaps });
    if (t.bltz > 0) m.set("blitzRate", { score: t.prss / t.bltz, volume: t.bltz });
    if (t.tgt > 0) m.set("ballSkills", { score: (t.pd + t.ints) / t.tgt, volume: t.tgt });
    const snaps = t.offSnaps + t.defSnaps;
    if (snaps > 0) m.set("discipline", { score: -t.flags / snaps, volume: snaps });
    if (t.fg.length > 0) m.set("fieldGoals", { score: t.fg.reduce((a, [y, made]) => a + made - rate(y), 0) / t.fg.length, volume: t.fg.length });
    if (t.ko > 0) m.set("kickoffs", { score: t.koYards / t.ko, volume: t.ko });
    if (t.punts > 0) m.set("punts", { score: t.puntYards / t.punts, volume: t.punts });
    if (m.size > 0) out.set(id, m);
  }
  return out;
}

/** One man, as the re-sort reads him: his rating group and his ratings before this step. */
export interface SkillMan {
  readonly id: string;
  readonly position: Position;
  readonly values: Readonly<Record<string, number>>;
}

export interface SkillMoveCount {
  readonly measure: SkillMeasureId;
  readonly group: string;
  readonly attr: string;
  /** Men ordered (at or past the sample floor), men whose value changed, and the mean and largest change. */
  readonly ordered: number;
  readonly moved: number;
  readonly meanMove: number;
  readonly maxMove: number;
}

/**
 * Every man's ratings after the measures (the module's header): a map by stand-in id of the ratings that changed,
 * to their new values, and the counts by measure, group and rating. Ties in a measure are ordered by stand-in id,
 * so the result does not hang on the order the men come in.
 */
export function resortSkills(men: readonly SkillMan[], readings: ReadonlyMap<string, ReadonlyMap<SkillMeasureId, SkillReading>>): {
  readonly changed: Map<string, Record<string, number>>;
  readonly counts: SkillMoveCount[];
} {
  const changed = new Map<string, Record<string, number>>();
  const counts: SkillMoveCount[] = [];
  const byGroup = new Map<string, SkillMan[]>();
  for (const m of men) {
    const g = RATING_GROUP[m.position];
    byGroup.set(g, [...(byGroup.get(g) ?? []), m]);
  }
  for (const [measure, def] of Object.entries(SKILL_MEASURES) as [SkillMeasureId, SkillMeasure][]) {
    for (const group of def.groups) {
      const rows: { man: SkillMan; score: number; volume: number }[] = [];
      for (const man of byGroup.get(group) ?? []) {
        const r = readings.get(man.id)?.get(measure);
        if (r !== undefined && r.volume >= def.minVolume && Number.isFinite(r.score)) rows.push({ man, ...r });
      }
      if (rows.length < 2) continue;
      const mean = rows.reduce((a, r) => a + r.score, 0) / rows.length;
      const sd = Math.sqrt(rows.reduce((a, r) => a + (r.score - mean) ** 2, 0) / rows.length) || 1;
      const scored = rows.map((r) => {
        const weight = r.volume / (r.volume + def.k);
        return { man: r.man, shrunk: ((r.score - mean) / sd) * weight, pull: def.trust * weight };
      }).sort((a, b) => b.shrunk - a.shrunk || (a.man.id < b.man.id ? -1 : a.man.id > b.man.id ? 1 : 0));
      for (const attr of def.attrs) {
        const valueOf = (man: SkillMan) => {
          const v = man.values[attr];
          if (typeof v !== "number") throw new Error(`a man has no ${attr} (${man.id}); nothing written`);
          return v;
        };
        const pool = scored.map((s) => valueOf(s.man)).sort((a, b) => b - a);
        let moved = 0, total = 0, max = 0;
        scored.forEach((s, j) => {
          const from = valueOf(s.man);
          const to = clampRating(Math.round(from + s.pull * (pool[j]! - from)));
          if (to === from) return;
          const row = changed.get(s.man.id) ?? {};
          row[attr] = to;
          changed.set(s.man.id, row);
          moved++;
          total += Math.abs(to - from);
          max = Math.max(max, Math.abs(to - from));
        });
        counts.push({ measure, group, attr, ordered: scored.length, moved, meanMove: moved === 0 ? 0 : total / moved, maxMove: max });
      }
    }
  }
  return { changed, counts };
}
