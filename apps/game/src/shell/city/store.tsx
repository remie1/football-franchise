/**
 * The team's store: the men. In the window, a shirt with the number of the man the fans like best right now; on the
 * sheet, whose shirts sell and whose hang on the marked-down rack. It goes by what the fans think and nothing else.
 */
import type { PublicMood, PublicOpinion, ManName } from "@ff/contracts";
import { nickname } from "../../scenes/notes.js";
import type { Draw, Size } from "../../scenes/pens.js";
import { drawNumber } from "../../scenes/signs.js";
import { positionWord } from "../rooms/words.js";
import { mainCauses, pick, type When } from "./opinions.js";
import { opinionsOf, unheard, whenOf, type CityNews, type CityPaperProps, type CityRoom } from "./room.js";

type Liking = PublicOpinion & { about: { kind: "MAN"; man: ManName } };

const LIKED: readonly PublicMood[] = ["PLEASED", "HAPPY", "THRILLED"];
const DISLIKED: readonly PublicMood[] = ["FURIOUS", "ANGRY", "UNHAPPY"];
const SELLING = 3;
const MARKED_DOWN = 2;

const men = (news: CityNews): Liking[] => opinionsOf(news).filter((o): o is Liking => o.audience === "FANS" && o.about.kind === "MAN");

/** The man whose number is in the window, the others whose shirts sell, and the rack. */
export function shelves(news: CityNews): { window: Liking | undefined; selling: Liking[]; rack: Liking[] } {
  const all = men(news);
  const [window, ...others] = all.filter((o) => LIKED.includes(o.mood));
  return { window, selling: others.slice(0, SELLING), rack: all.filter((o) => DISLIKED.includes(o.mood)).slice(0, MARKED_DOWN) };
}

/** Why a man stands where he does, as the store's staff would put it. It says what happened, nothing about the till. */
export const TAGS: Readonly<Record<string, readonly string[]>> = {
  PLAYED_ABOVE_RATING: [
    "He played better than expected last time out.", "His last game beat what people expect of him.", "A big last game for him.",
    "He turned heads in his last game.", "His last outing was a cut above.", "More than anybody asked for, last time out.",
  ],
  PLAYED_BELOW_RATING: [
    "His last game was below what people expect.", "He had a quiet one by his standards.", "Last time out did not go his way.",
    "His last outing fell short.", "People expected more from his last game.", "A game he would like back.",
  ],
  PLAYING_ABOVE_RATING: [
    "He has been ahead of expectations for weeks.", "Weeks of better than expected.", "His good run is several games old.",
    "Game after game, more than expected.", "He has strung the good ones together.", "A strong stretch, and counting.",
  ],
  PLAYING_BELOW_RATING: [
    "He has been short of expectations for weeks.", "Several games in a row below par.", "His rough patch is weeks old.",
    "Game after game, less than expected.", "A long stretch of not enough.", "His slump has lasted a while.",
  ],
  LONG_INJURY: [
    "He is hurt, and it is a long one.", "Out for a good stretch with an injury.", "A serious injury has him sidelined.",
    "An injury that takes weeks to heal.", "He is on the shelf for a while.", "He has a long road back.",
  ],
  BIG_CONTRACT: ["He signed one of the team's big contracts.", "Big new deal, big expectations.", "One of the richest deals on the team is his."],
  BIG_SIGNING: ["A marquee free agent signing.", "He came in as a big free agent.", "One of the bigger signings on the market."],
  FIRST_ROUND_PICK: ["A first-round pick.", "He was the team's first-rounder.", "Drafted in the first round."],
  OWN_REHAB: ["He is doing his rehab his own way.", "He has his own plan for getting healthy.", "His comeback is on his own terms."],
  REHAB_RIFT: ["He and the club are at odds over his rehab.", "His rehab has turned into a public quarrel.", "The fight over his recovery is out in the open."],
  HOLDOUT: ["He is holding out over his contract.", "His contract holdout goes on.", "He wants a new deal and is holding out."],
  TRADE_REQUEST: ["He has asked to be traded.", "His trade request is public.", "He wants to play somewhere else."],
  RETIREMENT_WATCH: ["He is said to be thinking about retiring.", "Talk of retirement follows him.", "This might be his last season."],
  NO_GAME: [
    "He had no game this week.", "Nothing new from him this week.", "Fans are going on what they saw before.",
    "He did not suit up this week.", "His last showing still does the talking.", "No new game to judge him by.",
  ],
};
/** For a man with no reason that is known here. */
const PLAIN: readonly string[] = ["His name comes up a lot.", "Shoppers have opinions about him.", "People ask for him by number."];

export function tag(o: Liking, when: When, used: Set<string>): string {
  const [first] = mainCauses("man", o.causes);
  return pick(TAGS[first?.key ?? ""] ?? PLAIN, when, `store ${o.about.man.player}`, used);
}

// --- the window -------------------------------------------------------------------------------------

const SIZE: Size = [800, 780];
/** How light a color is, 0 to 1. */
const light = (hex: string): number =>
  [1, 3, 5].reduce((sum, at, i) => sum + [0.2126, 0.7152, 0.0722][i]! * (parseInt(hex.slice(at, at + 2), 16) / 255) ** 2.2, 0);
const CREAM = "#e9e0cd";

/** The team's second color, or cream where that would not show on a shirt in the first. */
export function numberColor(first: string | undefined, second: string | undefined): string {
  if (second === undefined) return CREAM;
  if (first === undefined) return second;
  const [a, b] = [light(first), light(second)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 1.8 ? CREAM : second;
}

/** How high the sheet of the number on the shirt is; the figures take most of it. */
const NUMBER_HIGH = 532;

export function drawWindow(c: Draw, news: CityNews): void {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, ...SIZE);
  const best = shelves(news).window;
  if (best === undefined) return;
  const sheet = drawNumber(best.about.man.number, NUMBER_HIGH);
  c.drawImage(sheet, (SIZE[0] - sheet.width) / 2, (SIZE[1] - sheet.height) / 2);
  const { colors } = news.hub.you.team;
  c.save();
  c.globalCompositeOperation = "source-in";
  c.fillStyle = numberColor(colors?.primary, colors?.secondary);
  c.fillRect(0, 0, ...SIZE);
  c.restore();
}

// --- the door and the sheet -------------------------------------------------------------------------

function says(news: CityNews): string {
  if (news.views.PUBLIC === undefined) return "";
  if (unheard(news)) return "The door is open";
  const best = shelves(news).window;
  if (best !== undefined) return `Number ${best.about.man.number} is in the window`;
  return opinionsOf(news).length === 0 ? "The window waits for week one" : "No shirt stands out yet";
}

function Shirts({ title, list, when, used }: { title: string; list: readonly Liking[]; when: When; used: Set<string> }) {
  if (list.length === 0) return null;
  return (
    <section>
      <h3>{title}</h3>
      <ul className="shirts">
        {list.map((o) => (
          <li key={String(o.about.man.player)}>
            <span className="number">{o.about.man.number}</span>
            <p><b>{o.about.man.name}</b>, {positionWord(o.about.man.position)}. {tag(o, when, used)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function StorePage({ news }: { news: CityNews }) {
  if (news.views.PUBLIC === undefined) return null;
  if (unheard(news)) return <p>This franchise began before anybody kept track of fans and writers, so no shirt is picked for the window. A new franchise has them from its first day.</p>;
  if (opinionsOf(news).length === 0) return <p>Ask again after your first game.</p>;
  const { window, selling, rack } = shelves(news);
  const when = whenOf(news);
  const used = new Set<string>();
  return (
    <div className="folder city-store">
      {window === undefined && <p>No shirt stands out just now, so the window has a plain one.</p>}
      <Shirts title="In the window" list={window === undefined ? [] : [window]} when={when} used={used} />
      {window !== undefined && <p className="meta">No player has the fans warmer right now.</p>}
      <Shirts title="Selling" list={selling} when={when} used={used} />
      <Shirts title="Marked down" list={rack} when={when} used={used} />
    </div>
  );
}

function Paper({ hub, views }: CityPaperProps) {
  return <StorePage news={{ hub, views }} />;
}

export const store: CityRoom = {
  name: (hub) => `The ${nickname(hub.you.team)} Store`,
  says,
  sub: () => "Whose shirts sell, and whose do not.",
  size: SIZE,
  draw: drawWindow,
  Paper,
};
