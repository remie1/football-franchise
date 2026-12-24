/**
 * `pnpm --filter @ff/calibration draft-check -- --league <file> [--seed <seed>] [--seasons 20] [--out <file>] [--no-trades] [--no-classes-ahead]
 *   [--development] [--injuries] [--personality] [aging flags: --ability-rules, --growth curve, ...]`
 *
 * Plays the stand-in league for several seasons (the cap check's walk) and sets what the draft did
 * against the real league (ADR-086 D7): positions in round 1, how often each round's picks start,
 * every man's week-8 starter rate by his draft round (§17), compensatory picks and waiver claims a
 * year. `--out` saves the numbers as JSON. The computer teams' trade market plays through the year,
 * with each class made two years early, as in every walk the command line starts (ADR-095 §10 step 7):
 * `--no-trades` turns the market off, and `--no-classes-ahead` (with it) the early classes.
 * `--development` and `--injuries` switch on the players' growth and aging and their injuries, with
 * the season command's aging flags (ADR-087; all off by default, as before): §17 reads the draft with
 * them on, since a walk where nobody ages keeps every veteran his job. `--personality` (with either) plays the
 * players' personality, every part: the teams' character reads, flags and leaks and each GM's tolerances on
 * draft day among them (ADR-102 step 6, for §11's draft check; off by default, as before).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { readStandInFile } from "./standInLeague.js";
import { NFL_DRAFT, runDraftCheck } from "./draftCheck.js";
import { moneyLabel, readMoneyFlag, settleMoney, withTradesOn, type MoneyFlags } from "./moneyFlags.js";
import { agingLabel, readAgingFlag, seasonAging, seasonPlayers, type AgingFlags } from "./agingFlags.js";

function parse(argv: readonly string[]) {
  let seed = "draft-check";
  let seasons = 20;
  let league: string | undefined;
  let out: string | undefined;
  const off: MoneyFlags = {};
  let development = false;
  let injuries = false;
  let personality = false;
  const agingFlags: AgingFlags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    const next = (): string => {
      const v = argv[++i];
      if (v === undefined) throw new SyntaxError(`${arg} requires a value`);
      return v;
    };
    if (arg === "--") continue;
    else if (arg === "--seed") seed = next();
    else if (arg === "--seasons") seasons = Number(next());
    else if (arg === "--league") league = next();
    else if (arg === "--out") out = next();
    else if (arg === "--no-trades" || arg === "--no-classes-ahead") readMoneyFlag(arg, next, off);
    else if (arg === "--development") development = true;
    else if (arg === "--injuries") injuries = true;
    else if (arg === "--personality") personality = true;
    else if (readAgingFlag(arg, next, agingFlags)) continue;
    else throw new SyntaxError(`unknown argument ${arg}`);
  }
  if (league === undefined) throw new SyntaxError("--league <file> is required (the stand-in league)");
  if (!Number.isInteger(seasons) || seasons < 1) throw new SyntaxError("--seasons must be a whole number, 1 or more");
  // The trade market and the early classes, on unless typed off (`withTradesOn`).
  const market = settleMoney(withTradesOn(off));
  if (personality && !development && !injuries) throw new SyntaxError("--personality needs --development or --injuries (the weekly mood runs in the players' walk)");
  const plain = seasonPlayers({ loaded: false, development, injuries, aging: seasonAging(agingFlags, { load: false, development, injuries }) });
  // ADR-102 step 6: the players' personality, every part (the teams' character reads in the draft among them).
  const players: (NonNullable<typeof plain> & { readonly personality?: boolean }) | undefined = plain !== undefined && personality ? { ...plain, personality: true } : plain;
  return { seed, seasons, league, out, market, players };
}

const fromCaller = (path: string) => resolve(process.env.INIT_CWD ?? process.cwd(), path);
const pct = (x: number | undefined) => `${(100 * (x ?? 0)).toFixed(1)}%`;

const args = parse(process.argv.slice(2));
const file = readStandInFile(readFileSync(fromCaller(args.league), "utf8"));
console.log(`draft-check: seed ${args.seed}, ${args.seasons} seasons, market ${moneyLabel(args.market) ?? "off"}`);
const named = args.players === undefined ? [] : [...(args.players.development ? ["growth", "aging"] : []), ...(args.players.injuries ? ["injuries"] : []), ...(args.players.personality ? ["personality"] : [])];
const rules = args.players === undefined ? "the players' steps off (nobody grows, ages or is hurt)"
  : `${named.length === 1 ? named[0] : `${named.slice(0, -1).join(", ")} and ${named[named.length - 1]}`} on`
    + (agingLabel(args.players) === undefined ? "" : ` (${agingLabel(args.players)})`);
console.log(`Players: ${rules}`);
const r = runDraftCheck({
  seed: args.seed, file, seasons: args.seasons, ...args.market, ...(args.players ? { players: args.players } : {}),
  onYear: (y) => console.log(`league year ${y.leagueYear} done (${y.seconds.toFixed(0)}s)`),
});
console.log(`\n${r.drafts} drafts`);
console.log("\nRound 1 by position group: ours vs NFL 2011-2024");
for (const g of Object.keys(r.roundOneShare)) console.log(`  ${g.padEnd(5)} ${pct(r.roundOneShare[g]).padStart(6)}  ${pct(NFL_DRAFT.roundOneShare[g]).padStart(6)}`);
console.log("\nStarter seasons over seasons on a 53, by round: ours vs NFL drafts 2011-2018");
for (const b of ["1", "2", "3", "4-7"]) console.log(`  round ${b.padEnd(4)} ${pct(r.starterRate[b]).padStart(6)}  ${pct(NFL_DRAFT.starterRate[b]).padStart(6)}`);
if (r.week8StarterRate) {
  console.log("\nEvery man on a 53 at week 8 who starts, by his draft round (men a team in brackets): ours vs NFL 2018-2024");
  const men = (x: number | undefined) => `(${(x ?? 0).toFixed(1)})`;
  for (const b of ["1", "2", "3", "4-7", "UDFA"]) {
    console.log(`  ${(b === "UDFA" ? "undrafted" : `round ${b}`).padEnd(10)} ${pct(r.week8StarterRate[b]).padStart(6)} ${men(r.week8MenPerTeam?.[b]).padStart(6)}`
      + `  ${pct(NFL_DRAFT.week8StarterRate[b]).padStart(6)} ${men(NFL_DRAFT.week8MenPerTeam[b]).padStart(6)}`);
  }
}
console.log("\nEver a starter (drafts with 3+ seasons played): ours vs NFL");
for (const b of ["1", "2", "3", "4-7"]) console.log(`  round ${b.padEnd(4)} ${pct(r.everStarter[b]).padStart(6)}  ${pct(NFL_DRAFT.everStarter[b]).padStart(6)}`);
console.log("\nEach draft: compensatory picks (clubs), waiver claims on the cut-down day before it");
for (const y of r.perYear) console.log(`  ${y.draft}: ${y.compPicks} (${y.compClubs} clubs), ${y.waiverClaims} claims`);
if (args.out) {
  writeFileSync(fromCaller(args.out), JSON.stringify({
    seed: args.seed, league: args.league, market: args.market, ...(args.players ? { players: args.players } : {}), nfl: NFL_DRAFT, ...r,
  }, null, 2));
  console.log(`Saved ${fromCaller(args.out)}`);
}
