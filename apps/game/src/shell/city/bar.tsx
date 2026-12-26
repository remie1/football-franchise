/**
 * The bar across from the stadium: the fans. On the television over it, your last final and your next game; on the
 * sheet, what they think. The sheet's shape, and the look of a picture on a screen, are the television station's too.
 */
import type { MoodAudience, PublicOpinion, ScheduleRow, TeamLabel } from "@ff/contracts";
import { matchup, nickname, roundWord } from "../../scenes/notes.js";
import { barName, cityOf } from "../../scenes/cities.js";
import { AIR, type Draw, type Marks, type Size } from "../../scenes/pens.js";
import { positionWord } from "../rooms/words.js";
import { isNeutral, noGameLeft } from "../words.js";
import { feeling, MOVED, reasons, seatSubject, type Subject, type Who } from "./opinions.js";
import { cityCall, editionsOf, opinionsOf, unheard, whenOf, type CityNews, type CityPaperProps, type CityRoom } from "./room.js";

// --- the sheet ------------------------------------------------------------------------------------

export interface Entry {
  key: string;
  name: string;
  /** Beside the name: his job, or his number and position. */
  note?: string;
  feeling: string;
  moved: string;
  says: string[];
}
export interface Section {
  title: string;
  entries: Entry[];
}

const MOST_MEN = 3;
const JOBS = { HEAD_COACH: "Head coach", GM: "General manager", OC: "Offensive coordinator", DC: "Defensive coordinator" } as const;

type Seat = PublicOpinion & { about: { kind: "SEAT" } };
type Man = PublicOpinion & { about: { kind: "MAN" } };
const isSeat = (o: PublicOpinion): o is Seat => o.about.kind === "SEAT";
const isMan = (o: PublicOpinion): o is Man => o.about.kind === "MAN";

/**
 * What one audience thinks, in the order it is told: the team, you, your coaches, and the men it is loudest about.
 * Being of two minds is only worth a line about the team and about you.
 */
export function voices(news: CityNews, audience: MoodAudience): Section[] {
  const when = whenOf(news);
  const used = new Set<string>();
  const heard = opinionsOf(news).filter((o) => o.audience === audience);
  const entry = (o: PublicOpinion, key: string, who: Who, subject: Subject, name: string, note?: string): Entry => ({
    key, name, ...(note === undefined ? {} : { note }),
    feeling: feeling(audience, who, o.mood, when, key, used),
    moved: MOVED[audience][o.moved],
    says: reasons(subject, audience, o.causes, when, key, used),
  });
  const sections: Section[] = [];
  const add = (title: string, entries: Entry[]): void => { if (entries.length > 0) sections.push({ title, entries }); };

  const team = heard.find((o) => o.about.kind === "TEAM");
  if (team !== undefined) add("The team", [entry(team, "team", "team", "team", `The ${nickname(news.hub.you.team)}`)]);

  const seats = heard.filter(isSeat);
  const seat = (s: Seat["about"]["seat"]): Seat | undefined => seats.find((o) => o.about.seat === s);
  add("You", (["HEAD_COACH", "GM"] as const).flatMap((job) => {
    const o = seat(job);
    return o?.about.you === true ? [entry(o, `you ${job}`, "you", seatSubject(job), JOBS[job])] : [];
  }));
  add("The coaches", (["HEAD_COACH", "OC", "DC"] as const).flatMap((job) => {
    const o = seat(job);
    if (o === undefined || o.about.you || o.mood === "SPLIT") return [];
    const { name } = o.about;
    return [entry(o, `${job} ${name ?? ""}`, "coach", seatSubject(job), name ?? JOBS[job], name === undefined ? undefined : JOBS[job])];
  }));

  add("The men", heard.filter(isMan).filter((o) => o.mood !== "SPLIT").slice(0, MOST_MEN).map((o) => {
    const { man } = o.about;
    return entry(o, String(man.player), "man", "man", man.name, `No. ${man.number}, ${positionWord(man.position)}`);
  }));
  return sections;
}

/** Why there is nothing to hear yet, or "". */
export function silence(news: CityNews): string {
  if (news.views.PUBLIC === undefined) return "";
  if (unheard(news)) return "This franchise began before anybody kept track of fans and writers. A new franchise has them from its first day.";
  return opinionsOf(news).length === 0 ? "Ask again after your first game." : "";
}

export function Voices({ news, audience }: { news: CityNews; audience: MoodAudience }) {
  if (news.views.PUBLIC === undefined) return null;
  const nothing = silence(news);
  if (nothing !== "") return <p>{nothing}</p>;
  return (
    <div className="folder city-voices">
      {voices(news, audience).map(({ title, entries }) => (
        <section key={title}>
          <h3>{title}</h3>
          {entries.map((e) => (
            <div key={e.key} className="voice">
              <p className="who"><b>{e.name}</b>{e.note !== undefined && <span>{e.note}</span>}</p>
              <p className="feeling"><strong>{e.feeling}</strong><small>{e.moved}</small></p>
              {e.says.length > 0 && <p className="why">{e.says.join(" ")}</p>}
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

// --- the look of a screen ------------------------------------------------------------------------

/** Both screens of the street are this size, behind an old set's round glass. */
export const SCREEN: Size = [1024, 768];
export const AIR_COLORS = { back: "#0b0e0d", panel: "#141a18", rule: "#2c3833", white: "#f2f5f3", muted: "#a9b4af", accent: "#22e584" } as const;

export interface Say {
  color?: string;
  weight?: number;
  /** It is squeezed to be no wider than this. */
  most?: number;
  align?: CanvasTextAlign;
  /** As it is written, in place of capitals. */
  plain?: boolean;
}
export function say(c: Draw, words: string, x: number, y: number, size: number, { color = AIR_COLORS.white, weight = 700, most = 900, align = "center", plain = false }: Say = {}): void {
  c.font = `${weight} ${size}px ${AIR}`;
  c.fillStyle = color;
  c.textAlign = align;
  c.fillText(plain ? words : words.toUpperCase(), x, y, most);
}

export function fill(c: Draw, color: string, x: number, y: number, w: number, h: number): void {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

export function clearScreen(c: Draw): void {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.textBaseline = "alphabetic";
  fill(c, AIR_COLORS.back, 0, 0, ...SCREEN);
}

/** A team's logo on a pool of light, so that a dark one shows. */
function lit(c: Draw, team: TeamLabel, marks: Marks, x: number, y: number, size: number): void {
  const pool = c.createRadialGradient(x, y, 0, x, y, size * 0.72);
  pool.addColorStop(0, "rgba(214,224,219,.5)");
  pool.addColorStop(0.62, "rgba(214,224,219,.24)");
  pool.addColorStop(1, "rgba(214,224,219,0)");
  fill(c, pool as unknown as string, x - size * 0.72, y - size * 0.72, size * 1.44, size * 1.44);
  const mark = marks(team);
  if (mark !== undefined) c.drawImage(mark, x - size / 2, y - size / 2, size, size);
}

// --- the television -------------------------------------------------------------------------------

/** "Pittsburgh, home". */
export function whereWord(row: ScheduleRow, us: TeamLabel): string {
  const where = isNeutral(row) ? "neutral ground" : row.home ? "home" : "away";
  return `${cityCall(row.opponent, us)}, ${where}`;
}

/** The champion, once somebody has won it: as the paper told it, in its lead when the game was yours. */
export function champion(news: CityNews): { team: TeamLabel; beaten: TeamLabel; score: string } | undefined {
  const stories = editionsOf(news).flatMap(({ lead, pages }) => [...(lead === undefined ? [] : [lead]), ...pages.flatMap((p) => p.stories)]);
  const game = stories.flatMap((s) => s.games).find((g) => g.kind === "CHAMPIONSHIP" && g.result !== undefined);
  const result = game?.result;
  if (game === undefined || result?.winner === undefined) return undefined;
  const homeWon = game.home.team === result.winner;
  return {
    team: homeWon ? game.home : game.away,
    beaten: homeWon ? game.away : game.home,
    score: `${Math.max(result.away, result.home)}-${Math.min(result.away, result.home)}`,
  };
}

function nextStrip(c: Draw, news: CityNews): void {
  const { hub } = news;
  const next = hub.nextGame;
  fill(c, AIR_COLORS.panel, 82, 562, 860, 128);
  fill(c, hub.you.team.colors?.secondary ?? AIR_COLORS.accent, 82, 562, 860, 8);
  if (next === undefined || noGameLeft(hub)) {
    say(c, noGameLeft(hub) ? "Your season is over" : "First round off", 512, 652, 68, { most: 800 });
    return;
  }
  say(c, "Next", 120, 650, 62, { color: AIR_COLORS.accent, align: "left" });
  say(c, roundWord(next), 262, 646, 46, { color: AIR_COLORS.muted, weight: 600, align: "left", most: 230 });
  say(c, whereWord(next, hub.you.team), 910, 650, 62, { align: "right", most: 410 });
}

function finalOnScreen(c: Draw, news: CityNews, last: ScheduleRow, marks: Marks): void {
  const { away, home, winner } = matchup(news.hub.you.team, last);
  say(c, "Final", 512, 132, 100);
  say(c, roundWord(last), 512, 182, 44, { color: AIR_COLORS.muted, weight: 600 });
  const sides = [["away", away, 210, 408], ["home", home, 814, 616]] as const;
  for (const [which, side, logoX, scoreX] of sides) {
    lit(c, side.team, marks, logoX, 328, 220);
    say(c, side.team.city, logoX, 476, 36, { color: AIR_COLORS.muted, weight: 600, most: 270 });
    say(c, nickname(side.team), logoX, 532, 62, { most: 290 });
    say(c, String(side.score ?? ""), scoreX, 410, 224, { color: winner === which ? AIR_COLORS.accent : AIR_COLORS.white, most: 176 });
  }
  fill(c, AIR_COLORS.rule, 510, 262, 4, 150);
  nextStrip(c, news);
}

function championOnScreen(c: Draw, news: CityNews, won: NonNullable<ReturnType<typeof champion>>, marks: Marks): void {
  say(c, `${news.hub.calendar.season} champions`, 512, 148, 96);
  lit(c, won.team, marks, 512, 342, 300);
  say(c, won.team.name, 512, 584, 92, { most: 860 });
  say(c, `${won.score} over the ${nickname(won.beaten)}`, 512, 660, 52, { color: AIR_COLORS.muted, weight: 600, most: 760 });
}

function comingOnScreen(c: Draw, news: CityNews, marks: Marks): void {
  const { nextGame: row, you: { team: us } } = news.hub;
  say(c, "Up next", 512, 140, 92);
  if (row === undefined) {
    lit(c, us, marks, 512, 390, 340);
    say(c, us.name, 512, 650, 84, { most: 840 });
    return;
  }
  say(c, roundWord(row), 512, 192, 46, { color: AIR_COLORS.muted, weight: 600 });
  lit(c, row.opponent, marks, 512, 384, 300);
  say(c, whereWord(row, us), 512, 642, 96, { most: 840 });
}

export function drawTelevision(c: Draw, news: CityNews, _look: unknown, marks: Marks): void {
  clearScreen(c);
  const { hub } = news;
  const won = hub.seasonOver ? champion(news) : undefined;
  if (won !== undefined) championOnScreen(c, news, won, marks);
  else if (hub.lastGame?.result !== undefined) finalOnScreen(c, news, hub.lastGame, marks);
  else comingOnScreen(c, news, marks);
}

// --- the door ---------------------------------------------------------------------------------------

const MOOD_AT_THE_BAR = {
  FURIOUS: "furious", ANGRY: "angry", UNHAPPY: "not happy", SPLIT: "of two minds", PLEASED: "pleased", HAPPY: "happy", THRILLED: "thrilled",
} as const;

function says(news: CityNews): string {
  if (news.views.PUBLIC === undefined) return "";
  if (unheard(news)) return "Your game is on the TV";
  const team = opinionsOf(news).find((o) => o.audience === "FANS" && o.about.kind === "TEAM");
  return team === undefined ? "Quiet until your first game" : `The fans are ${MOOD_AT_THE_BAR[team.mood]}`;
}

function Paper({ hub, views }: CityPaperProps) {
  return <Voices news={{ hub, views }} audience="FANS" />;
}

export const bar: CityRoom = {
  name: (hub) => barName(cityOf(hub.you.team.team)),
  says,
  sub: () => "Across from the stadium. What the fans think.",
  size: SCREEN,
  draw: drawTelevision,
  Paper,
};
