/**
 * `pnpm --filter @ff/calibration pocket -- --step 5b --reselect --from reports/adr-089-step5b.json`
 *
 * ADR-089 STEP 5b, R-7's command (plan §7.2): reads the 5b records' bin counts and recorded selection
 * (`selection.points`, `selection.recorded`, written by `step5.ts`), the committed filing's JSON and
 * AM-10's entry from the amendments file (its 5b view checked against `RESELECT_VIEW_PIN`, which a test
 * holds equal to `STEP5B_AMENDMENTS_PIN`), recomputes the selection with `reselect.ts` and compares.
 * Neither this module nor anything it imports reaches `selection.ts` (a test walks the graph).
 *
 * The relocated 5b's twin (R-9; AM-18 `twin`, AM-22): a file whose `selection.count` is "new" (the selection read the new
 * count) is read with `--first-pass` required beside it: the twin's bins (the 14 points and JF's replay) must equal the first
 * pass's exactly, the winner and every loss on both curves are recomputed to 1e-12 with both separation flags, and the first
 * pass's own record is recomputed too. AM-18's twin words and AM-22's reading of the count are checked first.
 */
import { existsSync, readFileSync } from "node:fs";
import { amendmentsAtStep, amendmentsDigest, entryOf, loadAmendments } from "./amendments.js";
import { loadFiled } from "./filed.js";
import { binCountProblems, nearTiesOf, reselect, reselectionProblems, twinWordsProblems, type RePoint, type Reselection } from "./reselect.js";

/**
 * Step 5b's view of the amendments file, as `step5.ts` pins it (`STEP5B_AMENDMENTS_PIN`; AM-1 to
 * AM-14 since AM-11 to AM-14 were filed before step 6). AM-14 was re-filed before step 6 re-plays,
 * after the independent checks that its record, K.10, names; the view was then `fnv1a:81f0dee9`.
 * AM-15 to AM-17, filed before step 7 (Appendix K, K.11 to K.13), are in it too, so the view was then
 * `fnv1a:d4b6ff39`, AM-1 to AM-17; AM-18 and AM-19, the relocated 5b's readings and its guard, filed
 * before step 7 (K.14 and K.15), are in it as well, so the view was then `fnv1a:b20024b5`, AM-1 to
 * AM-19; AM-20 and AM-21, step 7's readings, filed before step 7 (K.16 and K.17, FL3), are in it too:
 * that was the view at `fnv1a:a5112c3f`, AM-1 to AM-21; AM-22, the relocated 5b's build and gate (L.9),
 * filed before 5b itself, makes it `fnv1a:2f3c17d2`, AM-1 to AM-22, and AM-22's Q1 revised in place before 5b's first arm makes it `fnv1a:7e245221`, and AM-22's card words set to the cards' exactly (still before 5b's first arm) make it `fnv1a:36801a39`; AM-23, the distance build's re-play (filed before the distance pass), makes it `fnv1a:53a43313`, AM-1 to AM-23; AM-24, the tune round, makes it `fnv1a:c671c14b`; AM-25, the second grading at T6, makes it `fnv1a:2009c737`.
 * AM-26, the second grading's fixes after its faulted run (M.13), makes it `fnv1a:d717bedb`.
 */
export const RESELECT_VIEW_PIN = "fnv1a:d717bedb";

export interface ReselectInput {
  readonly points: readonly RePoint[];
  readonly recorded: Reselection;
  /** The relocated 5b's first pass or twin: "new" when the selection read the new count (AM-18 selectionBuild, AM-22 O2). */
  readonly count?: string;
  /** Points beside the grid whose bins the twin must match too (JF's replay). */
  readonly extra?: readonly RePoint[];
}

/** The recorded selection and its bin counts from a 5b measures file; refuses a file without them. */
export function reselectInputOf(measures: unknown): ReselectInput {
  const sel = (measures as { readonly selection?: Partial<ReselectInput> } | null)?.selection;
  if (sel === undefined || !Array.isArray(sel.points) || sel.recorded === undefined) {
    throw new Error("reselect: the records hold no selection (selection.points and selection.recorded): the 5b first pass writes them once every grid point is played on both sets");
  }
  return { points: sel.points, recorded: sel.recorded, ...(sel.count === undefined ? {} : { count: sel.count }), ...(sel.extra === undefined ? {} : { extra: sel.extra }) };
}

/** R-7 on a records file: the recomputation's lines; throws naming every difference. */
export function reselectFromFile(from: string, filedPath: string, amendmentsPath: string, pin: string = RESELECT_VIEW_PIN, firstPass?: string): readonly string[] {
  const filedJson: unknown = JSON.parse(readFileSync(filedPath, "utf8"));
  const view = amendmentsAtStep(loadAmendments(amendmentsPath, loadFiled(filedPath)), "5b");
  const digest = amendmentsDigest(view);
  if (digest !== pin) throw new Error(`reselect: the amendments file's 5b view digests to ${digest}, not the pin ${pin}`);
  if (!existsSync(from)) throw new Error(`ADR-089 step 5b R-7: refused: there is no records file at ${from} (the 5b measures file --out writes, holding the selection)`);
  const input = reselectInputOf(JSON.parse(readFileSync(from, "utf8")));
  const binLines: string[] = [];
  // The relocated 5b's twin (R-9): the records read the new count, and the first pass is required beside them.
  const twin = input.count !== undefined;
  if (twin) {
    if (input.count !== "new") throw new Error(`ADR-089 step 5b R-9: the twin's records read the count ${JSON.stringify(input.count)}, not "new" (AM-18 selectionBuild)`);
    const words = twinWordsProblems(entryOf(view, "AM-18"), entryOf(view, "AM-22"));
    if (words.length > 0) throw new Error(`ADR-089 step 5b R-9: the twin's entries are not what this recomputation reads: ${words.join("; ")}`);
    if (firstPass === undefined) throw new Error("ADR-089 step 5b R-9: the twin is compared with the first pass: --first-pass <file.json>");
  }
  if (firstPass !== undefined) {
    if (!existsSync(firstPass)) throw new Error(`ADR-089 step 5b R-7: refused: there is no first-pass records file at ${firstPass}`);
    const first = reselectInputOf(JSON.parse(readFileSync(firstPass, "utf8")));
    if (twin && first.count !== "new") throw new Error(`ADR-089 step 5b R-9: the first pass reads the count ${JSON.stringify(first.count ?? null)}, not "new"`);
    const bins = [...binCountProblems([...first.points, ...(first.extra ?? [])], [...input.points, ...(input.extra ?? [])])];
    if (bins.length > 0) throw new Error(`ADR-089 step 5b R-7: the fresh pass's bin counts differ from the first pass's: ${bins.join("; ")}`);
    binLines.push(`  bin counts identical to the first pass's (${firstPass}), ${String(input.points.length + (input.extra?.length ?? 0))} points on both curves and both sets`);
    if (twin) {
      const firstAgain = reselect(filedJson, entryOf(view, "AM-10"), first.points);
      const firstProblems = reselectionProblems(first.recorded, firstAgain);
      if (firstProblems.length > 0) throw new Error(`ADR-089 step 5b R-9: the recomputed selection differs from the first pass's record: ${firstProblems.join("; ")}`);
    }
  }
  const again = reselect(filedJson, entryOf(view, "AM-10"), input.points);
  const problems = reselectionProblems(input.recorded, again);
  if (problems.length > 0) throw new Error(`ADR-089 step 5b R-7: the recomputed selection differs from the recorded one: ${problems.join("; ")}`);
  const ties = nearTiesOf(again);
  return [
    `ADR-089 step 5b R-7: the selection recomputed from the filed words agrees with the record (${from})`,
    `  winner ${String(again.winner)}; stopped ${String(again.stopped)}; pressured separated ${String(again.pressured.separated)}; hit separated ${String(again.hit.separated)}`,
    ...binLines,
    ties.length === 0 ? "  no two scorable points within 1e-9 on set 1" : `  within 1e-9: ${ties.join("; ")}`,
  ];
}
