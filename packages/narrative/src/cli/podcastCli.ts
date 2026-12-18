/**
 * `pnpm --filter @ff/narrative podcast -- --season <file> --team <team> [--week <n>] [--out <file>]`
 *
 * Prints the team's podcast rundowns (ADR-096 step 3) for a season saved with mood on:
 * `pnpm --filter @ff/calibration season -- --seed <seed> --development --injuries --mood --out <file>`.
 * `--team` takes an id, a city, a nickname or the full name. With `--week <n>`, only the episode after
 * that regular-season week's game. `--out <file>` also saves the rundowns as JSON (the script step reads
 * them). For the stand-in league add `--rosters standin --league <file>` to the season command, so the
 * contracts come along and the money takes can go live.
 *
 * A relative path is read from the folder the command was typed in (pnpm's `INIT_CWD`).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { formatRundown } from "../podcast/format.js";
import { episodes, rundown, type Rundown } from "../podcast/rundown.js";
import { readPodcastSeason, type PodcastSeasonFile } from "../podcast/season.js";

const fromCaller = (path: string) => resolve(process.env.INIT_CWD ?? process.cwd(), path);

export interface PodcastCliArgs {
  readonly season: string;
  readonly team: string;
  readonly week?: number;
  readonly out?: string;
}

export function parsePodcastArgs(argv: readonly string[]): PodcastCliArgs {
  let season: string | undefined, team: string | undefined, week: number | undefined, out: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    const next = (): string => {
      const v = argv[++i];
      if (v === undefined) throw new SyntaxError(`${arg} requires a value`);
      return v;
    };
    if (arg === "--") continue;
    else if (arg === "--season") season = next();
    else if (arg === "--team") team = next();
    else if (arg === "--week") {
      const v = next();
      week = Number(v);
      if (!Number.isInteger(week) || week < 1) throw new SyntaxError(`--week takes a week number, not ${v}`);
    } else if (arg === "--out") out = next();
    else throw new SyntaxError(`unknown argument ${arg}`);
  }
  if (season === undefined) throw new SyntaxError("--season <file> is required");
  if (team === undefined) throw new SyntaxError("--team <team> is required (an id, city, nickname or full name)");
  return { season, team, ...(week === undefined ? {} : { week }), ...(out === undefined ? {} : { out }) };
}

/** Prints the rundowns and returns them. */
export function runPodcast(args: PodcastCliArgs, log: (line: string) => void = console.log): Rundown[] {
  const file = JSON.parse(readFileSync(fromCaller(args.season), "utf8")) as PodcastSeasonFile;
  const season = readPodcastSeason(file);
  const team = season.findTeam(args.team);
  if (team === undefined) {
    const names = season.teamIds.map((t) => `${t} ${season.teamName(t).city} ${season.teamName(t).nickname}`);
    throw new Error(`no team "${args.team}" in this league; the teams are:\n  ${names.join("\n  ")}`);
  }
  const refs = episodes(season, team).filter((r) => args.week === undefined || (r.kind === "GAME" && r.phase === "REGULAR_SEASON" && r.week === args.week));
  if (refs.length === 0) throw new Error(args.week === undefined ? `no episodes for ${args.team}` : `${args.team} played no game in week ${args.week}`);
  const rundowns = refs.map((r) => rundown(season, r));
  for (const r of rundowns) log(`\n${formatRundown(r)}`);
  log(`\n${rundowns.length} episode${rundowns.length === 1 ? "" : "s"} for the ${season.teamName(team).city} ${season.teamName(team).nickname}`);
  if (args.out !== undefined) {
    const path = fromCaller(args.out);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify({ format: "ff-rundowns/1", seed: season.seed, season: season.season, team, rundowns }, null, 2) + "\n");
    log(`Saved ${path}`);
  }
  return rundowns;
}
