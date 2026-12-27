/**
 * Turning a story's facts into a headline (ADR-082).
 *
 * The wording itself is content, in `../content/headlines.json`, so tone can be revised without
 * touching any rule (Spec #7 §2). This file only picks a line and fills it in.
 */
import type { Rng } from "@ff/contracts";
import content from "../content/headlines.json";

export type Tone = "straight" | "punchy";
export type Facts = Readonly<Record<string, string | number>>;

export interface Lines {
  readonly straight: readonly string[];
  readonly punchy: readonly string[];
}

export interface Wording {
  /** How often a headline is written punchy rather than straight (owner's Q6: a mix). */
  readonly punchyShare: number;
  /** Story kind, or "KIND.flavor" for a variant of it → its lines. */
  readonly stories: Readonly<Record<string, Lines>>;
}

export const WORDING: Wording = content as Wording;

const WORDS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen",
  "nineteen", "twenty",
];
const ORDINALS = [
  "zeroth", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth",
  "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth",
  "seventeenth", "eighteenth", "nineteenth", "twentieth",
];

/** 6 → "six"; past twenty, digits. */
export function numberWord(n: number): string {
  return WORDS[n] ?? String(n);
}

/** ["Mann", "Ingram", "Bell"] → "Mann, Ingram and Bell". */
export function listed(words: readonly string[]): string {
  return words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)!}`;
}

/** Dollars as a headline says them: 1240000 → "$1.2 million", 450000 → "$450,000". */
export function moneyWord(dollars: number): string {
  if (dollars >= 1_000_000) return `$${(Math.round(dollars / 100_000) / 10).toString()} million`;
  return `$${Math.round(dollars).toString().replace(/\B(?=(\d{3})+$)/g, ",")}`;
}

/** 6 → "sixth"; past twenty, "21st", "22nd", "23rd", "24th"... */
export function ordinalWord(n: number): string {
  const word = ORDINALS[n];
  if (word !== undefined) return word;
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix}`;
}

/** The `{name}` placeholders in a line. */
export function placeholders(line: string): string[] {
  return [...line.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!);
}

/** Fill a line from the facts. A placeholder with no fact is a content error and throws. */
export function fill(line: string, facts: Facts): string {
  return line.replace(/\{(\w+)\}/g, (_, name: string) => {
    const v = facts[name];
    if (v === undefined) throw new Error(`news: "${line}" needs {${name}}, which this story doesn't have`);
    return String(v);
  });
}

/** The lines for a story: its flavor's when it has its own, otherwise the kind's. */
export function linesFor(kind: string, flavor?: string, wording: Wording = WORDING): Lines {
  const lines = (flavor !== undefined ? wording.stories[`${kind}.${flavor}`] : undefined) ?? wording.stories[kind];
  if (lines === undefined) throw new Error(`news: no headlines are written for ${kind}`);
  return lines;
}

/** A line printed in the last this many editions waits while its kind has another (ADR-100 step 3, CHOSEN). */
export const SAID_LATELY = 6;
/** A team's record before its first game, as `recordText` writes it: nothing to say. */
const NO_GAMES = "0-0";
/** The facts that name a team by its city. */
const CITIES: ReadonlySet<string> = new Set(["teamCity", "newCity", "formerCity", "opponentCity", "winnerCity", "loserCity", "homeCity", "awayCity"]);

/** Does a line tell two teams apart by a city they share ("New York upsets New York")? */
function oneCityTwice(line: string, facts: Facts): boolean {
  const named = [...new Set(placeholders(line))].filter((p) => CITIES.has(p) && facts[p] !== undefined).map((p) => facts[p]);
  return new Set(named).size < named.length;
}

/**
 * Write one headline: the tone first (punchy with `punchyShare`), then a line of that tone not
 * already used in this edition, or one of the other tone when all of its were. So that a season's
 * papers do not repeat themselves (ADR-100 step 3), a line said lately (`since`: how many editions
 * ago it was printed) waits for the kind's others, the other tone's too, and when all of them were,
 * the one said longest ago runs. A line about a team's record waits for its first game while the
 * kind has another, and so does one that names two teams by the city they share.
 */
export function writeHeadline(
  kind: string, facts: Facts, rng: Rng, used: Set<string>,
  flavor?: string, wording: Wording = WORDING, since: (line: string) => number = () => Number.POSITIVE_INFINITY,
): string {
  const all = linesFor(kind, flavor, wording);
  const says = (ls: readonly string[]) => ls.filter((l) => (facts["record"] !== NO_GAMES || !placeholders(l).includes("record")) && !oneCityTwice(l, facts));
  const lines = says([...all.straight, ...all.punchy]).length === 0 ? all : { straight: says(all.straight), punchy: says(all.punchy) };
  const wanted: Tone = rng.next() < wording.punchyShare ? "punchy" : "straight";
  const other = lines[wanted === "punchy" ? "straight" : "punchy"];
  const pool = lines[wanted].length > 0 ? lines[wanted] : other;
  const fresh = pool.filter((l) => !used.has(l));
  const unsaid = (ls: readonly string[]) => ls.filter((l) => !used.has(l) && since(l) > SAID_LATELY);
  const oldest = () => {
    const left = [...new Set([...fresh, ...other.filter((l) => !used.has(l))])];
    const most = Math.max(...left.map(since));
    return left.filter((l) => since(l) === most);
  };
  const line = rng.pick([unsaid(fresh), unsaid(other), oldest(), pool].find((ls) => ls.length > 0)!);
  used.add(line);
  return fill(line, facts);
}
