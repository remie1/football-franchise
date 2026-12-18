/**
 * `pnpm --filter @ff/attributes standin-seasons -- [--league <file>] [--fetch | --snapshot <dir>] [--cache <dir>] [--dry-run]`
 *
 * The thin wrapper: the command is `runStandinSeasons` (`seasonsCommand.ts`, where its flags are told).
 * On a refusal it prints the message alone, never the error object or its stack, so nothing but what the
 * message names (a check, a slot, a path or a count) reaches the terminal.
 */
import { runStandinSeasons } from "./seasonsCommand.js";

runStandinSeasons(process.argv.slice(2), { now: new Date(), log: (line) => console.log(line) }).catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : "standin-seasons stopped");
  process.exit(1);
});
