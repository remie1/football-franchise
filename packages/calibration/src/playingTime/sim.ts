/**
 * ADR-097 step 0, our side: playing time read off the cap check's walk (`runCapCheck`) on the
 * stand-in league, the same walk the 20-season check plays (so the same build id, `careerFingerprint`,
 * names the records and a stale record is never read for a new build).
 *
 * The watcher reads each day's REGULAR games' who-played report (`extras.participation`, as
 * `careerCheck.ts` `readGames` does) into game lines. Per man per season: his group is the most common
 * `CAREER_GROUP` of his position over the games he played (`modalGroup`), his age `bio.age` at his
 * first game that season. The ids are the sim's own made-up stand-ins; the record keeps them only to
 * follow a man from one season to the next.
 */

import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { CalendarStamp, GameParticipation } from "@ff/contracts";
import type { AgingSwitches } from "../season/agingFlags.js";
import { agingFromRecord, agingLabel, sameAging } from "../season/agingFlags.js";
import { moneyFromRecord, moneyLabel, sameMoney, type MoneySwitches } from "../season/moneyFlags.js";
import { runCapCheck, type CapCheckDayGames, type CapCheckInput } from "../season/capCheck.js";
import { CAREER_GROUP, modalGroup, type CareerGroup } from "../season/careerCheck.js";
import { armInput, assertSeedName, writeWhole, type CareerArm } from "../season/careerCheckRun.js";
import type { SeasonPeople } from "../season/realSeason.js";
import { lookUp, namedMen, planRows, planSeasons, PLAN_COLUMNS, type PlanBlock, type PlanLine, type PlanSeason } from "./plan.js";
import { playerSeasons, type GameLine, type PlayerSeason, type Seasons, type Side } from "./measure.js";

/**
 * Bump when the record's shape or what it counts changes. Version 2 adds the optional `plan` block
 * (`--snap-sharing` runs). Version-1 records still read, for the step-0 sections (they have no plan);
 * any other version is refused.
 */
export const PLAYING_TIME_RECORD_VERSION = 2;
/** The versions a record may be read in. */
export const READABLE_RECORD_VERSIONS: readonly number[] = [1, 2];

/** The columns of a record's rows, in order. */
export const RECORD_COLUMNS = ["season", "id", "group", "age", "team", "side", "share", "games", "perGame"] as const;
export type RecordRow = readonly [number, string, CareerGroup | null, number | null, string, Side, number, number, number];

export interface PlayingTimeRecord {
  readonly version: number;
  readonly seed: string;
  readonly arm: CareerArm;
  readonly seasons: number;
  readonly firstSeason: number;
  readonly fingerprint: string;
  readonly league: { readonly path: string; readonly sha256: string };
  readonly aging?: AgingSwitches;
  /** The money and market options the walk played under (`moneyFlags.ts`), only when not the default. */
  readonly money?: MoneySwitches;
  readonly columns: readonly string[];
  readonly rows: readonly RecordRow[];
  /** Only on a `--snap-sharing` run (ADR-097 step 1): the weekly snap plan read against the games. */
  readonly plan?: PlanBlock;
}

/** Watches the walk's days; `lines` and `seasons` read what it has seen. */
export interface PlayingTimeWatcher {
  readonly onDay: NonNullable<CapCheckInput["onDay"]>;
  /** Every regular-season game line seen. */
  lines(): readonly GameLine[];
  /** Each season's men, as `measure.ts` counts them. */
  seasons(): Seasons;
  /** The plan block, or undefined when no plan was ever seen (a run without `snapSharing`). */
  plan(): PlanBlock | undefined;
}

export function playingTimeWatcher(): PlayingTimeWatcher {
  const planLines: PlanLine[] = [];
  const teamWeeks = new Map<number, number>();
  const named = new Map<string, number>();
  const contacts = new Map<number, Readonly<Record<string, number>>>();
  let planSeen = false;
  const lines: GameLine[] = [];
  const reads = new Map<number, Map<string, CareerGroup[]>>();
  const ages = new Map<number, Map<string, number>>();
  const onDay = (season: number, _day: CalendarStamp, people: SeasonPeople, games: CapCheckDayGames): void => {
    // The season's contact tally as it stands (kept every day, so the last one seen is the season-end tally).
    const tally = people.playerMemory?.snapPlanContact;
    if (tally !== undefined) contacts.set(tally.season, tally.contact);
    const regular = games.filter((g) => g.game.kind === "REGULAR");
    if (regular.length === 0) return;
    const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
    const seasonReads = reads.get(season) ?? reads.set(season, new Map()).get(season)!;
    const seasonAges = ages.get(season) ?? ages.set(season, new Map()).get(season)!;
    // The plan in force today (last week's: the watcher runs first in the day's order), by team.
    const plans = people.playerMemory?.snapPlans;
    const teamsToday = new Set<string>();
    for (const g of regular) {
      const report = (g.extras as { participation?: readonly GameParticipation[] } | undefined)?.participation;
      if (!Array.isArray(report)) continue;
      const gameId = String(g.game.gameId);
      for (const r of report) {
        const player = String(r.player);
        const plan = plans?.[String(r.team)];
        if (plan !== undefined) {
          planSeen = true;
          const read = lookUp(plan, player, byId.get(player)?.bio.position);
          planLines.push({ season, gameId, team: String(r.team), player, share: read.share, named: read.named });
          const tw = `${gameId}|${String(r.team)}`;
          if (!teamsToday.has(tw)) {
            teamsToday.add(tw);
            teamWeeks.set(season, (teamWeeks.get(season) ?? 0) + 1);
            for (const id of namedMen(plan)) {
              const p = byId.get(id);
              if (p === undefined) continue;
              const group = CAREER_GROUP[p.bio.position];
              named.set(`${season}|${group}`, (named.get(`${season}|${group}`) ?? 0) + 1);
            }
          }
        }
        const special = r.snaps.special ?? 0;
        lines.push({ season, gameId, team: String(r.team), player, offense: r.snaps.offense, defense: r.snaps.defense, special });
        if (r.snaps.offense + r.snaps.defense + special === 0) continue;
        const p = byId.get(player);
        if (p === undefined) continue;
        const own = seasonReads.get(player);
        if (own === undefined) seasonReads.set(player, [CAREER_GROUP[p.bio.position]]);
        else own.push(CAREER_GROUP[p.bio.position]);
        if (!seasonAges.has(player)) seasonAges.set(player, p.bio.age);
      }
    }
  };
  const seasons = (): Seasons => {
    const out = new Map<number, Map<string, PlayerSeason>>();
    for (const season of [...new Set(lines.map((l) => l.season))].sort((a, b) => a - b)) {
      out.set(season, playerSeasons(lines, season, (id) => ({
        group: modalGroup(reads.get(season)?.get(id) ?? []) ?? null,
        age: ages.get(season)?.get(id) ?? null,
      })));
    }
    return out;
  };
  const plan = (): PlanBlock | undefined => {
    if (!planSeen) return undefined;
    const men = seasons();
    const sides = new Map<number, Map<string, { team: string; side: Side }>>();
    for (const [season, m] of men) sides.set(season, new Map([...m].map(([id, v]) => [id, { team: v.team, side: v.side }])));
    const by: Map<number, Map<string, PlanSeason>> = planSeasons(lines, planLines, sides);
    const namedRows: [number, string, number][] = [...named].map(([k, n]) => {
      const [season, group] = k.split("|");
      return [Number(season), group!, n] as [number, string, number];
    }).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
    const contact: [number, string, number][] = [];
    for (const season of [...contacts.keys()].sort((a, b) => a - b)) {
      for (const id of Object.keys(contacts.get(season)!).sort()) {
        const n = contacts.get(season)![id]!;
        if (n > 0) contact.push([season, id, n]);
      }
    }
    return {
      columns: PLAN_COLUMNS, rows: planRows(by),
      teamWeeks: [...teamWeeks].sort((a, b) => a[0] - b[0]), named: namedRows, contact,
    };
  };
  return { onDay, lines: () => lines, seasons, plan };
}

/** A season map as a record's rows (men in sorted order). */
export function recordRows(seasons: Seasons): RecordRow[] {
  const rows: RecordRow[] = [];
  for (const season of [...seasons.keys()].sort((a, b) => a - b)) {
    for (const [id, m] of seasons.get(season)!) rows.push([season, id, m.group, m.age, m.team, m.side, m.share, m.games, m.perGame]);
  }
  return rows;
}

/** A record's rows as one seed's seasons, ids prefixed with `prefix` so several seeds can sit in one map. */
export function seasonsOfRecord(record: Pick<PlayingTimeRecord, "rows">, prefix = ""): Map<number, Map<string, PlayerSeason>> {
  const out = new Map<number, Map<string, PlayerSeason>>();
  for (const [season, id, group, age, team, side, share, games, perGame] of record.rows) {
    const men = out.get(season) ?? out.set(season, new Map()).get(season)!;
    men.set(prefix + id, { group, age, team, side, share, games, perGame });
  }
  return out;
}

/** Where one seed's record lives in a build's folder (`--snap-sharing` runs keep theirs under `<arm>-share-...`). */
export function playingTimePath(cacheDir: string, arm: CareerArm, seed: string, seasons: number, snapSharing = false): string {
  assertSeedName(seed);
  return join(cacheDir, `${arm}${snapSharing ? "-share" : ""}-${seed}-${seasons}.json`);
}

export interface PlaySeedOptions {
  readonly file: CapCheckInput["file"];
  readonly league: { readonly path: string; readonly sha256: string };
  readonly seed: string;
  readonly arm: CareerArm;
  readonly seasons: number;
  /** `data-cache/playing-time/<fingerprint>`. */
  readonly cacheDir: string;
  readonly fingerprint: string;
  readonly aging?: AgingSwitches;
  /** ADR-097 step 1: play with the weekly snap plan computed and keep it in the record. */
  readonly snapSharing?: boolean;
  /** The cap check's money and market options (settled); absent, the defaults. */
  readonly money?: MoneySwitches;
  /** After each season, with its real seconds. */
  readonly onSeason?: (season: number, seconds: number) => void;
}

/** Read a record, refusing one of a version not readable (1 and 2 are) or another build. */
export function readPlayingTimeRecord(path: string, fingerprint: string): PlayingTimeRecord {
  const r = JSON.parse(readFileSync(path, "utf8")) as PlayingTimeRecord;
  if (!READABLE_RECORD_VERSIONS.includes(r.version)) throw new Error(`playing-time: ${path} is a record of version ${String(r.version)}, not one of ${READABLE_RECORD_VERSIONS.join(" or ")}; play the seed again`);
  if (r.fingerprint !== fingerprint) throw new Error(`playing-time: ${path} says it was played on build ${r.fingerprint}, not ${fingerprint}`);
  return r;
}

/** One seed: read from the cache if played, else played (the cap check's walk, growth and injuries by the arm) and written whole. */
export function playSeed(o: PlaySeedOptions): { record: PlayingTimeRecord; from: "cache" | "run" } {
  const snapSharing = o.snapSharing === true;
  const path = playingTimePath(o.cacheDir, o.arm, o.seed, o.seasons, snapSharing);
  mkdirSync(o.cacheDir, { recursive: true });
  const aging = o.aging ?? {};
  const money = o.money ?? {};
  if (existsSync(path)) {
    const cached = readPlayingTimeRecord(path, o.fingerprint);
    if (!sameAging(agingFromRecord(cached.aging as Readonly<Record<string, unknown>> | undefined), aging)) {
      throw new Error(`playing-time: ${path} was played under other aging options than these`);
    }
    if (snapSharing && cached.plan === undefined) throw new Error(`playing-time: ${path} holds no plan data; play the seed again`);
    if (!sameMoney(moneyFromRecord(cached.money as Readonly<Record<string, unknown>> | undefined), money)) {
      throw new Error(`playing-time: ${path} was played under other money options than these`);
    }
    return { record: cached, from: "cache" };
  }
  const watcher = playingTimeWatcher();
  const arm = armInput(o.arm, aging);
  runCapCheck({
    seed: o.seed, file: o.file, seasons: o.seasons,
    ...arm,
    ...(snapSharing ? { players: { ...arm.players, snapSharing: true } } : {}),
    ...money,
    onDay: watcher.onDay,
    onYear: (y) => o.onSeason?.(y.leagueYear - 1, y.seconds),
  });
  const record: PlayingTimeRecord = {
    version: PLAYING_TIME_RECORD_VERSION, seed: o.seed, arm: o.arm, seasons: o.seasons, firstSeason: o.file.season,
    fingerprint: o.fingerprint, league: o.league, ...(agingLabel(aging) === undefined ? {} : { aging }),
    ...(moneyLabel(money) === undefined ? {} : { money }),
    columns: RECORD_COLUMNS, rows: recordRows(watcher.seasons()),
    ...(snapSharing ? { plan: watcher.plan() ?? (() => { throw new Error("playing-time: snap sharing was on but the walk held no snap plan"); })() } : {}),
  };
  writeWhole(path, JSON.stringify(record));
  return { record, from: "run" };
}
