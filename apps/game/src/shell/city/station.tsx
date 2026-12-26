/**
 * The television station: the writers. On the big monitor, tonight's rundown; on the sheet, what they think. The
 * rundown is your city's paper's own headlines and your next game: nothing is made up to fill it.
 */
import { channelName, cityOf } from "../../scenes/cities.js";
import { roundWord } from "../../scenes/notes.js";
import { AIR, type Draw } from "../../scenes/pens.js";
import { noGameLeft, versusWord } from "../words.js";
import { AIR_COLORS, clearScreen, fill, say, SCREEN, Voices } from "./bar.js";
import { cityCall, editionsOf, leagueStories, opinionsOf, unheard, wrap, type CityNews, type CityPaperProps, type CityRoom } from "./room.js";

export interface Item {
  tag: string;
  text: string;
}

const LINES = 4;

/** "Week 11: at Pittsburgh". */
function nextItem({ hub }: CityNews): Item[] {
  const next = hub.nextGame;
  if (next === undefined || noGameLeft(hub)) return [];
  return [{ tag: "Next", text: `${roundWord(next)}: ${versusWord(next)} ${cityCall(next.opponent, hub.you.team)}` }];
}

/** Tonight's four lines at most: your game, the league's biggest stories, and your next game. */
export function rundown(news: CityNews): Item[] {
  const next = nextItem(news);
  const edition = editionsOf(news)[0];
  if (edition === undefined) {
    const games = news.views.SCHEDULE?.games.filter((g) => g.kind === "REGULAR").length ?? 0;
    return games === 0 ? next : [...next, { tag: "The season", text: `${games} games to play` }];
  }
  const lead: Item[] = edition.lead === undefined ? [] : [{ tag: "Your game", text: edition.lead.headline }];
  const league = leagueStories(edition)
    .sort((a, b) => b.story.importance - a.story.importance)
    .slice(0, LINES - lead.length - next.length)
    .map(({ story, under }) => ({ tag: story.yours ? "Your team" : under === edition.label ? "Around the league" : under, text: story.headline }));
  return [...lead, ...league, ...next];
}

const LEFT = 108;
const WIDE = 808;
const TOP = 184;
const ROW = 132;

/** A headline in two lines at most, smaller when it must be. */
function headline(c: Draw, text: string, top: number): void {
  for (const size of [44, 40, 34]) {
    c.font = `700 ${size}px ${AIR}`;
    const lines = wrap(c, text, WIDE);
    if ((lines.length <= (size === 44 ? 1 : 2)) || size === 34) {
      lines.slice(0, 2).forEach((line, i) => say(c, line, LEFT, top + size + i * size * 1.04, size, { align: "left", most: WIDE, plain: true }));
      return;
    }
  }
}

export function drawMonitor(c: Draw, news: CityNews): void {
  clearScreen(c);
  const { team } = news.hub.you;
  say(c, channelName(cityOf(team.team)), LEFT, 134, 76, { align: "left", most: 500 });
  say(c, "Tonight", 1024 - LEFT, 134, 56, { color: AIR_COLORS.accent, align: "right" });
  fill(c, team.colors?.secondary ?? AIR_COLORS.accent, LEFT, 156, WIDE, 8);
  rundown(news).forEach(({ tag, text }, i) => {
    const top = TOP + i * ROW;
    if (i > 0) fill(c, AIR_COLORS.rule, LEFT, top - 12, WIDE, 3);
    say(c, tag, LEFT, top + 18, 28, { color: AIR_COLORS.muted, weight: 600, align: "left" });
    headline(c, text, top + 18);
  });
}

const MOOD_ON_AIR = {
  FURIOUS: "scathing", ANGRY: "critical", UNHAPPY: "doubtful", SPLIT: "not convinced", PLEASED: "approving", HAPPY: "impressed", THRILLED: "glowing",
} as const;

function says(news: CityNews): string {
  if (news.views.PUBLIC === undefined) return "";
  if (unheard(news)) return "Tonight's show is on";
  const team = opinionsOf(news).find((o) => o.audience === "MEDIA" && o.about.kind === "TEAM");
  return team === undefined ? "On the air after week one" : `The writers are ${MOOD_ON_AIR[team.mood]}`;
}

function Paper({ hub, views }: CityPaperProps) {
  return <Voices news={{ hub, views }} audience="MEDIA" />;
}

export const station: CityRoom = {
  name: (hub) => channelName(cityOf(hub.you.team.team)),
  says,
  sub: () => "What the writers think.",
  size: SCREEN,
  draw: drawMonitor,
  Paper,
};
