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

function Wall({ id, stage, hub, views, look }: RoomNews & { id: Inside; stage: BuildingStage; look: Look }) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const marks = useMarks();
  useEffect(() => {
    const page = (canvas.current ??= document.createElement("canvas"));
    // Setting its size clears it and puts everything back as it was at first.
    [page.width, page.height] = ROOMS[id].size;
    ROOMS[id].draw(page.getContext("2d")!, { hub, views }, look, marks);
    stage.put(id, page);
  }, [id, stage, hub, views, look, marks]);
  return null;
}

const NOTHING: Look = {};
export function Walls({ stage, hub, views, look }: RoomNews & { stage: BuildingStage; look: Look }) {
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
  return <>{ROOM_IDS.map((id) => <Wall key={id} id={id} stage={stage} hub={hub} views={views} look={ROOMS[id].follows === true ? look : NOTHING} />)}</>;
}
