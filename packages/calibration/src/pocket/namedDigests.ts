/**
 * ADR-089, R-1 FOR THE NAMED 6-SECOND BUILDS, `pocket-1.s6l` AND `pocket-1.s7l`.
 *
 *   pocket -- --named --digests --out <file>
 *
 * The golden 50 games a league (`goldenGames`, caller v7), with no cache, under each name's bundle
 * (`rulesTunables`, what a season or an export plays), folded as `POCKET_1_S5B_PINS` fold them: nothing
 * stripped, with the first 10 games apart. Run it in two processes; the outputs must be byte-identical. It
 * is refused on a dirty tree, so the digests are a commit's.
 *
 * Beside the folds, a check that is never a pin: each name plays its harness arm's games (`pocket-1.s6l`
 * H0W's, `pocket-1.s7l` JFW's). The two streams carry different rules names on `PLAY_START.rules`; with the
 * name set aside (the overlay digest kept), every game must be equal, byte for byte.
 */
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { MatchEventEnvelope } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { stableDigest } from "../harness/digest.js";
import { AMENDMENTS_PATH } from "./amendments.js";
import { FILED_PATH } from "./bands.js";
import { goldenGames } from "./corpus.js";
import { foldDigests, gameBytesDigest, gameDigest, GOLDEN_LEAGUES, type GoldenLeague, type StripEntry } from "./golden.js";
import { POCKET_1_S6L_RULES, POCKET_1_S7L_RULES, rulesTunables } from "./rules.js";
import type { S1PinFolds, S1PinLeague } from "./s1Pins.js";
import { jsonText, STEP1_CALLER, step1Env, writeAtomic, type Step1Env } from "./step1.js";
import { closedStep5bWrites, preflightStep5b } from "./step5b.js";
import { buildT6Arm } from "./t6Arms.js";

const PKG_ROOT = fileURLToPath(new URL("../..", import.meta.url));

export const NAMED_DIGESTS_FORMAT = "adr-089-named-digests/v1";
/** Each named build and the harness arm whose games it plays. */
export const NAMED_BUILDS = Object.freeze([
  Object.freeze({ rules: POCKET_1_S6L_RULES, arm: "H0W" }),
  Object.freeze({ rules: POCKET_1_S7L_RULES, arm: "JFW" }),
] as const);
export const NAMED_USAGE = "pocket -- --named --digests --out <file.json>";
export const NAMED_DIRTY_REFUSAL =
  "pocket --named --digests: refused before anything plays: this tree is dirty, and R-1's digests are a commit's: commit first. Nothing has played";

const NOTHING: readonly StripEntry[] = Object.freeze([]);

/** The stream with the rules name on `PLAY_START.rules` set aside (every other key, the overlay digest among them, as played). */
export function withoutRulesName(events: readonly MatchEventEnvelope[]): readonly MatchEventEnvelope[] {
  return events.map((envelope) => {
    const event = envelope.event as { readonly type: string; readonly payload?: unknown };
    const payload = event.payload as { readonly rules?: { readonly name: string } } | undefined;
    if (event.type !== "PLAY_START" || payload?.rules === undefined) return envelope;
    return { ...envelope, event: { ...event, payload: { ...payload, rules: { ...payload.rules, name: "" } } } } as MatchEventEnvelope;
  });
}

interface LeagueRun {
  readonly pins: S1PinLeague;
  /** Per game, the bytes with the rules name set aside. */
  readonly nameless: readonly string[];
}

/** One tree's golden games on one league: the pins' folds, and each game's digest with the name set aside. */
export function namedLeagueRun(league: GoldenLeague, tunables: Tunables, first?: number): LeagueRun {
  const canonical: string[] = [];
  const bytes: string[] = [];
  const events: number[] = [];
  const nameless: string[] = [];
  goldenGames(league, (o) => {
    canonical.push(gameDigest(o.events, NOTHING));
    bytes.push(gameBytesDigest(o.events, NOTHING));
    events.push(o.events.length);
    nameless.push(gameBytesDigest(withoutRulesName(o.events), NOTHING));
  }, { tunables, callerVersion: STEP1_CALLER, ...(first === undefined ? {} : { first }) });
  const folds = (n: number): S1PinFolds => ({
    canonicalFold: foldDigests(canonical.slice(0, n)),
    byteFold: foldDigests(bytes.slice(0, n)),
    events: events.slice(0, n).reduce((a, b) => a + b, 0),
  });
  return { pins: { games: canonical.length, ...folds(canonical.length), first10: folds(10) }, nameless };
}

export interface NamedDigests {
  readonly format: typeof NAMED_DIGESTS_FORMAT;
  readonly commit: string;
  readonly fingerprint: string;
  readonly node: string;
  readonly caller: typeof STEP1_CALLER;
  readonly amendments: string;
  readonly arms: Readonly<Record<string, { readonly rules: string; readonly overlayDigest: string; readonly tunablesDigest: string; readonly leagues: Readonly<Record<string, S1PinLeague>> }>>;
  /** A check, never a pin: each name's games against its harness arm's, the rules name set aside. */
  readonly checks: Readonly<Record<string, { readonly harnessArm: string; readonly equal: Readonly<Record<string, { readonly games: number; readonly differing: number }>> }>>;
}

export interface NamedDigestsOptions {
  readonly env: Pick<Step1Env, "commit" | "fingerprint" | "dirty">;
  readonly node: string;
  readonly filedPath: string;
  readonly amendmentsPath: string;
  /** A test cuts the corpus. */
  readonly first?: number;
  readonly log?: (line: string) => void;
}

/** R-1 for the named builds, no cache. Refused on a dirty tree or an amendments file off its pin; fails when a name does not play its arm's games. */
export function runNamedDigests(opts: NamedDigestsOptions): NamedDigests {
  if (opts.env.dirty) throw new Error(NAMED_DIRTY_REFUSAL);
  const pre = preflightStep5b(opts.filedPath, opts.amendmentsPath);
  const arms: Record<string, NamedDigests["arms"][string]> = {};
  const checks: Record<string, NamedDigests["checks"][string]> = {};
  for (const { rules, arm } of NAMED_BUILDS) {
    const tunables = rulesTunables(rules);
    const harness = buildT6Arm(arm, { feel: pre.feel });
    const overlayDigest = tunables.engineRules!.overlayDigest;
    if (harness.overlayDigest !== overlayDigest) throw new Error(`pocket --named --digests: ${rules}'s overlay ${overlayDigest} is not ${arm}'s ${String(harness.overlayDigest)}`);
    const leagues: Record<string, S1PinLeague> = {};
    const equal: Record<string, { games: number; differing: number }> = {};
    for (const league of GOLDEN_LEAGUES) {
      const named = namedLeagueRun(league, tunables, opts.first);
      const theirs = namedLeagueRun(league, harness.tunables, opts.first).nameless;
      const differing = named.nameless.filter((d, i) => d !== theirs[i]).length + Math.abs(theirs.length - named.nameless.length);
      if (differing > 0) throw new Error(`pocket --named --digests: ${rules} does not play ${arm}'s games (${league}: ${String(differing)} differ with the rules name set aside). Nothing was written`);
      leagues[league] = named.pins;
      equal[league] = { games: named.nameless.length, differing };
      opts.log?.(`pocket named digests: ${rules} ${league}: ${String(named.nameless.length)} games, equal to ${arm}'s with the rules name set aside`);
    }
    arms[rules] = { rules, overlayDigest, tunablesDigest: stableDigest(tunables), leagues };
    checks[rules] = { harnessArm: arm, equal };
  }
  return { format: NAMED_DIGESTS_FORMAT, commit: opts.env.commit, fingerprint: opts.env.fingerprint, node: opts.node, caller: STEP1_CALLER, amendments: pre.digest, arms, checks };
}

/** `pocket -- --named --digests --out <file>`: `--named`, `--digests` and `--out`, nothing else. */
export function parseNamedArgs(argv: readonly string[], cwd: string = process.cwd()): { readonly out: string } {
  let out: string | undefined;
  const seen = new Set<string>();
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === "--") continue;
    if (arg !== "--named" && arg !== "--digests" && arg !== "--out") throw new SyntaxError(`unknown argument ${arg} (${NAMED_USAGE})`);
    if (seen.has(arg)) throw new SyntaxError(`${arg} is given twice`);
    seen.add(arg);
    if (arg !== "--out") continue;
    const value = argv[++i];
    if (value === undefined || value.startsWith("--")) throw new SyntaxError("--out requires a value");
    out = resolve(cwd, value);
  }
  if (!seen.has("--digests") || out === undefined) throw new SyntaxError(NAMED_USAGE);
  return { out };
}

export function namedDigestsCommand(argv: readonly string[], log: (line: string) => void, o: { readonly first?: number; readonly env?: NamedDigestsOptions["env"] } = {}): void {
  const { out } = parseNamedArgs(argv);
  const closed = closedStep5bWrites({ out }, process.cwd());
  if (closed.length > 0) throw new Error(`pocket --named --digests: ${closed.join(" and ")} would write over committed records, which are never edited. Write elsewhere`);
  const filedPath = join(PKG_ROOT, FILED_PATH);
  const env = o.env ?? step1Env(resolve(PKG_ROOT, "..", ".."), filedPath);
  const result = runNamedDigests({
    env, node: process.version, filedPath, amendmentsPath: join(PKG_ROOT, AMENDMENTS_PATH), log,
    ...(o.first === undefined ? {} : { first: o.first }),
  });
  writeAtomic(out, jsonText(result));
  log(`pocket named digests: wrote ${out} (run it in two processes; the outputs must be byte-identical)`);
}
