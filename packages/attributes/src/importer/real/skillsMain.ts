/**
 * `pnpm --filter @ff/attributes standin-skills [-- --league <file>] [--fetch | --snapshot <dir>] [--cache <dir>] [--dry-run | --check]`
 *
 * The thin wrapper: the command is `runStandinSkills` (`skillsCommand.ts`, where its flags are told).
 * On a refusal it prints the message alone, never the error object or its stack.
 */
import { runStandinSkills } from "./skillsCommand.js";

runStandinSkills(process.argv.slice(2), { now: new Date(), log: (line) => console.log(line) }).catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : "standin-skills stopped");
  process.exit(1);
});
