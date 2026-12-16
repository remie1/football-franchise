/**
 * HOT TAKES (ADR-096 §4): the fan demands the podcast's fan host may voice, each with the facts the
 * analyst host answers with. A take is live when a mood crosses its line AND the demand is football-
 * possible (owner's Q5 a): BENCH needs a backup close behind, GO_GET a man who could really be had.
 *
 * Heat (ADR-096 §4) = how far past its line the mood is + 10 for each earlier game week it was live.
 *
 * Every fact names its source in `from`: an event (`event <seq>`), the league file as the season
 * started (`players`, `league`), the stand-in contracts (`contracts`) or the schedule. Nothing is
 * made up. Ratings decide whether a take is football-possible; they are never quoted, because they
 * are the players' true values and the public has no read of them (ADR-087 §7).
 */
import type { MoodSeat, Position } from "@ff/contracts";
import { subjectKey, type HeldReading, type Moment, type PodcastSeason } from "./season.js";

export type TakeKind = "BENCH" | "FIRE" | "TRADE_AWAY" | "GO_GET" | "PAY_HIM" | "TANK";

export interface Fact {
  readonly key: string;
  readonly value: string | number;
  /** Where the value was read: `event <seq>`, `players`, `league`, `contracts` or `schedule`. */
  readonly from: string;
}

export type TakeSubject =
  | { readonly kind: "TEAM" }
  | { readonly kind: "STAFF"; readonly staff: string; readonly seat: MoodSeat }
  | { readonly kind: "PLAYER"; readonly player: string };

export interface Take {
  readonly kind: TakeKind;
  readonly subject: TakeSubject;
  /** The fans' mood that put it live (GO_GET: the team's). */
  readonly mood: number;
  readonly line: number;
  readonly weeksLive: number;
  readonly heat: number;
  readonly facts: readonly Fact[];
}

/** ADR-096 §4's lines, as ruled. The same numbers `mood-check` counts in calibration. */
export const TAKE_LINES = {
  FIRE: -60, FIRE_DURING_STREAK: -40, STREAK: 3,
  BENCH: -40, BENCH_GAMES: 2, BENCH_BACKUP_WITHIN: 6,
  TRADE_AWAY: -30,
  GO_GET_BETTER_BY: 10, GO_GET_QUARTER: 0.25,
  PAY_HIM: 40,
  TANK_MOOD: -50, TANK_CHANCE: 0.1,
  HEAT_PER_WEEK: 10,
} as const;

/**
 * CHOSEN (a guess, labelled): TRADE_AWAY's "expected decline next year" read as age 30 or older at
 * the season's start. The real aging curves live in franchise, which narrative may not import; 30 is
 * about where ADR-087's measured NFL usage starts to fall for most groups.
 */
export const DECLINE_AGE = 30;

/**
 * CHOSEN: how many men start at each position, for GO_GET's "unit in the league's worst quarter"
 * (the mean of the starters' overalls at their chart position). Positions not listed start one.
 */
export const STARTERS: Partial<Record<Position, number>> = { WR: 3, CB: 2, DE: 2, DT: 2, OLB: 2, ILB: 2 };
export const OFFENSE: readonly Position[] = ["QB", "RB", "WR", "TE", "LT", "LG", "C", "RG", "RT"];
export const DEFENSE: readonly Position[] = ["DE", "DT", "NT", "OLB", "MLB", "ILB", "CB", "FS", "SS"];

/**
 * Copied from franchise `winNow/stance.ts` (`PLAYOFF_ODDS`, MEASURED from our league's seasons,
 * ADR-094), as calibration's `mood-check` copies it: narrative may import only contracts.
 */
const PLAYOFF_ODDS = { center: 8.93, scale: 0.46, perGameLeft: 0.11, shrink: 17.6 };
export function playoffChance(wins: number, losses: number, ties: number, gamesLeft: number): number {
  const w = wins + ties / 2;
  const played = wins + losses + ties;
  const onCourse = w + gamesLeft * (w + PLAYOFF_ODDS.shrink / 2) / (played + PLAYOFF_ODDS.shrink);
  const spread = Math.sqrt(PLAYOFF_ODDS.scale * PLAYOFF_ODDS.scale + PLAYOFF_ODDS.perGameLeft * gamesLeft);
  return 1 / (1 + Math.exp(-(onCourse - PLAYOFF_ODDS.center) / spread));
}

const ev = (seq: number) => `event ${seq}`;
const round1 = (n: number) => Math.round(n * 10) / 10 + 0;

/** Earlier game weeks in a row (before the newest) a subject's fan mood sat past a line. */
function weeksPast(history: readonly HeldReading[], past: (v: number) => boolean): number {
  let n = 0;
  for (let i = history.length - 2; i >= 0 && past(history[i]!.value); i--) n++;
  return n;
}

/** The team's games left in the regular season, from the schedule. */
export function gamesLeft(s: PodcastSeason, m: Moment, team: string): number {
  const played = m.games(team).filter((g) => g.kind === "REGULAR").length;
  const total = s.schedule.filter((g) => g.kind === "REGULAR" && (String(g.home) === team || String(g.away) === team)).length;
  return Math.max(0, total - played);
}

/** Every team's spot in next spring's draft if the season ended now: worst record first (ties by fewer wins, then id). */
export function draftSpot(s: PodcastSeason, m: Moment, team: string): number {
  const pct = (t: string) => { const r = m.record(t); const n = r.wins + r.losses + r.ties; return n === 0 ? 0.5 : (r.wins + r.ties / 2) / n; };
  const order = [...s.teamIds].sort((a, b) => pct(a) - pct(b) || m.record(a).wins - m.record(b).wins || a.localeCompare(b));
  return order.indexOf(team) + 1;
}

/** Each team's unit strength: the mean overall of its starters, and its rank (1 = best). */
export function unitRanks(s: PodcastSeason, m: Moment, unit: readonly Position[]): Map<string, { mean: number; rank: number }> {
  const means = new Map<string, number>();
  for (const team of s.teamIds) {
    const vals: number[] = [];
    for (const pos of unit) {
      for (const p of m.chart(team, pos).slice(0, STARTERS[pos] ?? 1)) {
        const o = s.overall(p, pos);
        if (o !== undefined) vals.push(o);
      }
    }
    if (vals.length > 0) means.set(team, vals.reduce((a, b) => a + b, 0) / vals.length);
  }
  const order = [...means.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return new Map(order.map(([t, mean], i) => [t, { mean, rank: i + 1 }]));
}

/** Where a man is on his team's charts: team, position and spot (0 = starter). */
export function chartSpot(s: PodcastSeason, m: Moment, player: string): { team: string; position: Position; spot: number } | undefined {
  for (const [team, charts] of m.charts()) {
    for (const [position, men] of charts) {
      const spot = men.indexOf(player);
      if (spot >= 0) return { team, position, spot };
    }
  }
  return undefined;
}

/**
 * The live takes for a team at a moment, hottest first. Out of season (`inSeason` false) there is no
 * lineup to change and no season to lose, so BENCH and TANK stay off.
 */
export function liveTakes(s: PodcastSeason, m: Moment, team: string, inSeason = true): Take[] {
  const takes: Take[] = [];
  const readings = m.readings(team);
  const fans = readings.filter((r) => r.audience === "FANS");
  const teamFans = fans.find((r) => r.subject.kind === "TEAM");
  const streak = m.streak(team);
  const rec = m.record(team);
  const recordFact = (from: string): Fact => ({ key: "record", value: `${rec.wins}-${rec.losses}${rec.ties ? `-${rec.ties}` : ""}`, from });
  const lastGame = m.games(team).at(-1);
  const gameFrom = lastGame ? ev(lastGame.seq) : "schedule";

  for (const r of fans) {
    const history = m.history(team, subjectKey(r));
    if (r.subject.kind === "STAFF") {
      const staff = String(r.subject.staff);
      const losing = streak <= -TAKE_LINES.STREAK;
      const line = r.value <= TAKE_LINES.FIRE ? TAKE_LINES.FIRE : losing && r.value <= TAKE_LINES.FIRE_DURING_STREAK ? TAKE_LINES.FIRE_DURING_STREAK : undefined;
      if (line === undefined) continue;
      const weeksLive = weeksPast(history, (v) => v <= line);
      const facts: Fact[] = [
        { key: "name", value: s.staffName(staff), from: "coaching" },
        { key: "seat", value: r.subject.seat, from: ev(r.seq) },
        { key: "fans", value: round1(r.value), from: ev(r.seq) },
        recordFact(gameFrom),
        ...(losing ? [{ key: "losingStreak", value: -streak, from: gameFrom }] : []),
        ...unitFacts(m, team, r.subject.seat),
      ];
      const hired = m.staffMoves(team).filter((mv) => mv.move === "HIRED" && mv.staff === staff).at(-1);
      if (hired) facts.push({ key: "hiredThisSeason", value: "yes", from: ev(hired.seq) });
      takes.push(take("FIRE", { kind: "STAFF", staff, seat: r.subject.seat }, r.value, line, weeksLive, facts));
    } else if (r.subject.kind === "PLAYER") {
      const player = String(r.subject.player);
      const where = chartSpot(s, m, player);
      const name: Fact = { key: "name", value: s.playerName(player), from: "players" };
      const deal = s.lastSeason(player, m.seq);
      const pos: Fact = { key: "position", value: where?.position ?? s.position(player) ?? "?", from: where ? "league" : "players" };
      // BENCH: a starter slumping 2+ games, a backup within 6 points of him.
      if (inSeason && r.value <= TAKE_LINES.BENCH && where?.spot === 0 && where.team === team) {
        const run = 1 + weeksPast(history, (v) => v <= TAKE_LINES.BENCH);
        const backup = m.chart(team, where.position)[1];
        const mine = s.overall(player, where.position);
        const theirs = backup === undefined ? undefined : s.overall(backup, where.position);
        const hurtBackup = backup !== undefined && m.hurt(team).some((h) => h.player === backup);
        if (run >= TAKE_LINES.BENCH_GAMES && mine !== undefined && theirs !== undefined && !hurtBackup && theirs >= mine - TAKE_LINES.BENCH_BACKUP_WITHIN) {
          const before = history.slice(0, history.length - run).at(-1);
          takes.push(take("BENCH", { kind: "PLAYER", player }, r.value, TAKE_LINES.BENCH, run - 1, [
            name, pos,
            { key: "fans", value: round1(r.value), from: ev(r.seq) },
            { key: "gamesInSlump", value: run, from: ev(r.seq) },
            { key: "backup", value: s.playerName(backup!), from: "league" },
            ...(before ? [{ key: "fansBeforeSlump", value: round1(before.value), from: ev(before.seq) }] : []),
          ]));
        }
      }
      // TRADE_AWAY: at -30 or lower, and old, overpaid or both.
      if (r.value <= TAKE_LINES.TRADE_AWAY && (where === undefined || where.team === team)) {
        const age = s.age(player);
        const old = age !== undefined && age >= DECLINE_AGE;
        const rank = s.capRank(team, player);
        const overpaid = rank !== undefined && rank <= 5;
        if (old || overpaid) {
          const c = s.contract(player);
          const dead = c && s.capHit(player, m.seq) !== undefined
            ? c.years.filter((y) => y.season > s.season).reduce((a, y) => a + (y.signingBonusProration ?? 0) + (y.optionBonusProration ?? 0), 0)
            : undefined;
          takes.push(take("TRADE_AWAY", { kind: "PLAYER", player }, r.value, TAKE_LINES.TRADE_AWAY, weeksPast(history, (v) => v <= TAKE_LINES.TRADE_AWAY), [
            name, pos,
            { key: "fans", value: round1(r.value), from: ev(r.seq) },
            ...(age !== undefined ? [{ key: "age", value: age, from: "players" }] : []),
            ...(overpaid ? [{ key: "capHit", value: s.capHit(player, m.seq)!, from: "contracts" }, { key: "capRankOnTeam", value: rank!, from: "contracts" }] : []),
            ...(dead !== undefined ? [{ key: "deadMoneyIfTraded", value: dead, from: "contracts" }] : []),
            ...(deal !== undefined ? [{ key: "dealEnds", value: deal.season, from: deal.from }] : []),
          ]));
        }
      }
      // PAY_HIM: at +40 or higher in his deal's last year.
      if (r.value >= TAKE_LINES.PAY_HIM && deal?.season === s.season) {
        const hit = s.capHit(player, m.seq);
        takes.push(take("PAY_HIM", { kind: "PLAYER", player }, r.value, TAKE_LINES.PAY_HIM, weeksPast(history, (v) => v >= TAKE_LINES.PAY_HIM), [
          name, pos,
          { key: "fans", value: round1(r.value), from: ev(r.seq) },
          { key: "dealEnds", value: deal.season, from: deal.from },
          ...(hit !== undefined ? [{ key: "capHit", value: hit, from: "contracts" }] : []),
        ]));
      }
    }
  }

  // TANK: playoff chance under 10% and the team's fans at -50 or lower.
  if (inSeason && teamFans && teamFans.value <= TAKE_LINES.TANK_MOOD) {
    const left = gamesLeft(s, m, team);
    const chance = playoffChance(rec.wins, rec.losses, rec.ties, left);
    if (left > 0 && chance < TAKE_LINES.TANK_CHANCE) {
      const stance = m.stance(team);
      takes.push(take("TANK", { kind: "TEAM" }, teamFans.value, TAKE_LINES.TANK_MOOD,
        weeksPast(m.history(team, "TEAM"), (v) => v <= TAKE_LINES.TANK_MOOD), [
          { key: "fans", value: round1(teamFans.value), from: ev(teamFans.seq) },
          recordFact(gameFrom),
          { key: "gamesLeft", value: left, from: "schedule" },
          { key: "draftSpotOnCourse", value: draftSpot(s, m, team), from: gameFrom },
          ...(stance ? [{ key: "gmStance", value: stance.stance, from: ev(stance.seq) }] : []),
        ]));
    }
  }

  const goGet = goGetTake(s, m, team, teamFans);
  if (goGet) takes.push(goGet);
  return takes.sort((a, b) => b.heat - a.heat || a.kind.localeCompare(b.kind));
}

function take(kind: TakeKind, subject: TakeSubject, mood: number, line: number, weeksLive: number, facts: readonly Fact[]): Take {
  const heat = round1(Math.abs(mood - line) + TAKE_LINES.HEAT_PER_WEEK * weeksLive);
  return { kind, subject, mood: round1(mood), line, weeksLive, heat, facts };
}

/** OC and DC answer for their unit's points; the facts the analyst has on them. */
function unitFacts(m: Moment, team: string, seat: MoodSeat): Fact[] {
  const games = m.games(team).filter((g) => g.kind === "REGULAR");
  if (games.length === 0 || (seat !== "OC" && seat !== "DC")) return [];
  const pts = seat === "OC" ? games.map((g) => g.us) : games.map((g) => g.them);
  return [{ key: seat === "OC" ? "pointsScoredPerGame" : "pointsAllowedPerGame", value: round1(pts.reduce((a, b) => a + b, 0) / pts.length), from: `event ${games.at(-1)!.seq}` }];
}

/**
 * GO_GET: a unit in the league's worst quarter, and a man at least 10 points better than its
 * starter at that spot who could really be had (Q5 a): on a team whose GM stance is SELL, or in his
 * deal's last year. Free agents aren't in the season file, so they never come up. Heat is how far
 * past the 10 points the gap is (CHOSEN: the take has no mood line, and a unit's rank barely moves
 * in a season, so weeks live aren't added).
 */
function goGetTake(s: PodcastSeason, m: Moment, team: string, teamFans: HeldReading | undefined): Take | undefined {
  const quarter = Math.ceil(s.teamIds.length * TAKE_LINES.GO_GET_QUARTER);
  let best: { gap: number; facts: Fact[]; player: string } | undefined;
  for (const [unitName, unit] of [["offense", OFFENSE], ["defense", DEFENSE]] as const) {
    const ranks = unitRanks(s, m, unit);
    const mine = ranks.get(team);
    if (mine === undefined || mine.rank <= s.teamIds.length - quarter) continue;
    for (const pos of unit) {
      const starter = m.chart(team, pos)[0];
      if (starter === undefined) continue;
      const ours = s.overall(starter, pos);
      if (ours === undefined) continue;
      for (const other of s.teamIds) {
        if (other === team) continue;
        const selling = m.stance(other)?.stance === "SELL";
        for (const p of m.chart(other, pos)) {
          const theirs = s.overall(p, pos);
          if (theirs === undefined || theirs < ours + TAKE_LINES.GO_GET_BETTER_BY) continue;
          const deal = s.lastSeason(p, m.seq);
          const expiring = deal?.season === s.season;
          if (!selling && !expiring) continue;
          const gap = theirs - ours;
          if (best !== undefined && gap <= best.gap) continue;
          const stance = m.stance(other);
          const hit = s.capHit(p, m.seq);
          best = {
            gap, player: p, facts: [
              { key: "name", value: s.playerName(p), from: "players" },
              { key: "position", value: pos, from: "league" },
              { key: "team", value: `${s.teamName(other).city} ${s.teamName(other).nickname}`, from: "league" },
              { key: "unit", value: unitName, from: "league" },
              { key: "unitRank", value: mine.rank, from: "league" },
              { key: "replaces", value: s.playerName(starter), from: "league" },
              { key: "why", value: selling ? "SELLING" : "EXPIRING", from: selling ? ev(stance!.seq) : deal!.from },
              ...(hit !== undefined ? [{ key: "capHit", value: hit, from: "contracts" }] : []),
            ],
          };
        }
      }
    }
  }
  if (best === undefined) return undefined;
  const mood = teamFans?.value ?? 0;
  return { kind: "GO_GET", subject: { kind: "PLAYER", player: best.player }, mood: round1(mood), line: TAKE_LINES.GO_GET_BETTER_BY, weeksLive: 0, heat: round1(best.gap - TAKE_LINES.GO_GET_BETTER_BY), facts: best.facts };
}
