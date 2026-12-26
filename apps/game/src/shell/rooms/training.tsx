/** The Training Room. */
import type { PaperProps, Room } from "./room.js";

function Paper(_: PaperProps) {
  return null;
}

export const training: Room = {
  name: "The Training Room",
  says: () => "",
  sub: () => "",
  size: [1300, 1100],
  draw: () => {},
  Paper,
};
