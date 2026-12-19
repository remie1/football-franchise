/**
 * `pnpm --filter @ff/attributes standin-personality -- --contracts <historical_contracts.parquet> [--league <file>] [--fetch | --snapshot <dir>] [--cache <dir>] [--dry-run | --check]`
 *
 * The thin wrapper: the command is `runStandinPersonality` (`personalityCommand.ts`, where its flags are told).
 * On a refusal it prints the message alone, never the error object or its stack, so nothing but what the
 * message names (a check, a path or a count) reaches the terminal.
 */
import { runStandinPersonality } from "./personalityCommand.js";

runStandinPersonality(process.argv.slice(2), { now: new Date(), log: (line) => console.log(line) }).catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : "standin-personality stopped");
  process.exit(1);
});
