/** What more than one of the Building's rooms says about men and weeks. Wording only: every number is one the host sent. */
import type { InjuryNote, LineupSpot, PlayerId, Position, SeasonWeek } from "@ff/contracts";
import { weekName } from "../words.js";

const POSITIONS: Record<Position, string> = {
  QB: "quarterback", RB: "running back", FB: "fullback", WR: "wide receiver", TE: "tight end",
  LT: "left tackle", LG: "left guard", C: "center", RG: "right guard", RT: "right tackle",
  DE: "defensive end", DT: "defensive tackle", NT: "nose tackle", OLB: "outside linebacker", MLB: "middle linebacker", ILB: "inside linebacker",
  CB: "cornerback", FS: "free safety", SS: "strong safety", K: "kicker", P: "punter", LS: "long snapper",
};
/** "left tackle". */
export const positionWord = (position: Position): string => POSITIONS[position];
/** The same for a spot of the lineup: "strong safety", "returner". */
export const spotWord = (spot: LineupSpot["spot"]): string => (spot === "KR" ? "returner" : positionWord(spot));
/** "Left tackle", at the start of a line. */
export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

interface Named {
  player: PlayerId;
  name: string;
}
/** All of a man's name but the first word. */
const lastName = ({ name }: Named): string => name.slice(name.indexOf(" ") + 1);
const withLetter = (man: Named): string => `${man.name.charAt(0)}. ${lastName(man)}`;
/** Men by their last names. Where two of `all` share one, the first letter goes before it, "C. Preston", or the whole name where that does not tell them apart. */
export function lastNames(all: Iterable<Named>): (man: Named) => string {
  const men = [...new Map([...all].map((m) => [m.player, m])).values()];
  const alone = (man: Named, of: (m: Named) => string): boolean => !men.some((m) => m.player !== man.player && of(m) === of(man));
  return (man) => (alone(man, lastName) ? lastName(man) : alone(man, withLetter) ? withLetter(man) : man.name);
}

/** In a sentence: "week 16", "the wild card round". */
export const weekPhrase = (at: SeasonWeek): string => (at.kind === "REGULAR" ? weekName(at).toLowerCase() : `the ${weekName(at).toLowerCase()}`);
/** On a board or in a table: how a hurt man stands. "plays", "wk 16", "playoffs", "season" when his is over. */
export function backShort({ plays, back }: InjuryNote): string {
  if (plays) return "plays";
  if (back === undefined) return "season";
  return back.kind === "REGULAR" ? `wk ${back.week}` : "playoffs";
}

const COUNTS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
/** "one week", "five weeks", "12 weeks". */
export const weeksWord = (n: number): string => `${COUNTS[n] ?? n} ${n === 1 ? "week" : "weeks"}`;
