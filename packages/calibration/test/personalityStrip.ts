/**
 * ADR-102 step 2 (contracts P1 and the sheets): the pins' strip on calibration's side. The stand-in league file
 * gained, on every man, the three personality ratings (`footballIdentity`, `bodyControl`, `leadership`, after
 * `pocketFeel`) and a rolled sheet (`personality.needs` and `personality.type`, where the placeholder
 * `{ needs: {}, type: "quiet" }` stood); the importer's `standin-personality` wrote them. A run with personality
 * off plays each leaned man's rolled volatility (`forSwitches`), so taking the ratings and the sheet off a
 * switched-off read gives the players as they were before the step, to the byte. (Attributes' own strip,
 * `withoutStandinPersonality`, is not importable here: calibration imports only what ADR-079 R1 and ADR-086 R1
 * name from attributes.)
 */
import type { PlayerState } from "@ff/contracts";

/** ADR-102 P1's ratings, in the registry's order. */
export const PERSONALITY_RATING_KEYS = ["footballIdentity", "bodyControl", "leadership"] as const;

/** The players with ADR-102's three ratings taken off and the sheet's placeholder back (his patience, if any, kept in its place). */
export function withoutPersonality(players: readonly PlayerState[]): PlayerState[] {
  return players.map((p) => {
    const values = { ...p.attributes.values };
    for (const k of PERSONALITY_RATING_KEYS) delete values[k];
    return { ...p, attributes: { ...p.attributes, values }, personality: { ...p.personality, needs: {}, type: "quiet" } };
  });
}
