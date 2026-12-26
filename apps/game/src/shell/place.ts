/** What the frame around the places and the places themselves tell each other. */
import type { HubView, ScheduleRow, TeamId, TeamLabel } from "@ff/contracts";
import type { SpotId } from "../scenes/office.js";
import type { HostWindow, ViewOf } from "./useView.js";

export type PlaceId = "office" | "building" | "league";
export const PLACE_NAMES: readonly (readonly [PlaceId, string])[] = [["office", "Office"], ["building", "The Building"], ["league", "The League"]];

/** One hour and one weather for all places. */
export interface Sky {
  night: boolean;
  rain: boolean;
}

/** Whose discs lie on the table. */
export interface TableTeams {
  teams: readonly TeamLabel[];
  you: TeamId;
}

/** What is picked up, in any place. "office" in the League is the League Office; in the Building, a room or a shut door by its name. */
export type Open = { in: "office"; at: SpotId } | { in: "league"; at: TeamId | "office" } | { in: "building"; at: string };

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
