/** The Coaches' Room. */
import type { PaperProps, Room } from "./room.js";

function Paper(_: PaperProps) {
  return null;
}

export const coaches: Room = {
  name: "The Coaches' Room",
  says: () => "",
  sub: () => "",
  size: [1900, 915],
  draw: () => {},
  Paper,
};
