/// <reference types="vite/client" />
/**
 * The teams' logos (assets/teams/, ADR-099): where each picture is, by the `mark` the host sends with a team.
 */
import type { TeamLabel } from "@ff/contracts";

const FILES = import.meta.glob<string>("../../../../assets/teams/logos/*.png", { eager: true, query: "?url", import: "default" });
const BY_NAME = new Map(Object.entries(FILES).map(([path, url]) => [path.slice(path.lastIndexOf("/") + 1), url]));

/** The address of a team's logo, or undefined for a team without one. */
export const markUrl = (team: Pick<TeamLabel, "mark">): string | undefined => (team.mark === undefined ? undefined : BY_NAME.get(team.mark));
