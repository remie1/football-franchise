/**
 * The draft's side of the money (ADR-086 §8 with ADR-085): rookie deals for picks and undrafted
 * rookies, the release and waiver claim on cut-down day, practice-squad deals, and the reserve/future
 * deals that bring practice squads back at the year turn. The prices are the cap thread's
 * (`cap/signings.ts`); this file only decides who signs what, when.
 */
import type { CalendarStamp, DeadMoneyCharge, FranchiseEvent, LeagueRules, PlayerContract, PlayerId, PlayerState, TeamId } from "@ff/contracts";
import { forTheWeeksLeft, isAfterJune1, releasePlayer, releaseRest, transactionYear, withCapHits, type ReleaseOptions, type WeeklyPay } from "../cap/money.js";
import { minimumContract, rookieContract, seasonDealYears, signPracticeSquad } from "../cap/signings.js";

/** The cap in a season. Default: flat at the rules' cap (pass ADR-085's forecast to grow it). */
export type CapForSeason = (season: number) => number;
export const flatCap = (rules: LeagueRules): CapForSeason => () => rules.salaryCap;

export const creditedSeasons = (p: PlayerState): number => p.bio.creditedSeasons ?? 0;

/** A drafted or undrafted rookie's deal, and the event that says so. */
export function signRookie(
  player: PlayerId, team: TeamId, pick: number | "UDFA", season: number, at: CalendarStamp, cap: CapForSeason,
): { contract: PlayerContract; event: FranchiseEvent } {
  const contract = rookieContract({ player, team, season, signedAt: at, pick, cap: cap(season), capForSeason: cap });
  return { contract, event: signedEvent(contract) };
}

/** A practice-squad deal for the season. */
export function signSquad(p: PlayerState, team: TeamId, season: number, at: CalendarStamp, cap: CapForSeason): { contract: PlayerContract; event: FranchiseEvent } {
  const contract = signPracticeSquad({ player: p.bio.id, team, season, signedAt: at, creditedSeasons: creditedSeasons(p), capForSeason: cap });
  return { contract, event: signedEvent(contract) };
}

/** A reserve/future deal: one minimum year, signed when a practice-squad player rejoins the offseason roster. */
export function signFuture(p: PlayerState, team: TeamId, season: number, at: CalendarStamp, cap: CapForSeason): { contract: PlayerContract; event: FranchiseEvent } {
  return oneMinimumYear(p, team, season, at, cap);
}

/**
 * ADR-085 step 15: a man signed onto a 53 in the season (off the street on cut-down day, or off the
 * street or a practice squad in the season's weeks), on a minimum deal that runs through next season
 * when his team would hold his rights then (`seasonDealYears`), otherwise for the rest of this season.
 * `weeks`: the season's paychecks under weekly pay (part 3): signed in the season, he counts the checks left.
 */
export function signStreetVeteran(p: PlayerState, team: TeamId, season: number, at: CalendarStamp, cap: CapForSeason, weeks?: number): { contract: PlayerContract; event: FranchiseEvent } {
  const contract = forTheWeeksLeft(minimumContract({
    player: p.bio.id, team, season, signedAt: at, creditedSeasons: creditedSeasons(p), years: seasonDealYears(creditedSeasons(p)), capForSeason: cap,
  }), weeks);
  return { contract, event: signedEvent(contract) };
}

function oneMinimumYear(p: PlayerState, team: TeamId, season: number, at: CalendarStamp, cap: CapForSeason): { contract: PlayerContract; event: FranchiseEvent } {
  const contract = minimumContract({ player: p.bio.id, team, season, signedAt: at, creditedSeasons: creditedSeasons(p), years: 1, capForSeason: cap });
  return { contract, event: signedEvent(contract) };
}

const signedEvent = (c: PlayerContract): FranchiseEvent => ({
  type: "CONTRACT_SIGNED",
  payload: {
    player: c.player, team: c.team, ...(c.kind ? { kind: c.kind } : {}), years: c.years.length,
    value: (c.signingBonus ?? 0) + c.years.reduce((s, y) => s + y.baseSalary, 0),
  },
});

/** The live deal a player is on, if any: the open one covering the league year `at` counts in, else any open one. */
export function liveContract(book: readonly PlayerContract[], player: PlayerId, at?: CalendarStamp): PlayerContract | undefined {
  const i = liveIndex(book, player, at);
  return i < 0 ? undefined : book[i];
}

function liveIndex(book: readonly PlayerContract[], player: PlayerId, at?: CalendarStamp, team?: TeamId): number {
  const open = (c: PlayerContract) => String(c.player) === String(player) && !c.ended && (team === undefined || c.team === team);
  if (at) {
    const year = transactionYear(at);
    const i = book.findIndex((c) => open(c) && c.years.some((y) => y.season === year));
    if (i >= 0) return i;
  }
  return book.findIndex(open);
}

/**
 * End a player's live practice-squad deal: it simply stops, with no bonus and no charge; but in the season, under
 * weekly pay (`weeks`, the season's paychecks), the squad checks he has earned stay on his team's cap
 * (`squadChecks`), returned for its book.
 */
export function endSquadDeal(book: PlayerContract[], player: PlayerId, at: CalendarStamp, weeks?: number): DeadMoneyCharge[] {
  const i = book.findIndex((c) => String(c.player) === String(player) && !c.ended && c.kind === "PRACTICE_SQUAD");
  if (i < 0) return [];
  const c = book[i]!;
  book[i] = { ...c, ended: { at, reason: "EXPIRED" } };
  return weeks === undefined ? [] : squadChecks(c, at, weeks);
}

/** Weekly pay: the checks a man has earned on a practice-squad deal ending at `at`, in the season; none outside it. */
export function squadChecks(deal: PlayerContract, at: CalendarStamp, weeks: number): DeadMoneyCharge[] {
  if (at.phase !== "REGULAR_SEASON" && at.phase !== "PLAYOFFS") return [];
  return releasePlayer(deal, at, { weekly: { weeks, vested: false } }).charges.filter((x) => x.season === at.season);
}

/**
 * Cut a player: his deal with the team ends and its unpaid bonus and guarantees become the team's dead
 * money (ADR-085 K3), and so does every other deal he holds with it (`releaseRest`: an extension not
 * started yet, the old deal a camp extension took over): a cut man carries no deal with the team that
 * let him go. The deal is the team's own, never another team's. A player with no deal with the team on
 * the book costs nothing. `weekly`: under weekly pay, a man cut in the season is owed the checks he has earned.
 */
export function release(book: PlayerContract[], dead: DeadMoneyCharge[], player: PlayerId, team: TeamId, at: CalendarStamp, weekly?: WeeklyPay): FranchiseEvent[] {
  const i = liveIndex(book, player, at, team);
  if (i < 0) return [{ type: "PLAYER_RELEASED", payload: { player, team, postJune1: isAfterJune1(at) } }];
  const r = releasePlayer(book[i]!, at, weekly ? { weekly } : {});
  book[i] = r.contract;
  dead.push(...r.charges, ...releaseRest(book, i, at, weekly));
  return r.events;
}

/**
 * ADR-087 §12.4.4 (AB8): book a retirement's money, modeled on `release`: his live deal ends RETIRED
 * (`releasePlayer(c, at, { reason: "RETIRED" })`: he forfeits his salary, guaranteed or not, and every
 * bonus not yet earned; only the proration not yet counted accelerates, split at June 1), its charges
 * go to `dead`, and every other open deal he holds with the same team ends the same way. That is an
 * extension not started yet, and at IMMEDIATE (OFF_EVAL, which counts in the coming league year) also
 * the deal whose last year was the season just played, which stays open until the new league year: a
 * retired man keeps no open deal on the book. Only the money: it sends no `PLAYER_RELEASED`
 * (`releasePlayer` sends none for a retirement), and taking him off the team and sending
 * `PLAYER_RETIRED` are `retirement.ts`'s. A player with no deal on the book costs nothing. Returns the
 * charges booked and the events (none today). `filedAfterJune1`: a man who retires before June 1 has his
 * bonus split at it all the same (`ReleaseOptions.filedAfterJune1`, ADR-085 step 15 part 3).
 */
export function retire(
  book: PlayerContract[], dead: DeadMoneyCharge[], player: PlayerId, team: TeamId, at: CalendarStamp, filedAfterJune1 = false,
): { charges: DeadMoneyCharge[]; events: FranchiseEvent[] } {
  const charges: DeadMoneyCharge[] = [];
  const events: FranchiseEvent[] = [];
  const i = liveIndex(book, player, at);
  if (i < 0) return { charges, events };
  const how: ReleaseOptions = { reason: "RETIRED", ...(filedAfterJune1 ? { filedAfterJune1 } : {}) };
  const r = releasePlayer(book[i]!, at, how);
  book[i] = r.contract;
  charges.push(...r.charges);
  events.push(...r.events);
  for (let j = 0; j < book.length; j++) {
    const c = book[j]!;
    if (j === i || c.ended || String(c.player) !== String(player) || c.team !== team) continue;
    const later = releasePlayer(c, at, how);
    book[j] = later.contract;
    charges.push(...later.charges);
    events.push(...later.events);
  }
  dead.push(...charges);
  return { charges, events };
}

/**
 * A waiver claim: the claiming team takes on what is left of the deal's salaries (the old team kept
 * the bonus as dead money when it let him go), from this league year on; in the season, under weekly pay (`weeks`),
 * this year's for the checks left.
 */
export function claimedDeal(old: PlayerContract | undefined, team: TeamId, at: CalendarStamp, weeks?: number): PlayerContract | undefined {
  if (!old) return undefined;
  const year = transactionYear(at);
  const years = old.years.filter((y) => y.season >= year && !y.voidYear).map((y) => ({ ...y, signingBonusProration: 0, optionBonusProration: 0 }));
  if (years.length === 0) return undefined;
  const { signingBonus: _bonus, ended: _ended, ...rest } = old;
  return forTheWeeksLeft(withCapHits({ ...rest, team, signedAt: at, years }), weeks);
}
