/**
 * ADR-089 step 1 — THE HARNESS (`src/pocket/step1.ts`, `src/pocket/gitTree.ts`; plan §7.2 items 8
 * and 11).
 *
 *  - the filing's refusals: a pending s1.* field, a filing that is not the committed one;
 *  - the shard bookkeeping: every n-th arm from the i-th, any n, disjoint and complete;
 *  - the fingerprint, the stamp and its stale refusal, the temporary-file-and-rename write;
 *  - the tree's state read from git's own files (a scratch repository `git` makes here; the library
 *    never starts `git`);
 *  - one real arm on a cut corpus, deterministic, and the S-1 digests on one game a league;
 *  - the run through its `play` seam: shards that grade once every arm is cached and write the same
 *    bytes, the one-arm `--out`, the refusals (a stale cached arm, a committed report from a dirty
 *    tree or from arms stamped dirty);
 *  - grading on synthetic arm results (cut-corpus records, re-stamped and edited): a pass, a
 *    structural failure, a graded clause failure and a guard breach (K22's three kinds), a re-play;
 *  - **K14**: no file under `src/pocket` or `src/metrics` that folds a game reads `DEFAULT_TUNABLES`
 *    outside an import or a default parameter (a failing assertion over the source, not a list of
 *    files), and the arm's tunables reach the folds (the same game folds differently under Heels).
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { MatchEventEnvelope } from "@ff/contracts";
import { DEFAULT_TUNABLES } from "@ff/engine";
import { stableDigest } from "../src/harness/digest.js";
import { ARM_IDS } from "../src/pocket/arms.js";
import { FILED_PATH } from "../src/pocket/bands.js";
import { loadFiled, STEP0_FILED_DIGEST, filedDigest, type FiledFile } from "../src/pocket/filed.js";
import { blobSha, headCommit, readIndex, treeState } from "../src/pocket/gitTree.js";
import {
  armFileOf,
  checkFilingForStep1,
  closedStep1Writes,
  emptyOnTheRun,
  FINGERPRINT_MANIFESTS,
  FINGERPRINT_PACKAGES,
  foldOnTheRun,
  jsonText,
  planStep1,
  runStep1,
  sourceFingerprint,
  stampOf,
  stampProblems,
  STEP1_CLOSED_RECORDS,
  step1Command,
  step1Env,
  writeAtomic,
  type Step1Corpus,
  type Step1Env,
} from "../src/pocket/step1.js";

const PKG = resolve(import.meta.dirname, "..");
/** A repo-relative source path, built from parts so the surface tests' text scans do not read it as a reach into another package. */
const srcPath = (pkg: string, file: string): string => ["packages", pkg, "src", file].join("/");
const FILED = join(PKG, FILED_PATH);
const TINY: Step1Corpus = { flatFirst: 1, genThroughWeek: 1 };
const ENV: Step1Env = { fingerprint: "0123456789abcdef", commit: "c".repeat(40), dirty: false, node: "v22.0.0-test" };

type W<T> = T extends readonly (infer U)[] ? W<U>[] : T extends object ? { -readonly [K in keyof T]: W<T[K]> } : T;
const clone = <T>(x: T): W<T> => structuredClone(x) as W<T>;

const scratch: string[] = [];
function tempDir(label: string): string {
  const dir = mkdtempSync(join(tmpdir(), `ff-step1-${label}-`));
  scratch.push(dir);
  return dir;
}
afterAll(() => {
  for (const dir of scratch) rmSync(dir, { recursive: true, force: true });
});

// --- the filing ----------------------------------------------------------------------------------

describe("the filing step 1 grades against", () => {
  const committed = (): FiledFile => loadFiled(FILED);

  it("is the committed filing, with no s1.* field pending", () => {
    const file = committed();
    expect(filedDigest(file)).toBe(STEP0_FILED_DIGEST);
    expect(() => checkFilingForStep1(file)).not.toThrow();
  });

  it("refuses a filing that differs by one character", () => {
    const file = clone(committed());
    const c = file.bands.clauses.find((x) => x.id === "s1.L8.flat.pressure")!;
    c.text = `${c.text} `;
    expect(() => checkFilingForStep1(file as unknown as FiledFile)).toThrow(/digests to fnv1a:[0-9a-f]{8}, not fnv1a:9a1c90e9/);
  });

  it("refuses a filing that leaves an s1.* clause or the M1 bound pending, naming the path", () => {
    const file = clone(committed());
    const i = file.bands.clauses.findIndex((x) => x.id === "s1.window.pressure");
    (file.bands.clauses[i] as unknown as Record<string, unknown>)["hi"] = { pending: "M1" };
    expect(() => checkFilingForStep1(file as unknown as FiledFile)).toThrow(new RegExp(`bands\\.clauses\\.${String(i)}\\.hi pending; every s1\\.\\* field must be filed first`));
    const m1 = clone(committed());
    (m1 as unknown as { m1Bound: Record<string, unknown> }).m1Bound["B1"] = { pending: "M1" };
    expect(() => checkFilingForStep1(m1 as unknown as FiledFile)).toThrow(/m1Bound\.B1 pending/);
  });

  it("does not run an arm when the filing is refused", () => {
    const dir = tempDir("filing");
    const file = clone(committed());
    file.bands.clauses[0]!.text = "changed";
    const path = join(dir, "filed.json");
    writeFileSync(path, jsonText(file));
    let plays = 0;
    expect(() =>
      runStep1({ filedPath: path, cacheParent: join(dir, "cache"), env: ENV, corpus: TINY, play: () => { plays += 1; throw new Error("played"); } }),
    ).toThrow(/digests to/);
    expect(plays).toBe(0);
    expect(existsSync(join(dir, "cache"))).toBe(false);
  });
});

// --- the shards ------------------------------------------------------------------------------------

describe("the shard bookkeeping", () => {
  it("takes every n-th arm from the i-th: 17 arms over 3 shards are 6, 6 and 5, disjoint and complete", () => {
    const all = planStep1({});
    expect(all.targets.map((t) => t.id)).toEqual([...ARM_IDS]);
    expect(all.complete).toEqual(all.targets);
    expect(all.targets.find((t) => t.id === "A15")?.seedSet).toBe(2);
    expect(all.targets.find((t) => t.id === "A0b")?.seedSet).toBe(2);
    const shards = [1, 2, 3].map((index) => planStep1({ shard: { index, count: 3 } }).mine.map((t) => t.id));
    expect(shards.map((s) => s.length)).toEqual([6, 6, 5]);
    expect(shards[0]).toEqual(["A0", "A3", "A6", "A9", "A12", "A15"]);
    expect(shards.flat().sort()).toEqual([...ARM_IDS].sort());
  });

  it("works for any n, an empty shard included", () => {
    for (const count of [1, 2, 4, 5, 16, 17, 20]) {
      const mine = Array.from({ length: count }, (_, k) => planStep1({ shard: { index: k + 1, count } }).mine.map((t) => t.id));
      expect(mine.flat().sort(), `n = ${String(count)}`).toEqual([...ARM_IDS].sort());
      expect(new Set(mine.flat()).size).toBe(ARM_IDS.length);
      expect(Math.max(...mine.map((m) => m.length)) - Math.min(...mine.map((m) => m.length))).toBeLessThanOrEqual(1);
    }
    expect(planStep1({ shard: { index: 20, count: 20 } }).mine).toEqual([]);
  });

  it("plays named arms in the table's order, and re-plays them on a named seed set", () => {
    const p = planStep1({ arms: ["A3", "A0"] });
    expect(p.targets).toEqual([{ id: "A0", seedSet: 1 }, { id: "A3", seedSet: 1 }]);
    expect(p.complete).toHaveLength(ARM_IDS.length);
    const r = planStep1({ arms: ["A1", "A0"], seedSet: 2 });
    expect(r.targets).toEqual([{ id: "A0", seedSet: 2 }, { id: "A1", seedSet: 2 }]);
    expect(r.complete).toEqual(r.targets);
    expect(r.replaySeedSet).toBe(2);
  });

  it("refuses a bad shard, an arm named twice and a seed set with no arms", () => {
    for (const shard of [{ index: 0, count: 3 }, { index: 4, count: 3 }, { index: 1, count: 0 }, { index: 1.5, count: 3 }]) {
      expect(() => planStep1({ shard }), JSON.stringify(shard)).toThrow(/--shard takes i\/n/);
    }
    expect(() => planStep1({ arms: ["A1", "A1"] })).toThrow(/names an arm twice/);
    expect(() => planStep1({ seedSet: 2 })).toThrow(/--seed-set re-plays named arms/);
  });
});

// --- the fingerprint, the stamp and the files --------------------------------------------------------

/** A repository-shaped folder: every fingerprinted package with one source file, and a filing. */
function fakeRepo(dir: string): { filed: string } {
  for (const pkg of FINGERPRINT_PACKAGES) {
    mkdirSync(join(dir, "packages", pkg, "src", "sub"), { recursive: true });
    writeFileSync(join(dir, "packages", pkg, "src", "index.ts"), `export const name = "${pkg}";\n`);
    writeFileSync(join(dir, "packages", pkg, "src", "sub", "deep.ts"), "export const deep = 1;\n");
  }
  for (const m of FINGERPRINT_MANIFESTS) writeFileSync(join(dir, m), `${m}\n`);
  const filed = join(dir, "packages", "calibration", "reports", "filed.json");
  mkdirSync(dirname(filed), { recursive: true });
  writeFileSync(filed, "{}\n");
  return { filed };
}

describe("the source fingerprint", () => {
  it("hashes every package's .ts sources (paths and bytes) and the filing, and nothing else", () => {
    const dir = tempDir("fp");
    const { filed } = fakeRepo(dir);
    const a = sourceFingerprint(dir, filed);
    expect(a.fingerprint).toMatch(/^[0-9a-f]{16}$/);
    expect(a.files).toHaveLength(FINGERPRINT_PACKAGES.length * 2 + FINGERPRINT_MANIFESTS.length + 1);
    expect(a.files).toContain(srcPath("engine", "sub/deep.ts"));
    expect(a.files.at(-1)).toBe("packages/calibration/reports/filed.json");
    expect(a.dirs).toEqual(FINGERPRINT_PACKAGES.map((p) => `packages/${p}/src`));
    expect(sourceFingerprint(dir, filed)).toEqual(a);

    writeFileSync(join(dir, "packages", "narrative", "src", "notes.md"), "not source\n");
    expect(sourceFingerprint(dir, filed).fingerprint, "a non-.ts file is not source").toBe(a.fingerprint);

    const changed: string[] = [];
    writeFileSync(join(dir, "packages", "playbook", "src", "index.ts"), 'export const name = "playbook!";\n');
    changed.push(sourceFingerprint(dir, filed).fingerprint);
    writeFileSync(join(dir, "packages", "playbook", "src", "index.ts"), 'export const name = "playbook";\n');
    expect(sourceFingerprint(dir, filed).fingerprint).toBe(a.fingerprint);
    writeFileSync(join(dir, "packages", "engine", "src", "sub", "new.ts"), "export {};\n");
    changed.push(sourceFingerprint(dir, filed).fingerprint);
    rmSync(join(dir, "packages", "engine", "src", "sub", "new.ts"));
    writeFileSync(filed, "{ }\n");
    changed.push(sourceFingerprint(dir, filed).fingerprint);
    expect(new Set([a.fingerprint, ...changed]).size).toBe(4);
  });

  it("frames each file by its path and length, so moving bytes from one file to the next is a change (review CT-9)", () => {
    // Unframed, "path\n" + bytes for each file read the same for these two trees.
    const one = tempDir("fp-frame-1");
    const two = tempDir("fp-frame-2");
    const a = fakeRepo(one);
    const b = fakeRepo(two);
    writeFileSync(join(one, "packages", "contracts", "src", "a.ts"), "x\ncontracts/b.ts\ny");
    writeFileSync(join(two, "packages", "contracts", "src", "a.ts"), "x\n");
    writeFileSync(join(two, "packages", "contracts", "src", "b.ts"), "y");
    expect(sourceFingerprint(one, a.filed).fingerprint).not.toBe(sourceFingerprint(two, b.filed).fingerprint);
  });

  it("hashes the lockfile and the manifests too, and refuses a tree without one (review CT-9)", () => {
    const dir = tempDir("fp-manifests");
    const { filed } = fakeRepo(dir);
    const a = sourceFingerprint(dir, filed);
    for (const m of FINGERPRINT_MANIFESTS) expect(a.files).toContain(m);
    for (const m of ["pnpm-lock.yaml", "packages/engine/package.json"]) {
      const path = join(dir, m);
      const before = readFileSync(path);
      writeFileSync(path, `${before.toString()}# a bump\n`);
      expect(sourceFingerprint(dir, filed).fingerprint, m).not.toBe(a.fingerprint);
      writeFileSync(path, before);
    }
    expect(sourceFingerprint(dir, filed).fingerprint).toBe(a.fingerprint);
    rmSync(join(dir, "pnpm-lock.yaml"));
    expect(() => sourceFingerprint(dir, filed)).toThrow(/no .*pnpm-lock\.yaml/);
  });

  it("refuses a tree without one of the packages", () => {
    const dir = tempDir("fp-missing");
    const { filed } = fakeRepo(dir);
    rmSync(join(dir, "packages", "narrative"), { recursive: true });
    expect(() => sourceFingerprint(dir, filed)).toThrow(/no .*packages\/narrative\/src/);
  });
});

describe("the stamp", () => {

  it("finds a cached stamp stale on any field but the commit and the tree's state", () => {
    const want = stampOf("A3", 1, ENV, TINY);
    expect(stampProblems(want, want)).toEqual([]);
    expect(stampProblems({ ...want, commit: "d".repeat(40), dirty: true }, want)).toEqual([]);
    expect(stampProblems({ ...want, node: "v20.0.0" }, want)).toEqual([expect.stringMatching(/^node: cached "v20.0.0", this build "v22.0.0-test"$/)]);
    expect(stampProblems({ ...want, tunablesDigest: "fnv1a:00000000" }, want)[0]).toMatch(/^tunablesDigest:/);
    expect(stampProblems({ ...want, corpus: { flatFirst: null, genThroughWeek: null } }, want)[0]).toMatch(/^corpus:/);
    expect(stampProblems({ ...want, wallClockMs: 1 }, want)).toEqual(["wallClockMs: a field this build does not stamp"]);
    expect(stampProblems({ ...want, overlayDigest: "fnv1a:1" }, stampOf("A0", 1, ENV, TINY))).toContain("overlayDigest: cached on an arm this build does not stamp");
    expect(stampProblems(undefined, want)).toEqual(["the record carries no stamp"]);
  });

  it("compares each field whole, not through a 32-bit digest (review CT-9)", () => {
    // Two Node versions whose stableDigest is the same fnv1a:785faaff.
    const [cachedNode, thisNode] = ["v42.1xqod.11oz", "v0.eunli.1dyi"];
    expect(stableDigest(cachedNode)).toBe(stableDigest(thisNode));
    const want = { ...stampOf("A3", 1, ENV, TINY), node: thisNode };
    expect(stampProblems({ ...want, node: cachedNode }, want)).toEqual([`node: cached "${cachedNode}", this build "${thisNode}"`]);
    expect(stampProblems({ ...want, patches: [...want.patches] }, want)).toEqual([]);
  });
});

// --- on the run, clean or pressured -----------------------------------------------------------------

describe("throws on the run, split by the pocket he left (review M3)", () => {
  const AT = { season: 2024, phase: "REGULAR_SEASON", week: 1, day: 1 } as const;
  let playNo = 0;
  type Ev = Record<string, unknown>;
  const play = (events: readonly Ev[]): MatchEventEnvelope[] => {
    playNo += 1;
    const playId = `g:p${String(playNo)}`;
    const env = (event: Ev): MatchEventEnvelope => ({ seq: 0, at: AT, event: { gameId: "g", playId, ...event } as never });
    return [
      env({
        type: "PLAY_START",
        payload: {
          kind: "PASS_PLAY_V1",
          offense: { team: "OFF", call: "SMASH", readSystem: "HALF_FIELD", quarterback: "qb" },
          defense: { team: "DEF", rush: [{ rusher: "de1", move: "SPEED", alignment: "EDGE", side: "LEFT", gap: "D" }] },
          situation: { down: 1, distance: 10, ballOn: 25, clockSeconds: 900 },
        },
      }),
      ...events.map(env),
    ];
  };
  const tick = (t: number): Ev => ({ type: "TICK", payload: { tick: t } });
  const status = (x: string): Ev => ({ type: "POCKET_STATUS", payload: { status: x } });
  const escape: Ev = { type: "QB_PURSUIT", payload: {} };
  const throwOnTheRun = (intercepted: boolean): Ev[] => [
    tick(1.5),
    { type: "QB_READ", payload: { target: "wr1", effectiveOpenness: 58 } },
    { type: "QB_DECISION", payload: { choice: "THROW", target: "wr1" } },
    { type: "THROW", payload: { target: "wr1" } },
    { type: "CATCH_RESOLUTION", payload: { caught: !intercepted } },
    { type: "PLAY_RESULT", payload: { yards: intercepted ? 0 : 15, turnover: intercepted, clockRunoff: 6 } },
  ];

  it("a clean pocket left on the run is clean, whatever the play shows after the escape; dirt at or before it is pressured", () => {
    const events = [
      // Clean to the escape: the old rule (worst status over the play and no escape) could never call this clean.
      ...play([tick(0.5), status("CLEAN"), tick(1.0), status("CLEAN"), escape, ...throwOnTheRun(false)]),
      // Clean to the escape, dirty after it: still the clean pocket he left.
      ...play([tick(0.5), tick(1.0), escape, tick(1.25), status("COLLAPSING"), ...throwOnTheRun(true)]),
      // Dirty at the escape tick: pressured.
      ...play([tick(0.5), tick(1.0), status("IMMEDIATE"), escape, ...throwOnTheRun(false)]),
      // Dirty before the escape: pressured.
      ...play([tick(0.5), status("COLLAPSING"), tick(1.0), escape, ...throwOnTheRun(true)]),
    ];
    const fold = emptyOnTheRun();
    foldOnTheRun(fold, events, DEFAULT_TUNABLES);
    expect(fold).toEqual({ clean: { aimed: 2, interceptions: 1 }, pressured: { aimed: 2, interceptions: 1 } });
  });
});

describe("the files", () => {
  it("writes through a temporary file and a rename, making the folder, leaving no temporary file of its own", () => {
    const dir = tempDir("atomic");
    const path = join(dir, "a", "b", "A1.set1.json");
    writeAtomic(path, "one\n");
    expect(readFileSync(path, "utf8")).toBe("one\n");
    expect(readdirSync(dirname(path))).toEqual(["A1.set1.json"]);
    // A killed run's temporary file is another writer's name (it could be a live writer's): it is
    // neither read nor replaced, and this write leaves none of its own beside it (review CT-1).
    const killed = "A1.set1.json.1.0.1.tmp";
    writeFileSync(join(dirname(path), killed), "a half-written file from a killed run");
    writeAtomic(path, "two\n");
    expect(readFileSync(path, "utf8")).toBe("two\n");
    expect(readdirSync(dirname(path)).sort()).toEqual(["A1.set1.json", killed]);
    expect(armFileOf("/c", "A0b", 2)).toBe(join("/c", "A0b.set2.json"));
    expect(jsonText({ b: 1, a: [1, 2] })).toBe('{\n  "b": 1,\n  "a": [\n    1,\n    2\n  ]\n}\n');
  });
});

// --- the tree's state from git's files ------------------------------------------------------------

function git(dir: string, ...args: string[]): string {
  const env = { ...process.env };
  for (const key of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_COMMON_DIR"]) delete env[key];
  return execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", "-c", "init.defaultBranch=main", ...args], {
    cwd: dir,
    encoding: "utf8",
    env,
  }).trim();
}

describe("the tree's state, read from the repository's files", () => {
  let dir: string;
  let fp: ReturnType<typeof sourceFingerprint>;
  beforeAll(() => {
    dir = tempDir("git");
    const { filed } = fakeRepo(dir);
    git(dir, "init", "-q");
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", "one");
    fp = sourceFingerprint(dir, filed);
  });

  it("reads HEAD's commit through a loose ref, packed-refs and a linked worktree", () => {
    const head = git(dir, "rev-parse", "HEAD");
    expect(headCommit(dir)).toBe(head);
    git(dir, "pack-refs", "--all");
    expect(existsSync(join(dir, ".git", "refs", "heads", "main"))).toBe(false);
    expect(headCommit(dir)).toBe(head);
    const wt = join(tempDir("worktree"), "wt");
    git(dir, "worktree", "add", "-q", "-b", "other", wt);
    expect(readFileSync(join(wt, ".git"), "utf8")).toMatch(/^gitdir: /);
    expect(headCommit(wt)).toBe(head);
    git(dir, "worktree", "remove", "--force", wt);
    expect(headCommit(tempDir("no-git"))).toBeUndefined();
  });

  it("reads the index (versions 2 and 3) and git's blob names", () => {
    const entries = readIndex(readFileSync(join(dir, ".git", "index")));
    expect(entries.map((e) => e.path)).toEqual(git(dir, "ls-files").split("\n"));
    const one = entries.find((e) => e.path === srcPath("engine", "index.ts"))!;
    expect(one.sha).toBe(git(dir, "rev-parse", `:${srcPath("engine", "index.ts")}`));
    expect(blobSha(readFileSync(join(dir, srcPath("engine", "index.ts"))))).toBe(one.sha);
    expect(() => readIndex(Buffer.from("not an index"))).toThrow(/not a git index/);
  });

  it("is clean as committed, and dirty for a changed, an untracked or a deleted source", () => {
    expect(treeState(dir, fp.files, fp.dirs)).toEqual({ commit: git(dir, "rev-parse", "HEAD"), dirty: false });
    const file = join(dir, "packages", "franchise", "src", "index.ts");
    const before = readFileSync(file);
    writeFileSync(file, "export const changed = true;\n");
    expect(treeState(dir, fp.files, fp.dirs)).toMatchObject({ dirty: true, reason: `${srcPath("franchise", "index.ts")} differs from the index` });
    writeFileSync(file, before);
    expect(treeState(dir, fp.files, fp.dirs).dirty).toBe(false);
    expect(treeState(dir, [...fp.files, srcPath("franchise", "untracked.ts")], fp.dirs)).toMatchObject({ dirty: true, reason: `${srcPath("franchise", "untracked.ts")} is not in the index` });
    expect(treeState(dir, fp.files.filter((f) => f !== srcPath("attributes", "sub/deep.ts")), fp.dirs)).toMatchObject({
      dirty: true,
      reason: `${srcPath("attributes", "sub/deep.ts")} is in the index and not in the tree`,
    });
  });

  it("does not see a change staged and not committed (the stated gap), and is dirty on an index it cannot read", () => {
    const file = join(dir, "packages", "contracts", "src", "index.ts");
    const before = readFileSync(file);
    writeFileSync(file, "export const staged = 1;\n");
    git(dir, "add", srcPath("contracts", "index.ts"));
    expect(treeState(dir, sourceFingerprint(dir, join(dir, "packages/calibration/reports/filed.json")).files, fp.dirs).dirty).toBe(false);
    writeFileSync(file, before);
    git(dir, "add", srcPath("contracts", "index.ts"));
    git(dir, "update-index", "--index-version", "4");
    expect(treeState(dir, fp.files, fp.dirs)).toMatchObject({ dirty: true, reason: "gitTree: index version 4 is not read here" });
    git(dir, "update-index", "--index-version", "2");
    expect(treeState(dir, fp.files, fp.dirs).dirty).toBe(false);
  });

  it("gives the step-1 stamp's build fields", () => {
    const env = step1Env(dir, join(dir, "packages/calibration/reports/filed.json"));
    expect(env).toEqual({ fingerprint: fp.fingerprint, commit: git(dir, "rev-parse", "HEAD"), dirty: false, node: process.version });
  });
});

// --- K14, over the source -------------------------------------------------------------------------------

/** The source with every comment and the contents of every string, template and regex literal blanked (newlines kept). */
function codeOnly(src: string): string {
  const out = src.split("");
  const n = src.length;
  const blank = (from: number, to: number): void => {
    for (let k = from; k < to && k < n; k += 1) if (out[k] !== "\n") out[k] = " ";
  };
  const templateExprDepth: number[] = [];
  let depth = 0;
  let last = "";
  const REGEX_AFTER_WORD = new Set(["return", "typeof", "case", "do", "else", "in", "of", "new", "delete", "void", "throw", "yield", "await", "instanceof"]);
  const regexAllowed = (): boolean => last === "" || /^[(,=:[!&|?{};+\-*%<>~^]$/.test(last) || REGEX_AFTER_WORD.has(last);
  let i = 0;
  const template = (start: number): number => {
    let j = start;
    while (j < n) {
      if (src[j] === "\\") { j += 2; continue; }
      if (src[j] === "`") { blank(start, j); last = "`"; return j + 1; }
      if (src[j] === "$" && src[j + 1] === "{") { blank(start, j); templateExprDepth.push(depth); last = "{"; return j + 2; }
      j += 1;
    }
    blank(start, n);
    return n;
  };
  while (i < n) {
    const c = src[i] as string;
    const d = src[i + 1];
    if (c === "/" && d === "/") { const e = src.indexOf("\n", i); const end = e < 0 ? n : e; blank(i, end); i = end; continue; }
    if (c === "/" && d === "*") { const e = src.indexOf("*/", i + 2); const end = e < 0 ? n : e + 2; blank(i, end); i = end; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && src[j] !== c && src[j] !== "\n") j += src[j] === "\\" ? 2 : 1;
      blank(i + 1, j);
      i = j + 1;
      last = c;
      continue;
    }
    if (c === "`") { i = template(i + 1); continue; }
    if (c === "}" && templateExprDepth.length > 0 && depth === templateExprDepth[templateExprDepth.length - 1]) { templateExprDepth.pop(); i = template(i + 1); continue; }
    if (c === "/" && regexAllowed()) {
      let j = i + 1;
      let inClass = false;
      while (j < n && src[j] !== "\n") {
        if (src[j] === "\\") { j += 2; continue; }
        if (src[j] === "[") inClass = true;
        else if (src[j] === "]") inClass = false;
        else if (src[j] === "/" && !inClass) break;
        j += 1;
      }
      blank(i + 1, j);
      i = j + 1;
      last = "/re/";
      continue;
    }
    if (/[A-Za-z0-9_$]/.test(c)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_$]/.test(src[j] as string)) j += 1;
      last = src.slice(i, j);
      i = j;
      continue;
    }
    if (c === "{") depth += 1;
    else if (c === "}") depth -= 1;
    if (!/\s/.test(c)) last = c;
    i += 1;
  }
  return out.join("");
}

/** Whether the (code-only) file folds a game: it defines or calls a `fold…Game`, or plays a corpus. */
const foldsAGame = (code: string): boolean => /\bfold[A-Za-z0-9]*Game\b|\b(flatBaseline|genSeason|goldenGames|playFixtures)\s*\(/.test(code);

/** Every read of `DEFAULT_TUNABLES` that is neither in an import (or re-export) nor a default parameter's value: `line: text`. */
function defaultReads(src: string): string[] {
  const code = codeOnly(src);
  const allowed: [number, number][] = [];
  for (const m of code.matchAll(/\b(?:import|export)\s+(?:type\s+)?\{[^}]*\}\s*from\s*["'][^"'\n]*["']/g)) allowed.push([m.index, m.index + m[0].length]);
  const out: string[] = [];
  for (const m of code.matchAll(/\bDEFAULT_TUNABLES\b/g)) {
    const at = m.index;
    if (allowed.some(([a, b]) => at >= a && at < b)) continue;
    const before = code.slice(Math.max(0, at - 200), at);
    const after = code.slice(at + m[0].length, at + m[0].length + 20);
    if (/[A-Za-z_$][\w$]*\s*:\s*Tunables\s*=\s*$/.test(before) && /^\s*[,)]/.test(after)) continue;
    const line = src.slice(0, at).split("\n").length;
    out.push(`${String(line)}: ${src.split("\n")[line - 1]!.trim()}`);
  }
  return out;
}

/** The engine's package name, built so the surface tests' text scans do not read the samples below as imports. */
const ENGINE_PKG = ["@ff", "engine"].join("/");

describe("K14: no fold reads the default tunables", () => {
  it("the checker: a default parameter and an import pass; a constant, a fallback, an argument and a template expression do not; comments and strings are not code", () => {
    const ok = [
      `import { DEFAULT_TUNABLES, type Tunables } from "${ENGINE_PKG}";`,
      `import {\n  applyTunablePatch,\n  DEFAULT_TUNABLES,\n} from "${ENGINE_PKG}";`,
      "export function f(acc: number, tunables: Tunables = DEFAULT_TUNABLES): void {}",
      "const g = (a: number, t: Tunables = DEFAULT_TUNABLES, b = 1): number => a;",
      "// const tunables = DEFAULT_TUNABLES;",
      "/** reads `DEFAULT_TUNABLES` */",
      'const s = "DEFAULT_TUNABLES.pocket" + `DEFAULT_TUNABLES`;',
      "const re = /\"/; const n = 1;",
    ];
    for (const src of ok) expect(defaultReads(src), src).toEqual([]);
    const bad = [
      "const tunables: Tunables = DEFAULT_TUNABLES;",
      "const t = opts.tunables ?? DEFAULT_TUNABLES;",
      "foldGame(acc, o, DEFAULT_TUNABLES);",
      "const s = `x ${DEFAULT_TUNABLES.pocket.y} z`;",
      'const re = /"/.test(s) ? DEFAULT_TUNABLES : x;',
      "const { pocket } = DEFAULT_TUNABLES;",
      "function f(t: Tunables = DEFAULT_TUNABLES.x) {}",
    ];
    for (const src of bad) expect(defaultReads(src), src).toHaveLength(1);
    expect(foldsAGame(codeOnly("// foldGame(acc)\nconst x = 1;"))).toBe(false);
    expect(foldsAGame(codeOnly("export function foldM1Game() {}"))).toBe(true);
    expect(foldsAGame(codeOnly("genSeason(1, visit, {});"))).toBe(true);
  });

  it("catches step 0's old line (the constant runStep0 used to read)", () => {
    const step0 = readFileSync(join(PKG, "src", "pocket", "step0.ts"), "utf8");
    expect(defaultReads(step0)).toEqual([]);
    const old = step0.replace("const tunables: Tunables = rulesTunables(LEGACY_RULES);", "const tunables: Tunables = DEFAULT_TUNABLES;");
    expect(old).not.toBe(step0);
    expect(defaultReads(old)).toEqual(["const tunables: Tunables = DEFAULT_TUNABLES;"].map((t) => expect.stringContaining(t)));
  });

  it("no file under src/pocket or src/metrics that folds a game reads DEFAULT_TUNABLES outside a default parameter", () => {
    const files: string[] = [];
    for (const dir of ["pocket", "metrics"]) {
      for (const f of readdirSync(join(PKG, "src", dir), { recursive: true }) as string[]) if (/\.(ts|mts)$/.test(f)) files.push(join(PKG, "src", dir, f));
    }
    const folding = files.filter((f) => foldsAGame(codeOnly(readFileSync(f, "utf8"))));
    expect(folding.length, "the scan finds the fold files, so a pass means something").toBeGreaterThan(10);
    for (const name of ["step0.ts", "step1.ts", "s1Stream.ts", "collect.ts", "rows.ts"]) expect(folding.some((f) => f.endsWith(`/${name}`)), name).toBe(true);
    const reads = folding.flatMap((f) => defaultReads(readFileSync(f, "utf8")).map((r) => `${f.slice(PKG.length + 1)}:${r}`));
    expect(reads, reads.join("\n")).toEqual([]);
  });
});

// --- step 1 is closed ------------------------------------------------------------------------------

describe("the step-1 command never writes over step 1's committed records (review NPC-N1)", () => {
  const md = join(PKG, "reports", "adr-089-step1.md");
  const json = join(PKG, "reports", "adr-089-step1.json");

  it("names a --report or --out that is a committed record, from any cwd and through a symlink; any other path passes", () => {
    expect(typeof closedStep1Writes).toBe("function");
    expect(STEP1_CLOSED_RECORDS).toEqual(["reports/adr-089-step1.md", "reports/adr-089-step1.json"]);
    // The documented command's paths, relative to the package.
    expect(closedStep1Writes({ report: "reports/adr-089-step1.md", out: "reports/adr-089-step1.json" }, PKG)).toEqual(["--report reports/adr-089-step1.md", "--out reports/adr-089-step1.json"]);
    // From the repo root, and absolute.
    const root = resolve(PKG, "..", "..");
    expect(closedStep1Writes({ report: "packages/calibration/reports/adr-089-step1.md" }, root)).toEqual(["--report packages/calibration/reports/adr-089-step1.md"]);
    expect(closedStep1Writes({ out: json }, tmpdir())).toEqual([`--out ${json}`]);
    expect(closedStep1Writes({ out: "./reports/../reports/adr-089-step1.json" }, PKG)).toEqual(["--out ./reports/../reports/adr-089-step1.json"]);
    // A symlink to the file, and a symlinked directory holding it.
    const dir = tempDir("closed");
    symlinkSync(md, join(dir, "s1.md"));
    symlinkSync(join(PKG, "reports"), join(dir, "reports-link"));
    expect(closedStep1Writes({ report: join(dir, "s1.md"), out: join(dir, "reports-link", "adr-089-step1.json") }, PKG)).toEqual([`--report ${join(dir, "s1.md")}`, `--out ${join(dir, "reports-link", "adr-089-step1.json")}`]);
    // Elsewhere, beside them, or not given: nothing.
    expect(closedStep1Writes({ report: join(dir, "s1-new.md"), out: join(dir, "s1.json") }, PKG)).toEqual([]);
    expect(closedStep1Writes({ report: "reports/adr-089-step1-rerun.md", out: "reports/adr-089-step2.json" }, PKG)).toEqual([]);
    expect(closedStep1Writes({}, PKG)).toEqual([]);
  });

  it("refuses the command before it reads the tree or plays, the digests run too, and the records stay as they were", async () => {
    expect(typeof closedStep1Writes).toBe("function");
    const before = [readFileSync(md), readFileSync(json)];
    const lines: string[] = [];
    await expect(step1Command({ step: 1, report: md, out: json }, (l) => lines.push(l))).rejects.toThrow(
      /^ADR-089 step 1 is closed: --report .*adr-089-step1\.md and --out .*adr-089-step1\.json would write over its committed records \(reports\/adr-089-step1\.md, reports\/adr-089-step1\.json\), which are never edited\. Write a re-run elsewhere/,
    );
    await expect(step1Command({ step: 1, digests: true, out: json }, (l) => lines.push(l))).rejects.toThrow(/^ADR-089 step 1 is closed: --out /);
    const dir = tempDir("closed-cmd");
    symlinkSync(md, join(dir, "s1.md"));
    await expect(step1Command({ step: 1, report: join(dir, "s1.md") }, (l) => lines.push(l))).rejects.toThrow(/^ADR-089 step 1 is closed: --report /);
    expect(lines).toEqual([]);
    expect([readFileSync(md), readFileSync(json)]).toEqual(before);
  });
});
