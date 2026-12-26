/** The Locker Room. */
import type { Look, PaperProps, Room, RoomNews } from "./room.js";

function Paper(_: PaperProps) {
  return null;
}

export const locker: Room = {
  name: "The Locker Room",
  says: () => "",
  sub: () => "",
  size: [330, 435],
  follows: true,
  draw: () => {},
  Paper,
};

/** The numbers over the four stalls, from the near one. */
export function stalls(_news: RoomNews, _look: Look): number[] {
  return [];
}
