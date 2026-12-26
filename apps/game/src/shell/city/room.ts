/**
 * What a place on your city's street is to the frame round it (ADR-111 D7): the words at its door, what is on its
 * wall, and the sheet beside that. Every place is a file here and stands in `index.ts`. A place only words and lays
 * out what the host sent.
 */
import type { ComponentType } from "react";
import type { HubView, NewsEdition, NewsStory, PublicOpinion, TeamLabel } from "@ff/contracts";
import { nickname } from "../../scenes/notes.js";
import type { Draw, Marks, Size } from "../../scenes/pens.js";
import type { Views } from "../place.js";
import type { Send } from "../useView.js";
import { noGameLeft } from "../words.js";
import type { When } from "./opinions.js";

export type CityId = "paper" | "station" | "bar" | "store";

/** How you stand and what the host has to tell. A window that has not answered yet is absent. */
export interface CityNews {
  hub: HubView;
  views: Views;
}

/** What is looked at on the sheet, so that the wall shows it too. */
export interface CityLook {
  /** Which paper is open: 0 or absent is the newest. */
  edition?: number;
}

export interface CityPaperProps extends CityNews {
  send: Send;
  look: CityLook;
  onLook: (look: CityLook) => void;
  /** The games there is film of (films.ts). */
  films: ReadonlySet<string>;
  /** Watch one of them at the Stadium. */
  onWatch: (film: string) => void;
  /** Another team's folder. */
  onTeam: (team: TeamLabel) => void;
}

export interface CityRoom {
  name: (hub: HubView) => string;
  /** Under its name on the street: what it has, in about thirty letters. "" until the host has answered. */
  says: (news: CityNews) => string;
  /** Under its name on the sheet. */
  sub: (news: CityNews) => string;
  /** The canvas on its wall. */
  size: Size;
  /** Draws all of it. The page is bare where it is white; a screen is filled; the window is clear round the number. */
  draw: (c: Draw, news: CityNews, look: CityLook, marks: Marks) => void;
  /** Its wall goes by what is looked at. */
  follows?: boolean;
  Paper: ComponentType<CityPaperProps>;
}

/** The fonts of these walls beyond the pens' own: whoever draws them waits for these first. */
export const CITY_FONTS = [
  '800 60px "Playfair Display"', '400 36px Georgia', '700 40px "Barlow Condensed"', '600 40px "Barlow Condensed"',
];

/** A story and the heading it was printed under. */
export interface Printed {
  story: NewsStory;
  under: string;
}
/** The league's stories of one paper, in print order. */
export const leagueStories = (edition: NewsEdition): Printed[] => edition.pages.flatMap((page) => page.stories.map((story) => ({ story, under: page.label })));

export const editionsOf = ({ views }: CityNews): NewsEdition[] => views.NEWS?.editions ?? [];

export const opinionsOf = ({ views }: CityNews): PublicOpinion[] => views.PUBLIC?.opinions ?? [];

/** This franchise keeps no fans and writers. */
export const unheard = ({ views }: CityNews): boolean => views.PUBLIC?.heard === false;

/** "Week 10, 2027". */
export const editionDate = (edition: NewsEdition): string => `${edition.label}, ${edition.at.season}`;

/** A team by its city, or by its nickname where `other` is from the same city. */
export const cityCall = (team: TeamLabel, other: TeamLabel): string =>
  team.city === other.city && team.team !== other.team ? nickname(team) : team.city;

/** When the words are said: another week, other words. */
export const whenOf = ({ hub }: CityNews): When => ({
  season: hub.calendar.season,
  step: hub.calendar.week + (hub.calendar.phase === "PLAYOFFS" ? 18 : 0),
  done: noGameLeft(hub),
});

/** `text` in lines no wider than `most`, in the font the canvas has. A word that is wider alone has its own line. */
export function wrap(c: Draw, text: string, most: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const last = lines.at(-1);
    if (last !== undefined && c.measureText(`${last} ${word}`).width <= most) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}
