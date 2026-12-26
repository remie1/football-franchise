/** How good a coordinator takes a man to be: "67 to 78", and the same on a scale. */
import type { RatingRange } from "@ff/contracts";

/** The ends of the scale, the same on every page, so that two men's ranges can be compared. */
const FROM = 30;
const TO = 99;
/** How far along the bar, in percent; a rating off the scale is held at its end. */
const along = (rating: number): number => ((Math.min(TO, Math.max(FROM, rating)) - FROM) / (TO - FROM)) * 100;

/** `at`: the position, where the page does not say it elsewhere. The words carry it, so the bar is for the eye only. */
export function Range({ low, high, at }: RatingRange & { at?: string }) {
  return (
    <div className="range">
      <span>{low} to {high}{at === undefined ? "" : ` at ${at}`}</span>
      <span className="scale" aria-hidden="true"><i style={{ left: `${along(low)}%`, width: `${along(high) - along(low)}%` }} /></span>
    </div>
  );
}
