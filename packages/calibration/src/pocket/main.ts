/**
 * The `pocket` script's entry point (ADR-089 steps 0, 1, 2, 3, 4, 5a, 5b, 6 and 7):
 * `pnpm --filter @ff/calibration pocket -- --step 0 [--write-filed <filing.json>] [--out <file.json>]`;
 * `pnpm --filter @ff/calibration pocket -- --step 1 [--arms A1,A2] [--shard i/n] [--cache <dir>] [--seed-set 1|2] [--report <file.md>] [--out <file.json>]`;
 * `pnpm --filter @ff/calibration pocket -- --step 1 --digests --out <file.json>`;
 * `pnpm --filter @ff/calibration pocket -- --step 2 [--arms A1,B3] [--shard i/n] [--cache <dir>] [--seed-set 1|2] [--report <file.md>] [--out <file.json>]`;
 * `pnpm --filter @ff/calibration pocket -- --step 2 --digests --out <file.json>`;
 * `pnpm --filter @ff/calibration pocket -- --step 2 [--arms A1] [--cache <dir>] [--seed-set 1|2] --m2`;
 * `pnpm --filter @ff/calibration pocket -- --step 3 [--arms C1,C2] [--shard i/n] [--cache <dir>] [--seed-set 1|2] [--report <file.md>] [--out <file.json>]`;
 * `pnpm --filter @ff/calibration pocket -- --step 3 --digests --out <file.json>`;
 * `pnpm --filter @ff/calibration pocket -- --step 3 [--arms C1,C2] [--cache <dir>] [--seed-set 1|2] --part1`;
 * `pnpm --filter @ff/calibration pocket -- --step 4 [--arms D1,D6] [--shard i/n] [--cache <dir>] [--seed-set 1|2] [--report <file.md>] [--out <file.json>]`;
 * `pnpm --filter @ff/calibration pocket -- --step 4 --digests --out <file.json>`;
 * `pnpm --filter @ff/calibration pocket -- --step 4 [--arms D1,D6] [--cache <dir>] [--seed-set 1|2] --part1`
 * (P6, P7 and P8 are in contracts and AM-6 and AM-7 are filed, ADR-089 Appendix H, H.7 to H.9;
 * a cut amendments file or a withheld petition is still refused by name);
 * `pnpm --filter @ff/calibration pocket -- --step 5a --fit [--shard i/n] --out <fit.json>`;
 * `pnpm --filter @ff/calibration pocket -- --step 5a [--shard i/n] [--report <file.md>] [--out <file.json>]`;
 * `pnpm --filter @ff/calibration pocket -- --step 5b [--shard i/n] [--after-owner <ts>] [--report <file.md>] [--out <file.json>]`;
 * `pnpm --filter @ff/calibration pocket -- --step 5b --reselect --from <file.json>`;
 * `pnpm --filter @ff/calibration pocket -- --step 5b --digests --out <file.json>`, and R-1 at the selection
 * commit, `--step 5b --pass 2 --digests --out <file.json>` (AM-25, `step5bSecond.ts`);
 * `pocket -- --step 8a [--shard i/n] [--arms U0,U3]`, `--step 8a --digests --out <file.json>` and `--step 8a --grade` (`step8aCommand.ts`);
 * `pocket -- --named --digests --out <file.json>`, R-1 for `pocket-1.s6l` and `pocket-1.s7l` (`namedDigests.ts`);
 * the second pass's plays and fresh bases, `--step 5b --pass 2 [--shard i/n]` and `--fresh-base F0|H0W`, in `step5bPass2.ts`;
 * (the fit and its literal are recorded, so the 5a gate, plan §9 item 10, passes and 5a plays, its
 * records final; the gate refuses the graded 5b run by the owner's Wait until step 7, while `--digests`
 * plays through the 5a gate and `--reselect` plays nothing; `--step 5` names neither half and is
 * refused);
 * `pnpm --filter @ff/calibration pocket -- --step 6 [--shard i/n] [--report <file.md>] [--out <file.json>]`,
 * `--step 6 --fresh-base 1|2 --out <file.json>` and `--step 6 --digests --out <file.json>` (step 6's
 * gate, step-6 plan §10.3, is open in this build since `pocket-1.s6` is recorded, so each plays);
 * `pnpm --filter @ff/calibration pocket -- --step 7 [--shard i/n] [--report <file.md>] [--out <file.json>]`
 * and `--step 7 --digests --out <file.json>` (step 7's gate, step-7 plan §10.3, refuses in this build,
 * naming what it waits for, and nothing plays: the harness is K2's).
 * The arguments and step 0 live in `step0.ts`, step 1 in `step1.ts`, step 2 in `step2.ts`, step 3
 * in `step3.ts`, step 4 in `step4.ts`, step 5 in `step5.ts` (the fit in `fit5a.ts`, R-7 in
 * `reselect.ts`), step 6's gate and harness in `step6.ts`, step 7's gate in `step7.ts`, where they
 * are tested.
 */
import { pocketCommand } from "./step0.js";

pocketCommand(process.argv.slice(2)).catch((e: unknown) => {
  process.stderr.write(`pocket: ${e instanceof Error ? e.message : String(e)}\n`);
  process.exitCode = 1;
});
