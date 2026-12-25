/** Whose color the room behind the screens wears (ADR-106 D10). */
import type { HubView, TeamLabel } from "@ff/contracts";
import type { SavedSlot } from "./saves.js";

/** In the game, your team's; in the new-franchise steps, the picked team's; otherwise that of the franchise to continue. */
export function roomColor(screen: string, hub: HubView | null, picked: TeamLabel | undefined, autosave: SavedSlot | undefined): string | undefined {
  const team = screen === "game" && hub !== null ? hub.you.team : screen === "new" && picked !== undefined ? picked : autosave?.hub.you.team;
  return team?.colors?.primary;
}
