/**
 * `@ff/host` — the game host (ADR-098). It holds the player's franchise and plays its league for the
 * game screens, which send it commands and get views back (contracts H1-H2). It runs in a browser
 * worker or in Node alike (ADR-098 §3).
 *
 * IMPORT BOUNDARY (Charter §4 rule 1, Amendment 15): `@ff/contracts`; from `@ff/calibration/host`,
 * `@ff/franchise` and `@ff/narrative`, only the names ADR-098 §5 lists (held by
 * `test/surface.test.ts`). Nothing imports this package but the game's worker entry.
 */
export { createHost, nextStop, startingDuties, DUTIES, type Host } from "./host.js";
export { playsOf } from "./film.js";
