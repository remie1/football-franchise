/**
 * THE STAND-INS' PUBLIC FOOTBALL RECORD, READ FOR THEIR PERSONALITY (ADR-102 §4.2, step 2; Q2 a).
 *
 * A stand-in's sheet is rolled as a made-up man's (`rollSheet`, on his own `attributes:real:rate/<id>` stream),
 * then leaned by what his public football record shows. Only this module and `personalityCommand.ts` read the
 * record (Charter rule 7); what leaves them is each man's leaned volatility and need weights, never the record:
 *
 * - **Temper** (volatility up, the top 5% only): his unsportsmanlike conduct, taunting and unnecessary roughness
 *   flags (nflverse play-by-play, `penalty_player_id`, every game type) per 1,000 snaps (offense, defense and
 *   special teams, every game type) over the `PERSONALITY_SEASONS` complete seasons before the file's season.
 *   Men with fewer than `TEMPER.minSnaps` snaps are not ranked. A man ranked in the top 5% with at least
 *   `TEMPER.minFlags` flags gets `TEMPER.by.hot` volatility; in the top 1%, `TEMPER.by.hottest`.
 * - **Loyalty down**: a good player (stored talent standing at least `LOYALTY.goodTalent`) whose deals name at
 *   least `LOYALTY.manyTeams` teams, at most `LOYALTY.seasonsPerTeam` credited seasons a team.
 * - **Loyalty up**: he stayed through two deals with the team that drafted him (his first deal after the draft
 *   year of two years or more is with that team, no other team's deal before it), or he re-signed early with
 *   his own team (a deal of two years or more with the team of the deal he was on, signed before that deal's
 *   last season was over). A man with both an up and a down keeps his rolled loyalty.
 * - **Money up**: he left as a free agent for the biggest deal: a new team's deal, signed after his last deal
 *   ran out, his best yearly average so far, at least `MONEY.capShare` of the cap and `MONEY.jump` times the
 *   deal before it.
 *
 * A lean is a nudge of the roll (personality is hidden; the record is noisy), never a copy of a real man: a
 * need moves `NEED_LEAN` (kept 0 to 2), volatility moves `TEMPER.by` points (kept 1 to 99). Every number here
 * is CHOSEN (ADR-102 §14, step 2), not fitted. Not read: holdouts and trade requests (no free table lists
 * them, the owner's Q9 a), off-field reports, health.
 */
import { OTC_TEAM } from "./contracts.js";

/** The temper flags (nflverse `penalty_type`, as written there). */
export const TEMPER_FLAGS: readonly string[] = ["Unsportsmanlike Conduct", "Taunting", "Unnecessary Roughness"];

/** The temper lean's sizes (CHOSEN, ADR-102 §14). */
export const TEMPER = {
  /** Men with fewer snaps over the seasons read are not ranked. */
  minSnaps: 1000,
  /** A ranked man needs at least this many flags to be leaned at all. */
  minFlags: 3,
  /** The shares of ranked men leaned, by their flags per 1,000 snaps. */
  top: { hot: 0.05, hottest: 0.01 },
  /** Volatility points added. */
  by: { hot: 10, hottest: 20 },
} as const;

/** The loyalty leans' sizes (CHOSEN, ADR-102 §14). */
export const LOYALTY = {
  /** "A good player": his stored talent standing (`provenance.ratings[id].talent`, median 0) at least this. */
  goodTalent: 0.5,
  /** "Changed teams often": at least this many teams on his deals... */
  manyTeams: 3,
  /** ...and at most this many credited seasons a team. */
  seasonsPerTeam: 3,
  /** A second deal (or an early extension) is this many years or more: a one-year tag or minimum is not one. */
  dealYears: 2,
} as const;

/** The money lean's sizes (CHOSEN, ADR-102 §14). */
export const MONEY = {
  /** The new deal's yearly average, as a share of the cap, at least this (a starter's deal). */
  capShare: 0.03,
  /** And at least this many times the yearly average of the deal before it. */
  jump: 1.5,
} as const;

/** How far a lean moves a need weight (CHOSEN, ADR-102 §14): half the way from typical (1) to a top need. */
export const NEED_LEAN = 0.5;

/** One play's foul, as the play-by-play gives it. */
export interface PersonalityPlayRow {
  readonly penalty: number | null;
  readonly penalty_player_id: string | null;
  readonly penalty_type: string | null;
}

/** One man's snaps in one game, as nflverse's snap counts give them. */
export interface PersonalitySnapRow {
  readonly pfr_player_id: string | null;
  readonly offense_snaps: number | null;
  readonly defense_snaps: number | null;
  readonly st_snaps: number | null;
}

/** The players list's join from gsis to pfr ids. */
export interface PersonalityPlayerRow {
  readonly gsis_id: string | null;
  readonly pfr_id: string | null;
}

/** One deal, as OverTheCap's contract history gives it (the dated table `standin-contracts` reads). */
export interface PersonalityContractRow {
  readonly gsis_id: string | null;
  readonly team: string | null;
  readonly year_signed: number | null;
  readonly years: number | null;
  readonly apy: number | null;
  readonly apy_cap_pct: number | null;
  readonly draft_year: number | null;
  readonly draft_team: string | null;
}

export const PLAY_COLUMNS: readonly (keyof PersonalityPlayRow)[] = ["penalty", "penalty_player_id", "penalty_type"];
export const SNAP_COLUMNS: readonly (keyof PersonalitySnapRow)[] = ["pfr_player_id", "offense_snaps", "defense_snaps", "st_snaps"];
export const PLAYER_COLUMNS: readonly (keyof PersonalityPlayerRow)[] = ["gsis_id", "pfr_id"];
export const DEAL_COLUMNS: readonly (keyof PersonalityContractRow)[] = [
  "gsis_id", "team", "year_signed", "years", "apy", "apy_cap_pct", "draft_year", "draft_team",
];

/**
 * A deal's team codes: a nickname (OverTheCap's) as its nflverse code; a deal that moved in a trade, written
 * as codes joined by "/", as each code (OverTheCap's `LAR` as nflverse's `LA`). None for a blank team.
 */
export function teamCodes(team: string | null): string[] {
  if (team === null || team === "") return [];
  const code = OTC_TEAM[team];
  if (code !== undefined) return [code];
  return team.split("/").filter((t) => t !== "").map((t) => (t === "LAR" ? "LA" : t));
}

/** The temper read: each leaned man's volatility points, and counts. */
export interface TemperRead {
  /** By stand-in id: the points added (`TEMPER.by.hot` or `.hottest`). */
  readonly by: ReadonlyMap<string, number>;
  readonly counts: {
    /** The temper flags credited to the file's men over the seasons read. */
    readonly flags: number;
    /** The file's men with at least `TEMPER.minSnaps` snaps, ranked. */
    readonly ranked: number;
    /** The ranked men at or above the top 5% mark, and how many of them had too few flags. */
    readonly topFive: number;
    readonly topFiveFewFlags: number;
    readonly hot: number;
    readonly hottest: number;
    /** The file's men with no pfr id in the players list (no snaps can be joined). */
    readonly noPfr: number;
  };
}

/** ADR-102 §4.2's temper read over the file's men (`standIns`: stand-in id to gsis id). */
export function temperRead(input: {
  readonly plays: Iterable<PersonalityPlayRow>;
  readonly snaps: Iterable<PersonalitySnapRow>;
  readonly players: Iterable<PersonalityPlayerRow>;
  readonly standIns: ReadonlyMap<string, string>;
}): TemperRead {
  const temper = new Set(TEMPER_FLAGS);
  const flagsOf = new Map<string, number>();
  for (const r of input.plays) {
    if (r.penalty !== 1 || r.penalty_player_id === null || r.penalty_type === null || !temper.has(r.penalty_type)) continue;
    flagsOf.set(r.penalty_player_id, (flagsOf.get(r.penalty_player_id) ?? 0) + 1);
  }
  const snapsOf = new Map<string, number>();
  for (const s of input.snaps) {
    if (s.pfr_player_id === null) continue;
    snapsOf.set(s.pfr_player_id, (snapsOf.get(s.pfr_player_id) ?? 0) + (s.offense_snaps ?? 0) + (s.defense_snaps ?? 0) + (s.st_snaps ?? 0));
  }
  const pfrOf = new Map<string, string>();
  for (const p of input.players) if (p.gsis_id !== null && p.pfr_id !== null) pfrOf.set(p.gsis_id, p.pfr_id);

  let flags = 0;
  let noPfr = 0;
  const men: { id: string; flags: number; rate: number }[] = [];
  for (const [id, gsis] of input.standIns) {
    const f = flagsOf.get(gsis) ?? 0;
    flags += f;
    const pfr = pfrOf.get(gsis);
    if (pfr === undefined) {
      noPfr++;
      continue;
    }
    const snaps = snapsOf.get(pfr) ?? 0;
    if (snaps >= TEMPER.minSnaps) men.push({ id, flags: f, rate: (1000 * f) / snaps });
  }
  // The marks are the rates of the men at the 5% and 1% places; every man at or above a mark is in (ties too).
  const rates = men.map((m) => m.rate).sort((a, b) => b - a);
  const mark = (share: number) => (rates.length === 0 ? Infinity : rates[Math.max(0, Math.ceil(share * rates.length) - 1)]!);
  const hotMark = Math.max(mark(TEMPER.top.hot), Number.MIN_VALUE);
  const hottestMark = Math.max(mark(TEMPER.top.hottest), Number.MIN_VALUE);
  const by = new Map<string, number>();
  let topFive = 0;
  let topFiveFewFlags = 0;
  let hot = 0;
  let hottest = 0;
  for (const m of [...men].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    if (m.rate < hotMark) continue;
    topFive++;
    if (m.flags < TEMPER.minFlags) {
      topFiveFewFlags++;
      continue;
    }
    if (m.rate >= hottestMark) {
      by.set(m.id, TEMPER.by.hottest);
      hottest++;
    } else {
      by.set(m.id, TEMPER.by.hot);
      hot++;
    }
  }
  return { by, counts: { flags, ranked: men.length, topFive, topFiveFewFlags, hot, hottest, noPfr } };
}

/** One man's need leans from his deals. */
export interface NeedLean {
  readonly loyalty?: "up" | "down";
  readonly money?: "up";
}

/** The contracts read: each leaned man's need leans, and counts. */
export interface ContractsRead {
  /** By stand-in id, only men with a lean. */
  readonly leans: ReadonlyMap<string, NeedLean>;
  readonly counts: {
    /** The file's men with no deal in the table. */
    readonly noDeals: number;
    readonly loyaltyDown: number;
    /** Up by staying through two deals with his drafting team, by an early extension, and either. */
    readonly stayedWithDraftTeam: number;
    readonly extendedEarly: number;
    readonly loyaltyUp: number;
    /** Men with both an up and a down, who keep their rolled loyalty. */
    readonly loyaltyBoth: number;
    readonly moneyUp: number;
  };
}

/** A deal read: its year signed known (a blank or zero year is left out). */
interface Deal {
  readonly teams: readonly string[];
  readonly signed: number;
  readonly years: number;
  /** The last season it covers. */
  readonly end: number;
  readonly apy: number;
  readonly capShare: number;
}

/** The deal he was on when `d` was signed: the latest signed in an earlier year (ties: the one that runs longest). */
function dealBefore(deals: readonly Deal[], d: Deal): Deal | undefined {
  let best: Deal | undefined;
  for (const x of deals) {
    if (x.signed >= d.signed) continue;
    if (best === undefined || x.signed > best.signed || (x.signed === best.signed && x.end > best.end)) best = x;
  }
  return best;
}

/** ADR-102 §4.2's contract reads over the file's men (`standIns`: stand-in id to gsis id). */
export function contractsRead(input: {
  readonly rows: Iterable<PersonalityContractRow>;
  readonly standIns: ReadonlyMap<string, string>;
  /** His stored talent standing (`provenance.ratings[id].talent`). */
  readonly talentOf: (id: string) => number;
  /** His credited seasons (`bio.creditedSeasons`). */
  readonly seasonsOf: (id: string) => number;
}): ContractsRead {
  const rowsOf = new Map<string, PersonalityContractRow[]>();
  for (const r of input.rows) {
    if (r.gsis_id === null) continue;
    const list = rowsOf.get(r.gsis_id);
    if (list === undefined) rowsOf.set(r.gsis_id, [r]);
    else list.push(r);
  }
  const leans = new Map<string, NeedLean>();
  let noDeals = 0, loyaltyDown = 0, stayedWithDraftTeam = 0, extendedEarly = 0, loyaltyUp = 0, loyaltyBoth = 0, moneyUp = 0;
  for (const [id, gsis] of [...input.standIns].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const rows = rowsOf.get(gsis) ?? [];
    const deals: Deal[] = rows
      .filter((r) => r.year_signed !== null && r.year_signed > 0)
      .map((r) => {
        const years = Math.max(1, r.years ?? 1);
        return {
          teams: teamCodes(r.team), signed: r.year_signed!, years, end: r.year_signed! + years - 1,
          apy: r.apy ?? 0, capShare: r.apy_cap_pct ?? 0,
        };
      })
      .sort((a, b) => a.signed - b.signed || b.years - a.years);
    if (deals.length === 0) {
      noDeals++;
      continue;
    }
    // Loyalty down: a good player who changed teams often.
    const teams = new Set(deals.flatMap((d) => d.teams));
    const down = input.talentOf(id) >= LOYALTY.goodTalent && teams.size >= LOYALTY.manyTeams
      && input.seasonsOf(id) <= LOYALTY.seasonsPerTeam * teams.size;

    // Loyalty up, one: his first deal after the draft year of two years or more is with his drafting team.
    const drafted = rows.find((r) => r.draft_year !== null && r.draft_year > 0 && teamCodes(r.draft_team).length === 1);
    let stayed = false;
    if (drafted !== undefined) {
      const draftTeam = teamCodes(drafted.draft_team)[0]!;
      for (const d of deals) {
        if (d.signed <= drafted.draft_year!) continue;
        if (d.teams.length !== 1 || d.teams[0] !== draftTeam) break;
        if (d.years >= LOYALTY.dealYears) {
          stayed = true;
          break;
        }
      }
    }
    // Loyalty up, two, and money up: each deal against the one he was on.
    let early = false;
    let money = false;
    for (const d of deals) {
      const prev = dealBefore(deals, d);
      if (prev === undefined) continue;
      const sameTeam = d.teams.length === 1 && prev.teams[prev.teams.length - 1] === d.teams[0];
      if (sameTeam && d.years >= LOYALTY.dealYears && d.signed <= prev.end) early = true;
      const newTeam = d.teams.length > 0 && d.teams.every((t) => !prev.teams.includes(t));
      const best = deals.every((x) => x.signed >= d.signed || x.apy < d.apy);
      if (newTeam && d.signed > prev.end && d.capShare >= MONEY.capShare && best && d.apy >= MONEY.jump * prev.apy) money = true;
    }
    const up = stayed || early;
    if (stayed) stayedWithDraftTeam++;
    if (early) extendedEarly++;
    if (up) loyaltyUp++;
    if (down) loyaltyDown++;
    if (up && down) loyaltyBoth++;
    if (money) moneyUp++;
    const loyalty = up && !down ? "up" : down && !up ? "down" : undefined;
    if (loyalty !== undefined || money) {
      leans.set(id, { ...(loyalty === undefined ? {} : { loyalty }), ...(money ? { money: "up" as const } : {}) });
    }
  }
  return { leans, counts: { noDeals, loyaltyDown, stayedWithDraftTeam, extendedEarly, loyaltyUp, loyaltyBoth, moneyUp } };
}
