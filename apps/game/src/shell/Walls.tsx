/** Keeps what is on the walls of the Building's rooms up to date. Each room draws its own (rooms/); nothing shows here. */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Inside } from "../scenes/building.js";
import type { BuildingStage } from "../scenes/BuildingStage.js";
import { canvasFonts, type Marks } from "../scenes/pens.js";
import { markImage } from "../scenes/signs.js";
import { ROOM_IDS, ROOMS } from "./rooms/index.js";
import { stalls } from "./rooms/locker.js";
import type { Look, RoomNews } from "./rooms/room.js";

/** The teams' logos: sent for when one is first wanted, and a new function whenever one has come in. */
function useMarks(): Marks {
  const [got, setGot] = useState<ReadonlyMap<string, HTMLImageElement>>(new Map());
  const asked = useRef(new Set<string>());
  return useCallback((team) => {
    const { mark } = team;
    if (mark === undefined) return undefined;
    if (!asked.current.has(mark)) {
      asked.current.add(mark);
      void markImage(team).then((img) => { if (img !== undefined) setGot((was) => new Map(was).set(mark, img)); });
    }
    return got.get(mark);
  }, [got]);
}

/** How long a wall takes from what it showed to what it shows, and how far apart its pictures on the way are (ms). */
const TURN = 700;
const BEAT = 66;

const sameDay = ({ calendar: a }: RoomNews["hub"], { calendar: b }: RoomNews["hub"]): boolean =>
  a.season === b.season && a.phase === b.phase && a.week === b.week && a.day === b.day;

function Wall({ id, stage, hub, views, look, still }: RoomNews & { id: Inside; stage: BuildingStage; look: Look; still: boolean }) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const marks = useMarks();
  /** What the wall shows, or is on the way to. */
  const shown = useRef<{ news: RoomNews; look: Look }>();
  useEffect(() => {
    const page = (canvas.current ??= document.createElement("canvas"));
    const room = ROOMS[id];
    const news = { hub, views };
    const was = shown.current;
    shown.current = { news, look };
    const paint = <T,>(draw: (c: CanvasRenderingContext2D) => T): T => {
      // Setting its size clears it and puts everything back as it was at first.
      [page.width, page.height] = room.size;
      const drawn = draw(page.getContext("2d")!);
      stage.put(id, page);
      return drawn;
    };
    // Only news of the same day turns the wall; a look, a new week and the first drawing are simply there.
    const turns = !still && room.turn !== undefined && was !== undefined && was.look === look
      && (was.news.views !== views || was.news.hub !== hub) && sameDay(was.news.hub, hub);
    const turn = (t: number): boolean => paint((c) => room.turn!(c, was!.news, news, look, marks, t));
    if (!turns || !turn(0)) {
      paint((c) => room.draw(c, news, look, marks));
      return;
    }
    const start = performance.now();
    let timer = setTimeout(function step() {
      const t = Math.min(1, (performance.now() - start) / TURN);
      turn(t);
      if (t < 1) timer = setTimeout(step, BEAT);
    }, BEAT);
    return () => clearTimeout(timer);
  }, [id, stage, hub, views, look, marks, still]);
  return null;
}

const NOTHING: Look = {};
export function Walls({ stage, hub, views, look, still = false }: RoomNews & { stage: BuildingStage; look: Look; still?: boolean }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    void canvasFonts().then(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, []);
  // The near man's number is on his shirt, which is a wall like the others.
  const plates = stalls({ hub, views }, look).slice(1).join();
  useEffect(() => stage.numbers(plates === "" ? [] : plates.split(",").map(Number)), [stage, plates]);
  if (!ready) return null;
  return <>{ROOM_IDS.map((id) => <Wall key={id} id={id} stage={stage} hub={hub} views={views} look={ROOMS[id].follows === true ? look : NOTHING} still={still} />)}</>;
}
