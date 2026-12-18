/**
 * A rundown as plain text, for the owner to read before any audio exists (ADR-096 step 3).
 * One line a talking point, in show order, in plain words; the take, if one is live, under the mood
 * segment with the facts the analyst would answer with. Not the script: step 5 writes that.
 */
import type { Fact, Take } from "./takes.js";
import type { PointKind, Rundown, TalkingPoint } from "./rundown.js";

const HEADINGS: Record<PointKind, string> = {
  COLD_OPEN: "Cold open", GAME: "The game", TREND: "The trend", MOOD: "The mood",
  NEXT_WEEK: "Next week", LONG_VIEW: "The long view", STORYLINE: "Storyline",
};

/** Plain words for each fact key; a key not listed prints as it is. */
const LABELS: Record<string, string> = {
  moment: "moment", period: "quarter", periodScore: "quarter score", lastPeriod: "quarter", lastPeriodScore: "quarter score",
  final: "final", opponent: "opponent", where: "at", score: "score", result: "result", read: "fans read it as",
  great: "best", greatPosition: "position", bad: "worst", badPosition: "position",
  record: "record", winningStreak: "winning streak", losingStreak: "losing streak",
  lastThreeScored: "scored a game, last three", lastThreeAllowed: "allowed a game, last three",
  beforeScored: "scored a game, before that", beforeAllowed: "allowed a game, before that",
  hurtStarter: "since losing", recordSinceHurt: "record since",
  fansOnTeam: "fans on the team", mediaOnTeam: "media on the team", subject: "talking about", seat: "seat",
  position: "position", fansOnSubject: "fans", mediaOnSubject: "media", why: "why",
  week: "week", opponentRecord: "their record", byeFirst: "bye first", out: "out", outPosition: "position",
  outWeeks: "weeks left", startersStillOut: "starters still out from before", outInjury: "injury", fillsIn: "fills in",
  aging: "aging unit", offenseStartersAge: "offense starters' average age", defenseStartersAge: "defense starters' average age",
  tightCapNextYear: "tight cap next year", dealEnding: "deal ending", dealEndingCapHit: "cap hit",
  draftSpotOnCourse: "draft spot on course", fired: "fired", inSeatNow: "in the seat now",
  name: "who", fans: "fans", gamesInSlump: "games in the slump", backup: "backup", fansBeforeSlump: "fans before the slump",
  age: "age", capHit: "cap hit", capRankOnTeam: "cap hit rank on the team", deadMoneyIfTraded: "dead money if traded",
  dealEnds: "deal ends after", team: "his team", unit: "our unit", unitRank: "unit rank in the league", replaces: "would replace",
  gamesLeft: "games left", gmStance: "GM's stance", pointsScoredPerGame: "points scored a game", pointsAllowedPerGame: "points allowed a game",
  hiredThisSeason: "hired this season",
};

const MONEY_KEYS = new Set(["capHit", "dealEndingCapHit", "deadMoneyIfTraded"]);

function value(f: Fact): string {
  if (MONEY_KEYS.has(f.key) && typeof f.value === "number") return `$${(f.value / 1_000_000).toFixed(1)}M`;
  return typeof f.value === "string" && /^[A-Z_]+$/.test(f.value) ? f.value.replace(/_/g, " ").toLowerCase() : String(f.value);
}

export function formatFacts(facts: readonly Fact[]): string {
  return facts.map((f) => `${LABELS[f.key] ?? f.key} ${value(f)}`).join("; ");
}

function formatTake(t: Take): string {
  return `take ${t.kind.replace("_", " ").toLowerCase()} (heat ${t.heat}${t.weeksLive ? `, live ${t.weeksLive + 1} weeks` : ""}): ${formatFacts(t.facts)}`;
}

function formatPoint(p: TalkingPoint, i: number): string[] {
  const head = `  ${i + 1}. ${HEADINGS[p.kind]} [${p.tone.toLowerCase()}]`;
  if (p.kind === "STORYLINE") return [`${head}: empty until storylines exist`];
  const lines = [`${head}: ${p.facts.length ? formatFacts(p.facts) : "nothing to add"}`];
  if (p.take) lines.push(`     The fan host's ${formatTake(p.take)}`);
  return lines;
}

/** The episode's title, then its talking points, then any other live takes. */
export function formatRundown(r: Rundown): string {
  const lines = [r.title, ...r.points.flatMap(formatPoint)];
  const rest = r.takes.slice(1);
  if (rest.length) lines.push(`  Other live takes: ${rest.map((t) => `${t.kind.toLowerCase()} (${t.heat})`).join(", ")}`);
  return lines.join("\n");
}
