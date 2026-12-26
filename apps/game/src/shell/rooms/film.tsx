/** The Film Room. */
import type { PaperProps, Room } from "./room.js";

function Paper(_: PaperProps) {
  return null;
}

export const film: Room = {
  name: "The Film Room",
  says: () => "",
  sub: () => "",
  size: [1600, 900],
  follows: true,
  draw: () => {},
  Paper,
};
