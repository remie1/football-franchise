/** The rooms of the Building that open. */
import type { Inside } from "../../scenes/building.js";
import { coaches } from "./coaches.js";
import { film } from "./film.js";
import { locker } from "./locker.js";
import { rehab } from "./rehab.js";
import type { Room } from "./room.js";
import { training } from "./training.js";

/** In the order a list of them has. */
export const ROOM_IDS: readonly Inside[] = ["locker", "training", "coaches", "film", "rehab"];
export const ROOMS: Readonly<Record<Inside, Room>> = { locker, training, film, coaches, rehab };
