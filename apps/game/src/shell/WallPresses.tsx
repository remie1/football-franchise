/**
 * What can be pressed on a room's wall: real buttons with nothing to see until the pointer is on one, laid on the wall
 * as the camera sees it. For the pointer only; the paper beside has the same for the keyboard.
 */
import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { rooms, type Inside } from "../scenes/building.js";
import type { BuildingStage } from "../scenes/BuildingStage.js";
import { cssMatrix, onWall, tallOnScreen } from "../scenes/onWall.js";
import { ROOMS } from "./rooms/index.js";
import type { Look, RoomNews } from "./rooms/room.js";

/** How high a line must stand on the screen to be pressed, in pixels: for a mouse, and for a finger. */
const LEAST = { mouse: 15, touch: 32 };

function measure(): (text: string, font: string) => number {
  const c = document.createElement("canvas").getContext("2d")!;
  return (text, font) => {
    c.font = font;
    return c.measureText(text).width;
  };
}

export function WallPresses({ id, stage, hub, views, onLook }: RoomNews & { id: Inside; stage: BuildingStage; onLook: (look: Look) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const presses = ROOMS[id].presses?.({ hub, views }, measure()) ?? [];
  const first = presses[0]?.box;
  useLayoutEffect(() => {
    if (first === undefined) return;
    const { scene } = stage;
    const { corners } = rooms("")[id].wall;
    const least = matchMedia("(hover: none)").matches ? LEAST.touch : LEAST.mouse;
    const follow = (): void => {
      const el = box.current!;
      const m = onWall(ROOMS[id].size, corners, (p) => scene.project(p));
      el.hidden = stage.where !== id || tallOnScreen(m, first) < least;
      el.style.transform = cssMatrix(m);
    };
    scene.frames.add(follow);
    follow();
    return () => { scene.frames.delete(follow); };
  }, [id, stage, first === undefined]);
  if (presses.length === 0) return null;
  const [width, height] = ROOMS[id].size;
  return (
    <div ref={box} className="wall-presses" style={{ width, height }} aria-hidden="true" hidden>
      {presses.map((p) => {
        const [left, top, w, h] = p.box;
        const style = { left, top, width: w, height: h, "--from": `${p.under[0]}px`, "--long": `${p.under[1]}px` } as CSSProperties;
        return <button key={p.id} type="button" tabIndex={-1} data-press={p.id} style={style} onClick={() => onLook(p.look)} />;
      })}
    </div>
  );
}
