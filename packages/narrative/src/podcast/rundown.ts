/**
 * THE RUNDOWN (ADR-096 §5): an episode's outline, the talking points in show order, each with the
 * facts it may use and a tone from the fans' mood. The script (step 5) is written from the rundown
 * alone, so a writer, templates or AI, cannot invent a fact.
 *
 * Episodes (owner's Q6 b): one after each of the team's games (its `PUBLIC_MOOD_UPDATED` for that
 * week is the cutoff, so the episode knows exactly what the fans knew), and one at each offseason
 * moment that moved the team's mood. A local show (Q1 a): only the chosen team's episodes.
 */
import type { GameKind, MoodSeat, Position } from "@ff/contracts";
import { subjectKey, type HeldReading, type Moment, type PodcastSeason, type TeamGame } from "./season.js";
import { chartSpot, DEFENSE, draftSpot, liveTakes, OFFENSE, STARTERS, type Fact, type Take } from "./takes.js";

export type PointKind = "COLD_OPEN" | "GAME" | "TREND" | "MOOD" | "NEXT_WEEK" | "LONG_VIEW" | "STORYLINE";
export type MoodTone = "FURIOUS" | "ANGRY" | "MIXED" | "HAPPY" | "THRILLED";

export interface TalkingPoint {
  readonly kind: PointKind;
  readonly tone: MoodTone;
  readonly facts: readonly Fact[];
  /** The mood segment's take, when one is live. */
  readonly take?: Take;
}

export interface EpisodeRef {
  readonly team: string;
  /** The team's `PUBLIC_MOOD_UPDATED` this episode is cut at. */
  readonly seq: number;
  readonly kind: "GAME" | "OFFSEASON";
  readonly phase: string;
  readonly week?: number;
  readonly gameKind?: GameKind;
}

export interface Rundown extends EpisodeRef {
  readonly season: number;
  readonly title: string;
  readonly points: readonly TalkingPoint[];
  /** Every live take, hottest first; the mood segment voices the first. */
  readonly takes: readonly Take[];
}

/** CHOSEN: the tone buckets on a fan mood from -100 to +100. */
export const TONE_LINES = { FURIOUS: -60, ANGRY: -25, HAPPY: 25, THRILLED: 60 } as const;
export function toneOf(fans: number): MoodTone {
  if (fans <= TONE_LINES.FURIOUS) return "FURIOUS";
  if (fans <= TONE_LINES.ANGRY) return "ANGRY";
  if (fans >= TONE_LINES.THRILLED) return "THRILLED";
  if (fans >= TONE_LINES.HAPPY) return "HAPPY";
  return "MIXED";
}

/** Game-moment causes (franchise's mood causes) the cold open leads with, strongest first. */
const MOMENTS = ["COMEBACK", "BLOWN_LEAD", "WON_LATE", "LOST_LATE"] as const;
/** Offseason causes worth an episode's cold open, strongest first. */
const OFFSEASON_MOMENTS = ["COACH_FIRED", "GM_FIRED", "NEW_HIRE", "BIG_SIGNING", "FIRST_ROUND_PICK"] as const;

const ev = (seq: number) => `event ${seq}`;
const round1 = (n: number) => Math.round(n * 10) / 10 + 0;
const recordText = (r: { wins: number; losses: number; ties: number }) => `${r.wins}-${r.losses}${r.ties ? `-${r.ties}` : ""}`;

/** The team's episodes in the season, in order. */
export function episodes(s: PodcastSeason, team: string): EpisodeRef[] {
  const out: EpisodeRef[] = [];
  for (const e of s.events) {
    if (e.event.type !== "PUBLIC_MOOD_UPDATED" || String(e.event.payload.team) !== team) continue;
    const week = e.event.payload.week;
    if (week !== undefined) {
      const game = s.events.find((g) => g.seq < e.seq && g.event.type === "GAME_COMPLETED" && g.at.phase === e.at.phase && g.at.week === e.at.week
        && (String(g.event.payload.result.home) === team || String(g.event.payload.result.away) === team));
      if (game === undefined || game.event.type !== "GAME_COMPLETED") continue;
      out.push({ team, seq: e.seq, kind: "GAME", phase: e.at.phase, week, gameKind: game.event.payload.kind });
    } else if (e.event.payload.readings.some((r) => r.change !== 0)) {
      out.push({ team, seq: e.seq, kind: "OFFSEASON", phase: e.at.phase });
    }
  }
  return out;
}

/** Build one episode's rundown. */
export function rundown(s: PodcastSeason, ref: EpisodeRef): Rundown {
  const m = s.at(ref.seq);
  const team = ref.team;
  const name = s.teamName(team);
  const fans = m.readings(team).filter((r) => r.audience === "FANS");
  const media = m.readings(team).filter((r) => r.audience === "MEDIA");
  const teamFans = fans.find((r) => r.subject.kind === "TEAM");
  const teamTone = toneOf(teamFans?.value ?? 0);
  const takes = liveTakes(s, m, team, ref.kind === "GAME");
  const points: TalkingPoint[] = [];

  if (ref.kind === "GAME") {
    const game = m.games(team).at(-1)!;
    const opp = s.teamName(game.opponent);
    const title = `${name.nickname} ${game.us > game.them ? "beat" : game.us < game.them ? "lose to" : "tie"} the ${opp.nickname}, ${game.us}-${game.them}`;
    points.push(coldOpen(game, teamFans), gamePoint(s, game, fans, teamTone));
    const trend = trendPoint(s, m, team, teamTone);
    if (trend) points.push(trend);
    points.push(moodPoint(s, team, fans, media, takes));
    const next = nextWeekPoint(s, m, team, game, teamTone);
    if (next) points.push(next);
    const long = longViewPoint(s, m, team, teamTone, true);
    if (long) points.push(long);
    points.push({ kind: "STORYLINE", tone: teamTone, facts: [] });
    return { ...ref, season: s.season, title: `${s.season} ${game.kind === "REGULAR" ? `week ${ref.week}` : game.kind.toLowerCase().replace(/_/g, " ")}: ${title}`, points, takes };
  }

  const moment = offseasonMoment(s, m, team, fans);
  points.push({ kind: "COLD_OPEN", tone: teamTone, facts: moment });
  points.push(moodPoint(s, team, fans, media, takes));
  const long = longViewPoint(s, m, team, teamTone, false);
  if (long) points.push(long);
  points.push({ kind: "STORYLINE", tone: teamTone, facts: [] });
  const what = moment.find((f) => f.key === "moment")?.value ?? "the offseason";
  return { ...ref, season: s.season, title: `${s.season} ${ref.phase.toLowerCase().replace(/_/g, " ")}: ${name.nickname}, ${String(what).toLowerCase().replace(/_/g, " ")}`, points, takes };
}

/** 1. The one moment: a comeback, a blown lead or a late finish if the fans felt one; else the biggest quarter. */
function coldOpen(game: TeamGame, teamFans: HeldReading | undefined): TalkingPoint {
  const from = ev(game.seq);
  const causes = teamFans?.causes ?? [];
  const tone = toneOf(teamFans?.value ?? 0);
  const late = MOMENTS.find((c) => causes.includes(c));
  const periods = (game.result.periods ?? []).map((p) => ({ period: p.period, us: game.home ? p.home : p.away, them: game.home ? p.away : p.home }));
  if (late) {
    const last = periods.at(-1);
    return { kind: "COLD_OPEN", tone, facts: [
      { key: "moment", value: late, from: ev(teamFans!.seq) },
      ...(last ? [{ key: "lastPeriod", value: last.period, from }, { key: "lastPeriodScore", value: `${last.us}-${last.them}`, from }] : []),
      { key: "final", value: `${game.us}-${game.them}`, from },
    ] };
  }
  const big = [...periods].sort((a, b) => Math.abs(b.us - b.them) - Math.abs(a.us - a.them) || a.period - b.period)[0];
  return { kind: "COLD_OPEN", tone, facts: big === undefined ? [{ key: "final", value: `${game.us}-${game.them}`, from }] : [
    { key: "moment", value: big.us >= big.them ? "BIG_QUARTER" : "BAD_QUARTER", from },
    { key: "period", value: big.period, from },
    { key: "periodScore", value: `${big.us}-${big.them}`, from },
    { key: "final", value: `${game.us}-${game.them}`, from },
  ] };
}

/** 2. The game: score, where, what kind of result the fans read it as, who was great and who was bad. */
function gamePoint(s: PodcastSeason, game: TeamGame, fans: readonly HeldReading[], tone: MoodTone): TalkingPoint {
  const from = ev(game.seq);
  const teamFans = fans.find((r) => r.subject.kind === "TEAM");
  const opp = s.teamName(game.opponent);
  const players = fans.filter((r) => r.subject.kind === "PLAYER");
  const great = players.filter((r) => r.causes.includes("PLAYED_ABOVE_RATING")).sort((a, b) => b.change - a.change)[0];
  const bad = players.filter((r) => r.causes.includes("PLAYED_BELOW_RATING")).sort((a, b) => a.change - b.change)[0];
  const who = (r: HeldReading, key: string): Fact[] => r.subject.kind === "PLAYER"
    ? [{ key, value: s.playerName(String(r.subject.player)), from: "players" }, { key: `${key}Position`, value: s.position(String(r.subject.player)) ?? "?", from: "players" }]
    : [];
  return { kind: "GAME", tone, facts: [
    { key: "opponent", value: `${opp.city} ${opp.nickname}`, from },
    { key: "where", value: game.home ? "HOME" : "AWAY", from },
    { key: "score", value: `${game.us}-${game.them}`, from },
    { key: "result", value: game.us > game.them ? "WIN" : game.us < game.them ? "LOSS" : "TIE", from },
    ...(teamFans ? teamFans.causes.map((c) => ({ key: "read", value: c, from: ev(teamFans.seq) })) : []),
    ...(great ? who(great, "great") : []),
    ...(bad ? who(bad, "bad") : []),
  ] };
}

/** 3. The trend: record and streak, the last three games against the ones before, and a record since a starter got hurt. */
function trendPoint(s: PodcastSeason, m: Moment, team: string, tone: MoodTone): TalkingPoint | undefined {
  const games = m.games(team);
  const last = games.at(-1)!;
  const from = ev(last.seq);
  const facts: Fact[] = [
    { key: "record", value: recordText(m.record(team)), from },
  ];
  const streak = m.streak(team);
  if (Math.abs(streak) >= 2) facts.push({ key: streak > 0 ? "winningStreak" : "losingStreak", value: Math.abs(streak), from });
  if (games.length >= 6) {
    const mean = (xs: number[]) => round1(xs.reduce((a, b) => a + b, 0) / xs.length);
    const recent = games.slice(-3), before = games.slice(0, -3);
    facts.push(
      { key: "lastThreeScored", value: mean(recent.map((g) => g.us)), from },
      { key: "lastThreeAllowed", value: mean(recent.map((g) => g.them)), from },
      { key: "beforeScored", value: mean(before.map((g) => g.us)), from },
      { key: "beforeAllowed", value: mean(before.map((g) => g.them)), from },
    );
  }
  // A starter hurt during the season, with a game before it and two or more since.
  const since = startersOut(s, m, team)
    .filter((h) => games.some((g) => g.seq < h.seq) && games.filter((g) => g.seq > h.seq).length >= 2)
    .sort((a, b) => a.seq - b.seq || a.player.localeCompare(b.player))[0];
  if (since) {
    const after = games.filter((g) => g.seq > since.seq);
    const w = after.filter((g) => g.us > g.them).length, l = after.filter((g) => g.us < g.them).length;
    facts.push(
      { key: "hurtStarter", value: s.playerName(since.player), from: "players" },
      { key: "recordSinceHurt", value: `${w}-${l}${after.length - w - l ? `-${after.length - w - l}` : ""}`, from },
    );
  }
  return facts.length > 1 || games.length > 1 ? { kind: "TREND", tone, facts } : undefined;
}

/** 4. The mood segment: the hottest take's subject (or the most extreme one), fans and media on it. */
function moodPoint(s: PodcastSeason, team: string, fans: readonly HeldReading[], media: readonly HeldReading[], takes: readonly Take[]): TalkingPoint {
  const top = takes[0];
  const key = top === undefined ? undefined : top.subject.kind === "TEAM" ? "TEAM"
    : top.subject.kind === "STAFF" ? `STAFF:${top.subject.seat}:${top.subject.staff}` : `PLAYER:${top.subject.player}`;
  const subject = (key !== undefined ? fans.find((r) => subjectKey(r) === key) : undefined)
    ?? [...fans].sort((a, b) => Math.abs(b.value) - Math.abs(a.value) || subjectKey(a).localeCompare(subjectKey(b)))[0];
  const teamFans = fans.find((r) => r.subject.kind === "TEAM");
  const teamMedia = media.find((r) => r.subject.kind === "TEAM");
  const facts: Fact[] = [];
  if (teamFans) facts.push({ key: "fansOnTeam", value: round1(teamFans.value), from: ev(teamFans.seq) });
  if (teamMedia) facts.push({ key: "mediaOnTeam", value: round1(teamMedia.value), from: ev(teamMedia.seq) });
  if (subject && subject.subject.kind !== "TEAM") {
    const sk = subjectKey(subject);
    const m = media.find((r) => subjectKey(r) === sk);
    facts.push(...subjectFacts(s, subject), { key: "fansOnSubject", value: round1(subject.value), from: ev(subject.seq) });
    if (m) facts.push({ key: "mediaOnSubject", value: round1(m.value), from: ev(m.seq) });
    for (const c of subject.causes) facts.push({ key: "why", value: c, from: ev(subject.seq) });
  }
  const tone = toneOf(subject?.value ?? teamFans?.value ?? 0);
  return { kind: "MOOD", tone, facts, ...(top ? { take: top } : {}) };
}

function subjectFacts(s: PodcastSeason, r: HeldReading): Fact[] {
  if (r.subject.kind === "STAFF") return [
    { key: "subject", value: s.staffName(String(r.subject.staff)), from: "coaching" },
    { key: "seat", value: r.subject.seat, from: ev(r.seq) },
  ];
  if (r.subject.kind === "PLAYER") return [
    { key: "subject", value: s.playerName(String(r.subject.player)), from: "players" },
    { key: "position", value: s.position(String(r.subject.player)) ?? "?", from: "players" },
  ];
  return [];
}

/** Starters out hurt now: a man hurt at the top of his chart, or just moved off it while hurt. */
function startersOut(s: PodcastSeason, m: Moment, team: string) {
  return m.hurt(team).flatMap((h) => {
    const where = chartSpot(s, m, h.player);
    if (where === undefined || where.team !== team || where.spot > (STARTERS[where.position] ?? 1)) return [];
    const chart = m.chart(team, where.position);
    const filler = chart.find((p) => p !== h.player && !m.hurt(team).some((x) => x.player === p));
    return [{ ...h, position: where.position, filler }];
  });
}

/** 5. Next week: the opponent and its record, who is hurt and who fills in. */
function nextWeekPoint(s: PodcastSeason, m: Moment, team: string, game: TeamGame, tone: MoodTone): TalkingPoint | undefined {
  if (game.kind !== "REGULAR") return undefined; // the playoff bracket's next game isn't public in the schedule
  const next = s.schedule.filter((g) => g.kind === "REGULAR" && g.at.week > game.week && (String(g.home) === team || String(g.away) === team))
    .sort((a, b) => a.at.week - b.at.week)[0];
  if (next === undefined) return undefined;
  const oppId = String(next.home) === team ? String(next.away) : String(next.home);
  const opp = s.teamName(oppId);
  const facts: Fact[] = [
    { key: "opponent", value: `${opp.city} ${opp.nickname}`, from: "schedule" },
    { key: "where", value: String(next.home) === team ? "HOME" : "AWAY", from: "schedule" },
    { key: "week", value: next.at.week, from: "schedule" },
    { key: "opponentRecord", value: recordText(m.record(oppId)), from: m.games(oppId).length ? ev(m.games(oppId).at(-1)!.seq) : "schedule" },
  ];
  if (next.at.week > game.week + 1) facts.push({ key: "byeFirst", value: "yes", from: "schedule" });
  // Starters hurt since the last game get named, with who fills in; the ones already out are counted.
  const previous = m.games(team).at(-2)?.seq ?? -1;
  const out = startersOut(s, m, team);
  const fresh = out.filter((h) => h.seq > previous).sort((a, b) => b.weeksLeft - a.weeksLeft || a.player.localeCompare(b.player));
  if (out.length > fresh.length) facts.push({ key: "startersStillOut", value: out.length - fresh.length, from: ev(Math.max(...out.filter((h) => h.seq <= previous).map((h) => h.seq))) });
  for (const h of fresh.slice(0, 3)) {
    facts.push(
      { key: "out", value: s.playerName(h.player), from: "players" },
      { key: "outPosition", value: h.position, from: "league" },
      { key: "outWeeks", value: h.weeksLeft, from: ev(h.seq) },
      { key: "outInjury", value: h.kind, from: ev(h.seq) },
      ...(h.filler ? [{ key: "fillsIn", value: s.playerName(h.filler), from: "league" }] : []),
    );
  }
  return { kind: "NEXT_WEEK", tone, facts };
}

/** 6. The long view, only when something is building. */
function longViewPoint(s: PodcastSeason, m: Moment, team: string, tone: MoodTone, inSeason: boolean): TalkingPoint | undefined {
  const facts: Fact[] = [];
  const readings = m.readings(team).filter((r) => r.audience === "FANS");
  const has = (c: string) => readings.find((r) => r.causes.includes(c));
  for (const [cause, unit] of [["AGING_OFFENSE", OFFENSE], ["AGING_DEFENSE", DEFENSE]] as const) {
    const r = has(cause);
    if (!r) continue;
    const ages = unit.flatMap((p: Position) => m.chart(team, p).slice(0, STARTERS[p] ?? 1)).map((p) => s.age(p)).filter((a): a is number => a !== undefined);
    facts.push({ key: "aging", value: cause === "AGING_OFFENSE" ? "offense" : "defense", from: ev(r.seq) });
    if (ages.length) facts.push({ key: `${cause === "AGING_OFFENSE" ? "offense" : "defense"}StartersAge`, value: round1(ages.reduce((a, b) => a + b, 0) / ages.length), from: "players" });
  }
  const tight = has("TIGHT_CAP_NEXT_YEAR");
  if (tight) facts.push({ key: "tightCapNextYear", value: "yes", from: ev(tight.seq) });
  // Big deals coming due: a starter in his deal's last year among the team's ten biggest cap hits.
  const due: { player: string; hit: number }[] = [];
  for (const [position, men] of m.charts().get(team) ?? []) {
    for (const p of men.slice(0, STARTERS[position] ?? 1)) {
      const rank = s.capRank(team, p);
      if (s.lastSeason(p, m.seq)?.season === s.season && rank !== undefined && rank <= 10) due.push({ player: p, hit: s.capHit(p, m.seq)! });
    }
  }
  for (const d of due.sort((a, b) => b.hit - a.hit || a.player.localeCompare(b.player)).slice(0, 2)) {
    facts.push({ key: "dealEnding", value: s.playerName(d.player), from: "contracts" }, { key: "dealEndingCapHit", value: d.hit, from: "contracts" });
  }
  const last = m.games(team).filter((g) => g.kind === "REGULAR").at(-1);
  if (inSeason && last && last.week >= 10) {
    const spot = draftSpot(s, m, team);
    if (spot <= 8) facts.push({ key: "draftSpotOnCourse", value: spot, from: ev(last.seq) });
  }
  return facts.length ? { kind: "LONG_VIEW", tone, facts } : undefined;
}

/** An offseason episode's moment: the strongest offseason cause, and whom it was about. */
function offseasonMoment(s: PodcastSeason, m: Moment, team: string, fans: readonly HeldReading[]): Fact[] {
  for (const c of OFFSEASON_MOMENTS) {
    const r = fans.find((x) => x.causes.includes(c));
    if (!r) continue;
    const facts: Fact[] = [{ key: "moment", value: c, from: ev(r.seq) }, ...subjectFacts(s, r)];
    if (c === "COACH_FIRED" || c === "GM_FIRED") {
      const seat: MoodSeat = c === "GM_FIRED" ? "GM" : "HEAD_COACH";
      const fired = m.staffMoves(team).filter((mv) => mv.move === "FIRED").at(-1);
      if (fired) facts.push({ key: "fired", value: s.staffName(fired.staff), from: ev(fired.seq) });
      const now = m.seat(team, seat);
      if (now) facts.push({ key: "inSeatNow", value: s.staffName(now), from: "coaching" });
    }
    return facts;
  }
  const biggest = [...fans].sort((a, b) => Math.abs(b.change) - Math.abs(a.change) || subjectKey(a).localeCompare(subjectKey(b)))[0];
  return biggest ? [{ key: "moment", value: biggest.causes[0] ?? "MOOD_MOVED", from: ev(biggest.seq) }, ...subjectFacts(s, biggest)] : [];
}
