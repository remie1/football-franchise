/**
 * `pnpm --filter @ff/attributes standin-pocket-feel -- [--league <file>] [--check]`
 *
 * The thin wrapper: the command is `runStandinPocketFeel` (`pocketFeelCommand.ts`, where its flags are told).
 * On a refusal it prints the message alone, never the error object or its stack.
 */
import { runStandinPocketFeel } from "./pocketFeelCommand.js";

try {
  runStandinPocketFeel(process.argv.slice(2), { log: (line) => console.log(line) });
} catch (e: unknown) {
  console.error(e instanceof Error ? e.message : "standin-pocket-feel stopped");
  process.exit(1);
}
