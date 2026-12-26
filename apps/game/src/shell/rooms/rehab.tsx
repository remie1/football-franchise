/** The Rehab Center. */
import type { PaperProps, Room } from "./room.js";

function Paper(_: PaperProps) {
  return null;
}

export const rehab: Room = {
  name: "The Rehab Center",
  says: () => "",
  sub: () => "",
  size: [1400, 1080],
  draw: () => {},
  Paper,
};
