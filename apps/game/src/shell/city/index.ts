/** The places on the street that open. */
import { bar } from "./bar.js";
import { paper } from "./paper.js";
import type { CityId, CityRoom } from "./room.js";
import { station } from "./station.js";
import { store } from "./store.js";

/** In the order a list of them has. */
export const CITY_IDS: readonly CityId[] = ["paper", "station", "bar", "store"];
export const CITY_ROOMS: Readonly<Record<CityId, CityRoom>> = { paper, station, bar, store };
