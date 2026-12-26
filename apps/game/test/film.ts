/**
 * One real game as the host hands it to the screens, for the Stadium's tests (ADR-108). It is the host's own league, seed
 * `iron`, the tenth team of LIST_TEAMS, its second game (NEW_FRANCHISE, ADVANCE twice, VIEW of the GAME window): you are
 * T10, the Miami Surf, at home to T11, the Boston Blizzard; 237 plays, 54 drives, 67 to 66 for you. `BONES` are the
 * fourteen of the player's body in the picture pack (`player.json`), which is not in the repository.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import type { GameView } from "@ff/contracts";
import type { Bone } from "../src/gameday/skeleton.js";

export const FILM = JSON.parse(gunzipSync(readFileSync(join(__dirname, "film.json.gz"))).toString("utf8")) as GameView;

type At = [number, number, number];
const bone = (name: string, parent: number, at: At, to: At): Bone & { to: At } => ({ name, parent, at, to });

export const BONES: Bone[] = [
  bone("pelvis", -1, [0, 0, 0.965], [0, -0.005, 1.085]), bone("belly", 0, [0, -0.005, 1.085], [0, -0.01, 1.29]),
  bone("chest", 1, [0, -0.01, 1.29], [0, -0.004, 1.515]), bone("head", 2, [0, -0.004, 1.515], [0, 0.018, 1.695]),
  bone("armL", 2, [-0.205, -0.012, 1.455], [-0.3866, -0.012, 1.2225]), bone("foreL", 4, [-0.3866, -0.012, 1.2225], [-0.6003, -0.012, 0.9491]),
  bone("thighL", 0, [-0.098, 0, 0.945], [-0.128, 0.012, 0.515]), bone("shinL", 6, [-0.128, 0.012, 0.515], [-0.142, -0.02, 0.095]),
  bone("footL", 7, [-0.142, -0.02, 0.095], [-0.158, 0.155, 0.032]),
  bone("armR", 2, [0.205, -0.012, 1.455], [0.3866, -0.012, 1.2225]), bone("foreR", 9, [0.3866, -0.012, 1.2225], [0.6003, -0.012, 0.9491]),
  bone("thighR", 0, [0.098, 0, 0.945], [0.128, 0.012, 0.515]), bone("shinR", 11, [0.128, 0.012, 0.515], [0.142, -0.02, 0.095]),
  bone("footR", 12, [0.142, -0.02, 0.095], [0.158, 0.155, 0.032]),
];
