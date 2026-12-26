/**
 * What a room of the Building is to the frame round it (ADR-109): the words at its door, what is on its wall, and the
 * paper beside that. Every room is a file here and stands in `index.ts`.
 */
import type { ComponentType } from "react";
import type { HubView, PlayerId, TeamLabel } from "@ff/contracts";
import type { Matchup } from "../../scenes/notes.js";
import type { Draw, Marks, Size } from "../../scenes/pens.js";
import type { Views } from "../place.js";
import type { Send } from "../useView.js";

/** What a room is about: how you stand, and what the windows of your own team show. A window that has not answered yet is absent. */
export interface RoomNews {
  hub: HubView;
  views: Views;
}

/** What is looked at on the paper, so that the wall shows it too. With nothing here the wall shows what it does by itself. */
export interface Look {
  /** In the Locker Room: the man at the near stall. */
  man?: PlayerId;
  /** In the Film Room: the game on the screen, under a few words ("Week 9, final"). */
  game?: { tag: string; game: Matchup };
}

export interface PaperProps extends RoomNews {
  send: Send;
  look: Look;
  onLook: (look: Look) => void;
  /** The games there is film of (films.ts). */
  films: ReadonlySet<string>;
  /** Watch one of them at the Stadium. */
  onWatch: (film: string) => void;
  /** Another team's folder. */
  onTeam: (team: TeamLabel) => void;
}

export interface Room {
  name: string;
  /** Under its name in the hall: what is in there today, in a few words. "" when there is nothing to say yet. */
  says: (news: RoomNews) => string;
  /** Under its name on the paper. */
  sub: (news: RoomNews) => string;
  /** The canvas on its wall. */
  size: Size;
  /** Draws all of it. A board and a page are bare where they are white; a screen is filled; what is pinned up is clear where there is nothing. */
  draw: (c: Draw, news: RoomNews, look: Look, marks: Marks) => void;
  /** Its wall goes by what is looked at. */
  follows?: boolean;
  Paper: ComponentType<PaperProps>;
}
