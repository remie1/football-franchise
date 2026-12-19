/**
 * ADR-102 step 2: the personality sheet franchise reads.
 *
 * Every player now carries a rolled sheet (attributes, ADR-102 §4), but franchise reads it only with the
 * personality switch on. With it off, the default, every man reads the placeholder each man carried before
 * the sheets were filled: no needs (so each reader's own default weight) and type quiet. So with the switch
 * off every deal, every coach's roster fit and everything that follows them stay as they were.
 *
 * His `patience` (ADR-087 P6) is not part of this: it was drawn before the sheets and is read as before.
 */
import type { PersonalitySheet, PlayerState } from "@ff/contracts";

/** The sheet every player carried before ADR-102 filled them (ADR-079 Q7's placeholder). */
export const PLACEHOLDER_SHEET: Readonly<PersonalitySheet> = Object.freeze({ needs: Object.freeze({}), type: "quiet" });

/** His needs and type as franchise reads them: his own with the switch on, the placeholder's with it off. */
export function readSheet(p: PlayerState, personality: boolean | undefined): Pick<PersonalitySheet, "needs" | "type"> {
  return personality === true ? p.personality : PLACEHOLDER_SHEET;
}
