/**
 * ADR-089 THE SECOND GRADING AT T6, THE SELECTION COMMIT'S R-1 (M.12 R31; AM-25). The second pass's lane is Phase B's.
 *
 *   pocket -- --step 5b --pass 2 --digests --out <file>
 *
 * The golden 50 games a league, with no cache, under F0 (`pocket-1.s5b`, the bundle a season or an export plays) and,
 * harness-only, H0W and JFW. Each arm is folded twice from the one play: with `GOLDEN_STRIP` (R-1's folds, as steps 4 to
 * 6 ran it) and with nothing stripped, with the first 10 games apart (the form `POCKET_1_S5B_PINS` is recorded in, on
 * F0). Run it in two processes; the outputs must be byte-identical. It is refused on a dirty tree, so the digests are a
 * commit's.
 */
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Tunables } from "@ff/engine";
import { AMENDMENTS_PATH } from "./amendments.js";
import { FILED_PATH } from "./bands.js";
import { goldenGames } from "./corpus.js";
import { foldDigests, gameBytesDigest, gameDigest, GOLDEN_LEAGUES, GOLDEN_STRIP, type StripEntry } from "./golden.js";
import { overlayDigestOf, POCKET_1_S5B_DIGEST, POCKET_1_S5B_RULES, rulesTunables } from "./rules.js";
import { type Step5bArgs } from "./step0.js";
import { jsonText, STEP1_CALLER, step1Env, writeAtomic, type Step1Env } from "./step1.js";
import { closedStep5bWrites, preflightStep5b } from "./step5b.js";
import { buildT6Arm, t6Dials, type T6Dials } from "./t6Arms.js";

const PKG_ROOT = fileURLToPath(new URL("../..", import.meta.url));

export const SELECTION_DIGESTS_FORMAT = "adr-089-step5b-selection-digests/v1";
/** The arms R-1 plays: F0 (pinned after), H0W and JFW (harness-only). */
export const SELECTION_DIGEST_IDS: readonly string[] = Object.freeze(["F0", "H0W", "JFW"]);
export const SELECTION_DIRTY_REFUSAL =
  "ADR-089 step 5b (AM-25): refused before anything plays: this tree is dirty, and R-1's digests are a commit's: commit first. Nothing has played";

export interface SelectionFolds {
  readonly canonicalFold: string;
  readonly byteFold: string;
  readonly events: number;
}

export interface SelectionDigestsLeague {
  readonly games: number;
  /** With `GOLDEN_STRIP`. */
  readonly stripped: SelectionFolds;
  /** With nothing stripped: the pins' form, with the first 10 games' folds. */
  readonly unstripped: SelectionFolds & { readonly first10: SelectionFolds };
}

export interface SelectionDigests {
  readonly format: typeof SELECTION_DIGESTS_FORMAT;
  readonly commit: string;
  readonly fingerprint: string;
  readonly node: string;
  readonly caller: typeof STEP1_CALLER;
  readonly amendments: string;
  readonly dials: T6Dials;
  readonly arms: Readonly<Record<string, { readonly rules: string; readonly overlayDigest: string; readonly tunablesDigest: string; readonly leagues: Readonly<Record<string, SelectionDigestsLeague>> }>>;
}

const NOTHING: readonly StripEntry[] = Object.freeze([]);

/** One arm's folds: the golden games a league (`first` of them; a test cuts it). */
export function selectionLeaguesOf(tunables: Tunables, first?: number): Record<string, SelectionDigestsLeague> {
  const out: Record<string, SelectionDigestsLeague> = {};
  for (const league of GOLDEN_LEAGUES) {
    const s = { canonical: [] as string[], bytes: [] as string[] };
    const u = { canonical: [] as string[], bytes: [] as string[], events: [] as number[] };
    let strippedEvents = 0;
    goldenGames(league, (o) => {
      s.canonical.push(gameDigest(o.events, GOLDEN_STRIP));
      s.bytes.push(gameBytesDigest(o.events, GOLDEN_STRIP));
      strippedEvents += o.events.length;
      u.canonical.push(gameDigest(o.events, NOTHING));
      u.bytes.push(gameBytesDigest(o.events, NOTHING));
      u.events.push(o.events.length);
    }, { tunables, callerVersion: STEP1_CALLER, ...(first === undefined ? {} : { first }) });
    const folds = (canonical: readonly string[], bytes: readonly string[], events: number): SelectionFolds => ({ canonicalFold: foldDigests(canonical), byteFold: foldDigests(bytes), events });
    const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);
    out[league] = {
      games: s.canonical.length,
      stripped: folds(s.canonical, s.bytes, strippedEvents),
      unstripped: { ...folds(u.canonical, u.bytes, sum(u.events)), first10: folds(u.canonical.slice(0, 10), u.bytes.slice(0, 10), sum(u.events.slice(0, 10))) },
    };
  }
  return out;
}

export interface SelectionDigestsOptions {
  readonly env: Pick<Step1Env, "commit" | "fingerprint" | "dirty">;
  readonly node: string;
  readonly filedPath: string;
  readonly amendmentsPath: string;
  readonly first?: number;
  readonly log?: (line: string) => void;
}

/** R-1 at the selection commit, no cache. Refused on a dirty tree, on an amendments file off its pin, or if F0's recorded bundle is not the harness's F0. */
export function runSelectionDigests(opts: SelectionDigestsOptions): SelectionDigests {
  if (opts.env.dirty) throw new Error(SELECTION_DIRTY_REFUSAL);
  const pre = preflightStep5b(opts.filedPath, opts.amendmentsPath);
  const named = rulesTunables(POCKET_1_S5B_RULES);
  if (overlayDigestOf(named) !== POCKET_1_S5B_DIGEST) throw new Error(`ADR-089 step 5b (AM-25): refused: ${POCKET_1_S5B_RULES} does not digest to POCKET_1_S5B_DIGEST`);
  const arms: Record<string, SelectionDigests["arms"][string]> = {};
  for (const id of SELECTION_DIGEST_IDS) {
    const a = buildT6Arm(id, { feel: pre.feel });
    if (id === "F0" && a.overlayDigest !== named.engineRules?.overlayDigest) throw new Error(`ADR-089 step 5b (AM-25): refused: the harness's F0 is not ${POCKET_1_S5B_RULES}'s bundle`);
    const tunables = id === "F0" ? named : a.tunables;
    arms[id] = { rules: a.rules, overlayDigest: a.overlayDigest ?? "none", tunablesDigest: a.tunablesDigest, leagues: selectionLeaguesOf(tunables, opts.first) };
    opts.log?.(`pocket step 5b selection digests: ${id}`);
  }
  return { format: SELECTION_DIGESTS_FORMAT, commit: opts.env.commit, fingerprint: opts.env.fingerprint, node: opts.node, caller: STEP1_CALLER, amendments: pre.digest, dials: t6Dials(), arms };
}

/** `pocket --step 5b --pass 2 --digests --out <file>`. */
export function selectionDigestsCommand(args: Step5bArgs, log: (line: string) => void, o: { readonly first?: number; readonly env?: SelectionDigestsOptions["env"]; readonly cwd?: string } = {}): void {
  const closed = closedStep5bWrites(args, o.cwd ?? process.cwd());
  if (closed.length > 0) throw new Error(`ADR-089 step 5b: ${closed.join(" and ")} would write over committed records, which are never edited. Write elsewhere`);
  const filedPath = join(PKG_ROOT, FILED_PATH);
  const env = o.env ?? step1Env(resolve(PKG_ROOT, "..", ".."), filedPath);
  const result = runSelectionDigests({
    env, node: process.version, filedPath, amendmentsPath: join(PKG_ROOT, AMENDMENTS_PATH), log,
    ...(o.first === undefined ? {} : { first: o.first }),
  });
  writeAtomic(args.out!, jsonText(result));
  log(`pocket step 5b: wrote the selection commit's digests to ${args.out!} (run it in two processes; the outputs must be byte-identical)`);
}
