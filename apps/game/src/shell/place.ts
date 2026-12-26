/** What the frame around the places and the places themselves tell each other. */
import type { HostWindow, HubView, ScheduleRow, TeamId, TeamLabel } from "@ff/contracts";
import type { BuildingStage } from "../scenes/BuildingStage.js";
import type { CityStage } from "../scenes/CityStage.js";
import type { LeagueStage } from "../scenes/LeagueStage.js";
import type { SpotId } from "../scenes/office.js";
import type { OfficeStage } from "../scenes/OfficeStage.js";
import type { YouStage } from "../scenes/YouStage.js";
import type { ViewOf } from "./useView.js";

export type PlaceId = "office" | "building" | "city" | "league" | "you";
/** In the order the header has them. The Stadium stands before the last one, while there is a game of yours to see. */
export const PLACE_NAMES: readonly (readonly [PlaceId, string])[] = [["office", "Office"], ["building", "The Building"], ["city", "The City"], ["league", "The League"], ["you", "You"]];

export interface Stages {
  office: OfficeStage;
  building: BuildingStage;
  city: CityStage;
  league: LeagueStage;
  you: YouStage;
}
/** The places' pictures: absent while they are being opened, null when there are none to show. */
export type Opened = { readonly [P in PlaceId]?: Stages[P] | null | undefined };

/** One hour and one weather for all places. */
export interface Sky {
  night: boolean;
  rain: boolean;
}

/** What the day is like at your stadium. */
export interface Today {
  /** You play there today, or have. */
  home: boolean;
  /** The season is over: nobody is about any more. */
  over: boolean;
}

/** Whose discs lie on the table. */
export interface TableTeams {
  teams: readonly TeamLabel[];
  you: TeamId;
}

/** What is picked up, in any place. "office" in the League is the League Office; in the Building and the City it is a room or a shut door by its name, and in your dressing room a thing. */
export type Open = { in: "office"; at: SpotId } | { in: "league"; at: TeamId | "office" } | { in: "building" | "city" | "you"; at: string };

/** The league's news: how you stand, and what the windows of your own team show. */
export type Views = { [W in Exclude<HostWindow, "HUB">]?: ViewOf<W> };

/** What a place does while a week is played. Each resolves when you have seen enough. */
export interface Place {
  /** The games begin. `yours`: your own game this week, if you have one. */
  kickoff(yours: ScheduleRow | undefined): Promise<void>;
  /** They are over; the score is not out yet. */
  whistle(): Promise<void>;
  /** After the final score: back to where you were. */
  home(): void;
}

export const pause = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));

export interface News {
  hub: HubView;
  /** Absent until the first answers are there. */
  views?: Views;
}
