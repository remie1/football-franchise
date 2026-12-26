/**
 * `pnpm --filter @ff/calibration season -- --seed <seed> [--season 2027] [--caller v5] [--engine-rules <name>] [--out <file>]`
 *   `[--rosters generated|flat|standin] [--league <file>] [--team-sd <n>] [--stop-after <week> | playoffs:<week>] [--save <file>]`
 *   `[--development] [--injuries] [--aging position|ability] [--ability-curves D|B] [--technique-knee] [--smarts-snaps <n>] [--growth standard|curve]`
 *   `[--injury-risk group|spot] [--no-healing-by-age] [--per-contact <n>] [--durability-per-point <x>] [--keep-injury-record]`
 *   `[--retirement unsigned|choice] [--free-agents-retire] [--let-go-stop] [--hurt-retire] [--deal-rates] [--ability-rules]`
 * `pnpm --filter @ff/calibration season -- --load <file> [--caller v5] [--stop-after …] [--save <file>]`
 *
 * Plays a whole season (272 games plus the playoffs) through the real sim, prints the final
 * standings and the champion, and with `--out` saves the season (schedule, results, standings,
 * bracket, and the season's event stream) as JSON.
 *
 * Save and load: `--stop-after 9` stops after the last day of regular-season week 9 (`playoffs:2`
 * after playoff week 2), and `--save` writes a save file. `--load` carries on from one; the games
 * it holds are read from it, not played again. A save records the play-caller version that played it
 * (E1): `--load` carries on with that version, and refuses a different `--caller` unless
 * `--switch-caller` is given.
 *
 * Engine rules (ADR-089 §9, petition P1): `--engine-rules <name>` plays a new league under that rules
 * bundle (`legacy`, the default; `pocket-1.s1`, step 1's design bundle; `pocket-1.s2`, step 2's:
 * must act per rusher, the forcing point at 0.5 s and the warning at 1.0 s; or `pocket-1.s3`, step
 * 3's: men nobody blocked run on their own clock from their snap spots, a touched man is a late, weak
 * block, and any FRONT threat closes the climb lane; `pocket-1.s4`, step 4's, contact by approach
 * and the throwing motion, is named and refused before any game until petitions P6, P7 and P8 are
 * in contracts; `pocket-1.s5a`, step 5a's, his count's clean-pocket checklist, the drop floor and
 * the three fitted read-system deltas, since the 5a fit is recorded; `pocket-1.s6`, step 6's, his
 * outs on the interim clock S theta 11, since its bundle is recorded). A save also records the
 * rules that played it when they are not `legacy`, as `<name>@<overlay digest>` (K18 (a)); `--load`
 * carries on under the save's rules (none recorded: `legacy`), refuses rules this version cannot
 * play as written, and refuses a `--engine-rules` that differs from the save's. `--out` records the
 * caller and the rules that played (`src/season/stamp.ts`).
 *
 * News (ADR-082 R2): each week's top headlines print as the season plays, as the news command
 * prints them from a saved season. Carrying on from a save prints only the weeks after it.
 *
 * Rosters (ADR-079): each team plays with its own made-up squad unless `--rosters flat`; with
 * squads, `--out` also saves the players and each team's hidden strength. Squads are rebuilt
 * from the world seed: a save stores the players, but `--load` rebuilds them and uses squads when
 * the saved teams have rosters, the flat league when they do not. A save does not record `--team-sd`, so the
 * two cannot be combined.
 *
 * Stand-ins (ADR-088): `--league <file>` (with or without `--rosters standin`) plays the real NFL's
 * stand-ins from a league file written by `pnpm --filter @ff/attributes import-real`. Not with
 * `--save` or `--team-sd` yet. With `--development` or `--injuries` the stand-ins play the file's own
 * season (its ages and injuries are that season's), and a different `--season` is refused; with
 * both off, the season is the default, as before.
 *
 * Coaches (ADR-080; ADR-078 R1 amendment 2): a new league's coaches are made from the world seed at
 * the start, with their made-up history, and `--save` keeps them. `--load` carries on with the saved
 * coaches. Coaches do not touch the games yet.
 *
 * Players (ADR-087): `--development` (growth and aging) and `--injuries` switch on the players'
 * weekly steps, alone or together; both are off by default, and off the season is exactly today's.
 * With either on, the season runs on through the offseason to the end of the league year, hurt
 * players sit out, coaches set their depth charts each week, and teams short of a player call up a
 * man from their own practice squad (the stand-in league carries squads), else sign a street free
 * agent. `--save` then keeps the players as they are that day and what happened to
 * them, and `--load` carries on with the save's own switches. Truth-layer events (true ratings,
 * ADR-087 §7) never reach the news or `--out`. Not with `--rosters flat`, which has no squads. The
 * stand-in league's growth records and copied injuries come with the file
 * (`pnpm --filter @ff/attributes standin-development`, ADR-087 §2.5); each is read only with its switch.
 * Each computer head coach sizes up his hopes after each week's games and moves his lineup (ADR-094
 * §9: a look at the young men, a desperate shake-up); on by default, `--no-lineup-hopes` (with either)
 * turns it off. Not kept in saves, so a `--load` plays it unless the flag is given again.
 * `--aging ability` (with `--development`) ages the players by ability group, not by position (ADR-087
 * §12; `--ability-curves`, `--technique-knee` and `--smarts-snaps` tune it, `--growth curve` gives each man
 * his own hidden growth curve, §12.13, `agingFlags.ts`); the
 * default `--aging position` is exactly today's. `--injury-risk spot` (with `--injuries`; ADR-087
 * §12.3.1, AB5) reads injury risk by each man's depth-chart key with the measured age factor; the
 * default `--injury-risk group` is exactly today's; the spot path also plays §12.3.3-12.3.4's lengths
 * and marks (AB6: the concussion repeat rule and mark, slower back and rib healing at 31 and over), and
 * takes two tuning switches, `--no-healing-by-age` (AB9-T6) and `--per-contact <n>` (wear from contact,
 * AB9-T5, with `--aging ability` too; default 0). `--durability-per-point <x>` (with `--injuries`, on
 * either path; the AB9 refit's step S3) scales injury risk by durability x in log-risk a point, not
 * today's 0.02, with the league's level held; 0.02 is the default. `--keep-injury-record` (with
 * `--injuries`, on either path; the AB9 refit's injury record, for the GM read) keeps each man's own
 * injury record by season, O and E, in the steps' memory (and so in a save), and changes nothing else;
 * off by default. `--retirement choice` (with either switch; ADR-087 §12.4, AB8) lets players retire
 * by their own choice at three moments a year, on top of the unsigned rule; the default
 * `--retirement unsigned` is exactly today's. `--ability-rules` is the shorthand for
 * all three (with `--development` and `--injuries`). A save records the options when not the default, and `--load`
 * carries on under them; `--out` names them too (`aging`, only when not the default, so a default
 * run's file is as before).
 *
 * Mood (ADR-096 step 2): `--mood`, with `--development` or `--injuries`, adds the fans' and media's
 * mood to the walk: a `PUBLIC_MOOD_UPDATED` per team after each game and at the offseason's big
 * moments, kept on the teams and in the steps' memory, so `--save` keeps it and `--load` carries on
 * with it. Off by default; off, the season is exactly today's.
 *
 * Personality (ADR-102 step 3): `--personality`, with `--development` or `--injuries`, turns the players'
 * personality on: each man's mood moves every week of the season by his needs (winning hides grievances, a
 * long injury surfaces them), each team's locker room is read once a week (a `LOCKER_ROOM_READ` for the team
 * and each position group, which the news desk reads for the locker-room storyline), each unit's acceptance
 * of its coach moves, the carousel's roster fit reads the players' own sheets, each president rolls his traits
 * and judges his head coach and GM by them (his patience scales his firing chances, his players' voice weighs
 * the room; ADR-102 step 5), and the stand-ins play the volatility `standin-personality` leaned. Kept in the steps' memory, so `--save` keeps it and `--load` carries
 * on with it. Off by default; off, the season is exactly today's.
 *
 * Mood out of the season (ADR-105 step 1): `--offseason-mood`, with `--personality`, keeps each man's mood
 * moving through the offseason, camp and the preseason by the needs that have facts then (money, loyalty,
 * coaching style, a successor drafted high or a big signing at his position, the course set at the meeting,
 * role clarity and the room), last season's winning fading through the spring and the room read again from
 * camp. Kept in the steps' memory, so `--save` keeps it and `--load` carries on with it. Off by default; off,
 * the season is exactly today's.
 *
 * Rehab plans (ADR-105 step 4): `--rehab-plans`, with `--personality` and `--injuries`, has each man out four weeks or
 * more choose whose rehab plan he follows: his team's doctors', one shared with his own people, or his own way, which
 * his head coach agrees to or fights, a rift (fines, a later return, a sour mood that keeps its voice in the room, and
 * his team's lower read of him). Kept in the steps' memory, so `--save` keeps it and `--load` carries on with it. Off
 * by default; off, the season is exactly today's.
 *
 * The retirement watch (ADR-105 step 5): `--retirement-watch`, with `--personality` and retiring by choice
 * (`--retirement choice`, or `--ability-rules`), has who retires lean on how much of a man's life football is and on
 * his mood, as many men as before, and has men heard thinking about it at the season's end: his team talks to him or
 * plans for his exit, and he goes, signs or comes back by camp. Kept in the steps' memory, so `--save` keeps it and
 * `--load` carries on with it. Off by default; off, the season is exactly today's.
 *
 * Players against an assistant (ADR-105 step 7): `--unit-complaints`, with `--personality`, has the leaders of a unit that
 * has rejected its offensive or defensive coordinator for weeks, and plays below its men, go to the head coach, who gives
 * the coordinator up or backs him; a head coach may also let one go with nobody asking. The best position coach on that
 * side finishes the year. Kept in the steps' memory, so `--save` keeps it and `--load` carries on with it. Off by default;
 * off, the season is exactly today's.
 *
 * The president's hand (ADR-105 step 8): `--presidents-hand`, with `--personality`, lets a hands-on president step in
 * himself; here, where no contracts are played, he picks the interim head coach when one goes in season, any coach on the
 * staff, and his GM's and head coach's views of him are kept. Kept in the steps' memory, so `--save` keeps it and `--load`
 * carries on with it. Off by default; off, the season is exactly today's.
 *
 * Off-field marks (ADR-105 step 10): `--off-field`, with `--personality`, has trouble with the law, the drug policies and
 * betting find a few men each year, at the real league's rates and whoever they are; the league or his own team suspends
 * a man, his GM stands by him or lets him go, and the public and the other teams remember. A suspended man is off the 53
 * for his games. Kept in the steps' memory, so `--save` keeps it and `--load` carries on with it. Off by default; off,
 * the season is exactly today's.
 *
 * Officials (ADR-093 step 1): a new league's 17 crews are made from the world seed, and each week's
 * games are given theirs as the season reaches them. `--save` keeps the crews and each game's crew,
 * and `--load` carries on with them, each saved game keeping its crew (`officiatingFor`); a save from
 * before crews carries on without any. The stand-in league plays its league file's 17 crews, copies
 * of the real NFL crews under made-up referee names (step 1b; attributes' `standin-officials`
 * command): as they stand in the file's season, or carried one winter into the next (for today's
 * file, 2026, or 2027, the default with both player switches off), and a line says which; any other
 * `--season` is refused, and a file without crews plays with drawn ones. The stand-in league still
 * cannot save. `--out` is unchanged. No game reads its crew until step 2, so until then a season
 * game's record shows no crew, whatever the save holds.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { compareStamps, DEFAULT_LEAGUE_RULES, isTruthLayerEvent, stampToString, type CalendarStamp, type StaffState } from "@ff/contracts";
import { buildLeague, buildStaff, capForecast, makeSave, readSave } from "@ff/franchise";
import { createNewsDesk, formatEdition } from "@ff/narrative";
import { CALLER_VERSIONS, DEFAULT_CALLER_VERSION, type CallerVersion } from "../caller/anticipate.js";
import { agingOf, officiatingFor, runRealSeason, seasonToPlay, standInOfficialsLine, type SeasonRosters } from "./realSeason.js";
import { pastInjuriesLine, readStandInFile } from "./standInLeague.js";
import { agingLabel, readAgingFlag, seasonAging, seasonPlayers, type AgingFlags } from "./agingFlags.js";
import { checkStamp, engineRulesDigestOf, LEGACY_RULES, rulesTunables } from "../pocket/rules.js";
import { savePlayedWith, seasonOutStamp, seasonRules } from "./stamp.js";
import { seasonHistory } from "./history.js";
import { readPastSeasons } from "./pastSeasons.js";
import { newsCards, type NewsCard } from "./newsCards.js";

function parse(argv: readonly string[]) {
  let seed: string | undefined;
  /** Only when typed: stand-ins with a switch on play their file's season (`standInSeason`). */
  let season: number | undefined;
  let callerVersion: CallerVersion | undefined;
  let out: string | undefined;
  let stopAfter: string | undefined;
  let save: string | undefined;
  let load: string | undefined;
  let switchCaller = false;
  let rosters: SeasonRosters | undefined;
  let teamStrengthSd: number | undefined;
  let leagueFile: string | undefined;
  let development = false;
  let injuries = false;
  let mood = false;
  let personality = false;
  let offseasonMood = false;
  let rehabPlans = false;
  let retirementWatch = false;
  let unitComplaints = false;
  let presidentsHand = false;
  let offField = false;
  let lineupHopes = true;
  let engineRules: string | undefined;
  const agingFlags: AgingFlags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    const next = (): string => {
      const v = argv[++i];
      if (v === undefined) throw new SyntaxError(`${arg} requires a value`);
      return v;
    };
    if (arg === "--") continue;
    else if (readAgingFlag(arg, next, agingFlags)) continue;
    else if (arg === "--seed") seed = next();
    else if (arg === "--season") season = Number(next());
    else if (arg === "--out") out = next();
    else if (arg === "--stop-after") stopAfter = next();
    else if (arg === "--save") save = next();
    else if (arg === "--load") load = next();
    else if (arg === "--switch-caller") switchCaller = true;
    else if (arg === "--development") development = true;
    else if (arg === "--injuries") injuries = true;
    else if (arg === "--mood") mood = true;
    else if (arg === "--personality") personality = true;
    else if (arg === "--offseason-mood") offseasonMood = true;
    else if (arg === "--rehab-plans") rehabPlans = true;
    else if (arg === "--retirement-watch") retirementWatch = true;
    else if (arg === "--unit-complaints") unitComplaints = true;
    else if (arg === "--presidents-hand") presidentsHand = true;
    else if (arg === "--off-field") offField = true;
    else if (arg === "--no-lineup-hopes") lineupHopes = false;
    else if (arg === "--engine-rules") engineRules = next();
    else if (arg === "--rosters") {
      const v = next();
      if (v !== "generated" && v !== "flat" && v !== "standin") throw new SyntaxError("--rosters must be generated, flat or standin");
      rosters = v;
    } else if (arg === "--league") leagueFile = next(); else if (arg === "--team-sd") {
      teamStrengthSd = Number(next());
      if (!(teamStrengthSd >= 0)) throw new SyntaxError("--team-sd must be a number, 0 or more");
    }
    else if (arg === "--caller") {
      const v = next();
      if (!(CALLER_VERSIONS as readonly string[]).includes(v)) throw new SyntaxError(`--caller must be one of ${CALLER_VERSIONS.join(", ")}`);
      callerVersion = v as CallerVersion;
    } else throw new SyntaxError(`unknown argument ${arg}`);
  }
  if (load !== undefined && seed !== undefined) throw new SyntaxError("--load takes its seed from the save; drop --seed");
  if (load === undefined && (seed === undefined || seed.trim() === "")) throw new SyntaxError("--seed is required");
  if (season !== undefined && !Number.isInteger(season)) throw new SyntaxError("--season must be a whole number");
  if (switchCaller && load === undefined) throw new SyntaxError("--switch-caller only applies with --load");
  // Before --league stands for --rosters standin below; without this, a --league beside --load would be read and then ignored.
  if (load !== undefined && leagueFile !== undefined) throw new SyntaxError("--load takes its rosters from the save; drop --league");
  if (load !== undefined && rosters !== undefined) throw new SyntaxError("--load takes its rosters from the save; drop --rosters");
  if (teamStrengthSd !== undefined && (load !== undefined || save !== undefined)) {
    throw new SyntaxError("a save does not record --team-sd; drop it to save or load");
  }
  if (leagueFile !== undefined && rosters === undefined) rosters = "standin";
  if (rosters === "standin" && leagueFile === undefined) throw new SyntaxError("--rosters standin needs --league <file>");
  if (leagueFile !== undefined && rosters !== "standin") throw new SyntaxError("--league is the stand-in league; it goes with --rosters standin");
  // ADR-088 R5: saves do not record which league file was played yet.
  if (rosters === "standin" && save !== undefined) throw new SyntaxError("a save cannot hold the stand-in league yet; drop --save");
  if (rosters === "standin" && teamStrengthSd !== undefined) throw new SyntaxError("the stand-in league has no hidden team strength (ADR-088 Q8); drop --team-sd");
  if ((development || injuries) && load !== undefined) throw new SyntaxError("--load carries on with the save's own --development and --injuries; drop them");
  if ((development || injuries) && rosters === "flat") throw new SyntaxError("--development and --injuries need squads; --rosters flat has none");
  if (mood && load !== undefined) throw new SyntaxError("--load carries on with the save's own mood; drop --mood");
  if (mood && !development && !injuries) throw new SyntaxError("--mood needs --development or --injuries (mood runs in the players' walk)");
  if (personality && load !== undefined) throw new SyntaxError("--load carries on with the save's own personality; drop --personality");
  if (personality && !development && !injuries) throw new SyntaxError("--personality needs --development or --injuries (the weekly mood runs in the players' walk)");
  if (offseasonMood && load !== undefined) throw new SyntaxError("--load carries on with the save's own mood out of the season; drop --offseason-mood");
  if (offseasonMood && !personality) throw new SyntaxError("--offseason-mood needs --personality (it keeps the weekly mood moving out of the season)");
  if (rehabPlans && load !== undefined) throw new SyntaxError("--load carries on with the save's own rehab plans; drop --rehab-plans");
  if (rehabPlans && !personality) throw new SyntaxError("--rehab-plans needs --personality (the plans read the players' moods and sheets)");
  if (rehabPlans && !injuries) throw new SyntaxError("--rehab-plans needs --injuries (with no injuries there is nothing to rehab)");
  if (retirementWatch && load !== undefined) throw new SyntaxError("--load carries on with the save's own retirement watch; drop --retirement-watch");
  if (retirementWatch && !personality) throw new SyntaxError("--retirement-watch needs --personality (it reads the players' moods and how much football is to them)");
  if (presidentsHand && load !== undefined) throw new SyntaxError("--load carries on with the save's own president's hand; drop --presidents-hand");
  if (presidentsHand && !personality) throw new SyntaxError("--presidents-hand needs --personality (the presidents' traits and the staffs' views come from it)");
  if (unitComplaints && load !== undefined) throw new SyntaxError("--load carries on with the save's own unit complaints; drop --unit-complaints");
  if (unitComplaints && !personality) throw new SyntaxError("--unit-complaints needs --personality (the units' acceptance of their coaches and the players' moods come from it)");
  if (offField && load !== undefined) throw new SyntaxError("--load carries on with the save's own off-field marks; drop --off-field");
  if (offField && !personality) throw new SyntaxError("--off-field needs --personality (the marks move the players' moods, and their GMs' tolerances answer them)");
  if (!lineupHopes && load === undefined && !(development || injuries)) throw new SyntaxError("--no-lineup-hopes needs --development or --injuries (the coaches set depth charts only with the players' steps)");
  // ADR-087 §12.1 (AB3): the aging options; a save carries on under its own (`seasonAging` refuses the rest).
  const aging = seasonAging(agingFlags, { load: load !== undefined, development, injuries });
  if (retirementWatch && aging?.retirement !== "choice") throw new SyntaxError("--retirement-watch needs players who retire by their own choice (--retirement choice, or --ability-rules)");
  return { seed, season, callerVersion, out, stopAfter, save, load, switchCaller, rosters, teamStrengthSd, leagueFile, development, injuries, lineupHopes, mood, personality, offseasonMood, rehabPlans, retirementWatch, unitComplaints, presidentsHand, offField, engineRules, aging };
}

function stopDay(text: string, season: number): CalendarStamp {
  const m = /^(?:(playoffs):)?(\d+)$/i.exec(text);
  if (!m) throw new SyntaxError("--stop-after takes a week number, or playoffs:<week>");
  return { season, phase: m[1] ? "PLAYOFFS" : "REGULAR_SEASON", week: Number(m[2]), day: 7 };
}

// A relative path is from the folder the command was typed in, not this package's, where pnpm runs
// it; so `--out season.json` here and the news command's `--season season.json` agree.
const fromCaller = (path: string) => resolve(process.env.INIT_CWD ?? process.cwd(), path);

/** The steps whose events a save keeps (S1), each emitted again on its day when the season carries on. */
const STEP_PREFIXES = ["players:", "staff:", "meeting:", "mood:", "personality:"] as const;

/** Traits are a Set; JSON gets them as a list. */
const listTraits = (_k: string, v: unknown): unknown => (v instanceof Set ? [...v] : v);

const args = parse(process.argv.slice(2));
const started = Date.now();
const loaded = args.load === undefined ? undefined : readSave(readFileSync(fromCaller(args.load), "utf8"));
const seed = loaded?.save.worldSeed ?? args.seed!;
// The stand-in league is read first: with a player switch on it sets the season (its own), which the
// coaches, the stop day and the season all use (ADR-087 §2.5; `seasonToPlay`, below).
const standIn = args.leagueFile === undefined ? undefined : readStandInFile(readFileSync(fromCaller(args.leagueFile), "utf8"));
const savedCaller = loaded?.save.playedWith?.caller;
if (savedCaller !== undefined && !(CALLER_VERSIONS as readonly string[]).includes(savedCaller)) {
  throw new Error(`This save was played with caller ${savedCaller}, which this version does not have`);
}
if (savedCaller !== undefined && args.callerVersion !== undefined && args.callerVersion !== savedCaller && !args.switchCaller) {
  throw new Error(`This save was played with caller ${savedCaller}; carrying on with ${args.callerVersion} needs --switch-caller`);
}
const callerVersion: CallerVersion = args.callerVersion ?? (savedCaller as CallerVersion | undefined) ?? DEFAULT_CALLER_VERSION;
// ADR-089 P1, K18: a new league plays the rules it names (default legacy); a save carries on under its
// own (absent: legacy), and a different --engine-rules is refused. Checked before any game (S1).
const engineRules = seasonRules(loaded?.save, args.engineRules);
const gameTunables = checkStamp(rulesTunables(engineRules), engineRules, "season");
const rosters: SeasonRosters = loaded
  ? (loaded.league.teams.some((t) => t.roster.length > 0) ? "generated" : "flat")
  : (args.rosters ?? "generated");
if (loaded) console.log(`Loaded ${args.load}: ${loaded.save.world.season?.results.length ?? 0} games already played`);

// The desk reads the season as it plays (ADR-082 R2). A resumed run replays from day one, so the
// desk sees the weeks the save holds too; their headlines were printed when they were played.
type Desk = ReturnType<typeof createNewsDesk>;
const base = loaded?.league ?? buildLeague(seed);
// ADR-087: the players' switches, from the command line or, carrying on, from the save.
const savedSwitches = loaded?.development?.people.playerMemory?.switches;
// The aging options (AB3) join them only when not the default, so a default run passes what it did before.
const switched = seasonPlayers({
  loaded: loaded !== undefined, ...(savedSwitches ? { saved: savedSwitches } : {}),
  development: args.development, injuries: args.injuries, aging: args.aging,
});
// ADR-094 §9: the coaches' lineup choices run by default; `--no-lineup-hopes` turns them off (not kept in saves).
const hoped = switched !== undefined && !args.lineupHopes ? { ...switched, lineupHopes: false } : switched;
// ADR-102 step 3: the players' personality, from the command line or, carrying on, from the save (its memory says it ran).
const personality = loaded ? loaded.development?.people.playerMemory?.personality !== undefined : args.personality;
// ADR-105 step 1: mood out of the season, from the command line or, carrying on, from the save (its memory says it ran).
const offseasonMood = loaded ? loaded.development?.people.playerMemory?.personality?.offseason === true : args.offseasonMood;
// ADR-105 step 4: rehab plans, from the command line or, carrying on, from the save (its memory says it ran).
const rehabPlans = loaded ? loaded.development?.people.playerMemory?.personality?.rehabPlans === true : args.rehabPlans;
// ADR-105 step 5: the retirement watch, from the command line or, carrying on, from the save (its memory says it ran).
const retirementWatch = loaded ? loaded.development?.people.playerMemory?.personality?.retirementWatch === true : args.retirementWatch;
// ADR-105 step 7: units' complaints, from the command line or, carrying on, from the save (its memory says it ran).
const unitComplaints = loaded ? loaded.development?.people.playerMemory?.personality?.units !== undefined : args.unitComplaints;
// ADR-105 step 8: the president's hand, from the command line or, carrying on, from the save (its memory says it ran).
const presidentsHand = loaded ? loaded.development?.people.playerMemory?.personality?.presidentsHand === true : args.presidentsHand;
// ADR-105 step 10: off-field marks, from the command line or, carrying on, from the save (its memory says they ran).
const offField = loaded ? loaded.development?.people.playerMemory?.personality?.offField === true : args.offField;
const players = hoped !== undefined && personality
  ? {
    ...hoped, personality: true, ...(offseasonMood ? { offseasonMood: true } : {}), ...(rehabPlans ? { rehabPlans: true } : {}),
    ...(retirementWatch ? { retirementWatch: true } : {}), ...(unitComplaints ? { unitComplaints: true } : {}),
    ...(presidentsHand ? { presidentsHand: true } : {}), ...(offField ? { offField: true } : {}),
  } : hoped;
if (personality) console.log("Personality: weekly mood by each man's needs, the locker room read each week, the coaches' acceptance (ADR-102 step 3), the presidents' patience and players' voice (step 5)");
if (offseasonMood) console.log("Mood out of the season: moods keep moving through the offseason, camp and the preseason, the room read again from camp (ADR-105 §9, step 1)");
if (rehabPlans) console.log("Rehab plans: the men out four weeks or more choose whose plan they follow, their team's doctors' or their own (ADR-105 §6, step 4)");
if (retirementWatch) console.log("Retirement watch: who retires leans on how much football is to him and his mood, and men are heard thinking about it at the season's end (ADR-105 §7, step 5)");
if (unitComplaints) console.log("Unit complaints: a unit that rejects its coordinator may go to the head coach about him, and coordinators may be let go in season (ADR-105 §10.1, step 7)");
if (presidentsHand) console.log("The president's hand: a hands-on president may pick the interim head coach himself when one goes in season (ADR-105 §10.2, step 8)");
if (offField) console.log("Off-field marks: trouble with the law, drugs and betting at the real league's rates, suspensions, and what his team and the public make of it (ADR-105 §11, step 10)");
const agingName = players === undefined ? undefined : agingLabel(players);
if (agingName !== undefined) {
  const rules = [
    players?.aging === "ability" ? "players age by ability" : "", players?.injuryRisk === "spot" ? "injury risk follows the depth-chart spot" : "",
    players?.healingByAge === false ? "back and rib healing flat with age" : "",
    players?.perContact !== undefined ? `wear from contact (${players.perContact} years a contest past the free count)` : "",
    players?.durabilityPerPoint !== undefined ? `injury risk by durability ${players.durabilityPerPoint} in log-risk a point, the level held` : "",
    players?.keepInjuryRecord === true ? "each man's injury record kept (O and E by season)" : "",
    players?.retirement === "choice" ? "players retire by their own choice too" : "",
  ];
  console.log(`New rules: ${rules.filter(Boolean).join(", ")} (${agingName}; ADR-087 §12)`);
}
// ADR-096 step 2: fan and media mood, from the command line or, carrying on, from the save (its memory says it ran).
const mood = loaded ? loaded.development?.people.playerMemory?.mood !== undefined : args.mood;
// The season the run plays, worked out once, as `runRealSeason` does, for the coaches and the stop day too.
const season = loaded?.save.calendar.season
  ?? seasonToPlay({ rosters, ...(standIn === undefined ? {} : { standIn }), ...(players ? { players } : {}), ...(args.season === undefined ? {} : { season: args.season }) });
// A save from before coaches were kept has none; it carries on without them rather than inventing a staff mid-season.
// With the players' switches on, each head coach also gets his depth-chart leanings (ADR-087 C1).
const staff = loaded ? loaded.staff : { world: buildStaff(base, { firstSeason: season, ...(players ? { lineups: true } : {}) }).world };
// ADR-084: the news desk's coaching beat starts from who sits where and how the staffs feel today.
const SEATED = new Set(["HEAD_COACH", "OC", "DC", "STC", "GM"]); // ADR-094 step 5: the GM sits on the beat
// ADR-100 step 2: with the season he took his seat (his current job's first season), for END_OF_AN_ERA.
const seatSince = (s: StaffState) => s.career.find((j) => j.lastSeason === undefined && j.team === s.teamId && j.role === s.role)?.firstSeason;
const coaching = staff ? {
  seats: staff.world.staff
    .filter((s) => s.teamId !== undefined && s.retiredAfter === undefined && SEATED.has(s.role))
    .map((s) => {
      const since = seatSince(s);
      return { id: s.id, team: s.teamId!, role: s.role, ...(since === undefined ? {} : { since }) };
    }),
  views: (staff.relationships ?? []).map((v) => ({ from: v.from, of: v.of, score: v.score })),
} : undefined;
// ADR-100 §12: a new stand-in league playing its file's season starts with the real past `standin-seasons`
// wrote beside the file, when there is one; ADR-100 S2: a loaded save carries on with the seasons it kept.
const past = loaded === undefined && standIn !== undefined && args.leagueFile !== undefined && season === standIn.season
  ? readPastSeasons(fromCaller(args.leagueFile), standIn.season, standIn.league.teams.map((t) => t.id))
  : undefined;
if (past?.path !== undefined && past.seasons.length > 0) {
  console.log(`Past seasons: ${past.seasons.length}, ${past.seasons[0]!.season}-${past.seasons.at(-1)!.season}, the real league's (ADR-100 §12)`);
}
const kept = loaded?.save.history?.seasons ?? past?.seasons ?? [];
// ADR-100 step 3: a card for each man, for the players' storylines: who he is, whether he starts and, in the stand-in league, what his deal pays.
let cards: NewsCard[] | undefined;
let desk: Desk | undefined;
const printNews = (editions: ReturnType<Desk["take"]>) => {
  for (const e of editions) {
    if (loaded && compareStamps(e.at, loaded.save.calendar) <= 0) continue;
    console.log(`\n${formatEdition(e, desk!.scoreLine)}`);
  }
};
// ADR-093 step 1: a new league makes its crews; a save carries on with its own; a save from before
// crews has none and plays on without them, as a save from before coaches carries on without coaches.
// Step 1b: the stand-in league plays its file's crews, in the season the run plays (any other is refused).
const officiating = officiatingFor(loaded?.save, standIn === undefined ? undefined : { file: standIn, season });
const officialsLine = standInOfficialsLine(standIn, officiating, season);
if (officialsLine !== undefined) console.log(officialsLine);
// ADR-087 AB7: on the spot path, how many men's past injuries (P8) franchise seeds from the file.
const pastLine = pastInjuriesLine(standIn, players);
if (pastLine !== undefined) console.log(pastLine);
const { league, rated, run } = runRealSeason({
  seed, season, callerVersion, rosters, league: base,
  ...(standIn === undefined ? {} : { standIn }),
  ...(args.teamStrengthSd === undefined ? {} : { teamStrengthSd: args.teamStrengthSd }),
  ...(loaded ? { rules: loaded.rules, ...(loaded.save.world.season ? { resumeFrom: loaded.save.world.season } : {}) } : {}),
  ...(officiating ? { officiating } : {}),
  ...(args.stopAfter ? { stopAfter: stopDay(args.stopAfter, season) } : {}),
  // ADR-084 step 1: with the players' switches on, the coaches change after the playoffs and their views drift.
  ...(players ? { players, ...(staff ? { coaching: staff } : {}), ...(mood ? { mood: true } : {}) } : {}),
  ...(players && loaded?.development ? { resume: {
    people: { ...loaded.development.people, ...(staff ? { staff: staff.world.staff, coaching: staff } : {}) },
    events: loaded.development.events, through: loaded.save.calendar,
  } } : {}),
  // A legacy season passes nothing, as before; any other plays its bundle in every game.
  ...(engineRules === LEGACY_RULES ? {} : { game: { tunables: gameTunables } }),
  // ADR-100 S2: a save made after this season's champion was decided sends its kept record again.
  ...(kept.length > 0 ? { recorded: kept } : {}),
  onStart: (squads) => {
    cards = newsCards(squads, standIn?.contracts === undefined ? undefined : { contracts: standIn.contracts, cap: capForecast(seed)(season) });
  },
  onEvent: (envelope, schedule) => {
    if (isTruthLayerEvent(envelope.event)) return; // true ratings never reach the news (ADR-087 §7)
    // ADR-100 S1: the storylines a loaded save kept carry on. This season's own open again as its events come from day one.
    const storylines = loaded?.save.world.narrativeState?.storylines.filter((s) => s.opened.season < season);
    desk ??= createNewsDesk({
      seed, structure: base.structure, teams: base.teams, schedule, ...(coaching ? { staff: coaching.seats, views: coaching.views } : {}), ...(storylines ? { storylines } : {}),
      // ADR-100 S2: the league's past seasons, for droughts, dynasties and what each team was expected to win.
      ...(kept.length > 0 ? { seasons: kept } : {}),
      ...(cards === undefined ? {} : { players: cards }),
    });
    printNews(desk.take(envelope));
  },
});
if (desk) printNews(desk.finish());
const name = new Map(league.teams.map((t) => [String(t.id), t.displayName]));

for (const d of league.structure.divisions) {
  console.log(`\n${d.name}`);
  for (const r of run.state.standings.filter((row) => d.teams.includes(row.team)).sort((a, b) => a.divisionRank - b.divisionRank)) {
    const o = r.overall;
    console.log(`  ${name.get(String(r.team))!.padEnd(28)} ${o.wins}-${o.losses}${o.ties ? `-${o.ties}` : ""}  PF ${r.pointsFor}  PA ${r.pointsAgainst}`);
  }
}
const took = `${run.state.results.length} games in ${((Date.now() - started) / 1000).toFixed(0)}s`;
const champion = run.state.bracket?.champion;
if (run.complete) console.log(`\nChampion: ${name.get(String(champion))} (${took})`);
else console.log(`\nStopped after ${stampToString(run.calendar)} (${took})${champion === undefined ? "" : `; champion ${name.get(String(champion))}`}`);
if (args.save) {
  const path = fromCaller(args.save);
  // With the players' switches on, the people as they are today, and what the players' steps did (S1).
  const people = players ? run.people : undefined;
  // The coaches as the run left them (changed by the carousel once the playoffs are over).
  const coaches = people?.coaching ?? staff;
  const squad = people ? { players: people.players } : rated === undefined ? {} : { players: rated.league.players };
  const development = people ? {
    league: { ...league, teams: people.teams },
    development: {
      events: (run.stepEvents ?? []).filter((e) => STEP_PREFIXES.some((prefix) => e.step.startsWith(prefix))).map((e) => e.envelope),
      depthMemory: people.playerMemory ?? (() => { throw new Error("the players' steps left no memory to save"); })(),
    },
  } : { league };
  const save = makeSave({
    ...development, calendar: run.calendar, season: run.state, createdBy: "calibration season", playedWith: savePlayedWith(callerVersion, engineRules),
    rules: loaded?.rules ?? DEFAULT_LEAGUE_RULES, ...squad, ...(coaches ? { staff: coaches } : {}), ...(people?.meetings ? { meetings: people.meetings } : {}),
    // ADR-093 F7: the crews and each game's crew so far, when the season has them.
    ...(run.officiating ? { officiating: run.officiating } : {}),
    // ADR-100 S1: the news desk's storylines, live and ended, so the next season's carry on.
    ...(desk ? { storylines: desk.storylines() } : {}),
    // ADR-100 S2: the league's finished seasons, this one's too once its champion is decided.
    seasons: seasonHistory(kept, run.events),
  });
  writeFileSync(path, JSON.stringify(save, listTraits, 2));
  console.log(`Saved ${path}`);
}
if (args.out) {
  const path = fromCaller(args.out);
  const squads = rated === undefined ? {} : { rosters: rated.id, players: rated.league.players, ratedProvenance: rated.league.provenance };
  // The event stream rides along so the news desk (ADR-082) can read the season the way it happened.
  // Truth-layer events stay out: the viewer and the news never load them (ADR-087 §7).
  const events = players ? run.events.filter((e) => !isTruthLayerEvent(e.event)) : run.events;
  // ADR-089 §9: what played, caller and rules, beside the season (O11: always written).
  const playedBy = seasonOutStamp(callerVersion, engineRules, engineRulesDigestOf(engineRules));
  // ADR-087 §12.1: the aging options it played under, only when not the default (a default run's file is as before).
  const aging = agingName === undefined ? {} : { aging: agingOf(players) };
  writeFileSync(path, JSON.stringify({ seed, ...playedBy, ...aging, league, season: run.state, events, ...squads, ...(coaching ? { coaching } : {}), ...(cards ? { cards } : {}) }, listTraits, 2));
  console.log(`Saved ${path}`);
}
