/**
 * The office itself, behind every screen of the game: one canvas that stays while the screens on top of it
 * change. It reports the stage once the room is open, or that there is no room (no pictures, no WebGL 2),
 * and then the screens show on plain paper.
 */
import { useEffect, useRef, useState } from "react";
import type { Pictures } from "../shell/settings.js";
import { FIRST_BYTES } from "./office.js";
import { OfficeStage } from "./OfficeStage.js";

/** Where the rooms' pictures lie. They are not in the repository (assets/scenes/office.json lists them). */
const BASE = `${import.meta.env.BASE_URL}scenes/office/`;
/** The big films are AV1. A phone, or a browser that can't play those, gets the smaller H.264 ones. */
const plays = (): boolean => document.createElement("video").canPlayType('video/mp4; codecs="av01.0.12M.08"') === "probably";

export function RoomBackdrop({ pictures, still, color, hidden, onStage }: {
  pictures: Exclude<Pictures, "OFF">;
  still: boolean;
  /** The team color the room is painted in; none: as the pictures came. */
  color: string | undefined;
  hidden: boolean;
  /** The open room; null when there is none to show; undefined when the open one is being let go. */
  onStage: (stage: OfficeStage | null | undefined) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [come, setCome] = useState(0);
  const [open, setOpen] = useState(false);
  const stage = useRef<OfficeStage | null>(null);

  useEffect(() => {
    // A canvas of its own for every opening: a browser gives a canvas one WebGL context for good.
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    box.current!.append(canvas);
    const touch = window.matchMedia("(hover: none)").matches;
    let live = true;
    let bytes = 0;
    let handed = false;
    setOpen(false);
    setCome(0);
    const fail = (why: unknown): void => {
      if (!live) return;
      handed = false;
      console.warn("The office can't be shown, so the game shows on plain paper.", why);
      onStage(null);
    };
    // A graphics card can take its context back (a driver restart, a phone short of memory): the room would stay black.
    canvas.addEventListener("webglcontextlost", () => fail("the graphics context was lost"));
    try {
      const made = (stage.current = new OfficeStage(canvas, { still, touch, small: touch || pictures === "LIGHT" || !plays() }));
      made.open(BASE, (n) => { bytes += n; if (live) setCome(Math.min(1, bytes / FIRST_BYTES)); }).then(() => {
        if (!live) return;
        setOpen(true);
        handed = true;
        onStage(made);
      }, fail);
    } catch (e) { fail(e); }
    return () => {
      live = false;
      stage.current?.free();
      stage.current = null;
      canvas.remove();
      if (handed) onStage(undefined);   // nobody may go on using a stage that is gone
    };
  }, [pictures, still, onStage]);

  // Also while the room is opening. It comes after the effect that makes the stage, and runs again for a new one.
  useEffect(() => { stage.current?.wear(color); }, [color, pictures, still, onStage]);

  useEffect(() => {
    if (!open) return;
    stage.current?.cover(hidden);
  }, [hidden, open]);

  useLook(stage, open);
  return (
    <div className="room" hidden={hidden}>
      <div ref={box} />
      <div className={`room-cover ${open ? "gone" : ""}`} aria-hidden={open}>
        <p>Opening the office<span className="room-bar"><i style={{ transform: `scaleX(${come})` }} /></span></p>
      </div>
    </div>
  );
}

/** Looking around: the room follows the mouse, or is dragged with a finger. */
function useLook(stage: { current: OfficeStage | null }, on: boolean): void {
  useEffect(() => {
    if (!on) return;
    let held: { id: number; x: number; y: number; t: number; vx: number; vy: number } | null = null;
    let mouse = 0;   // a touch screen can send a stray mouse event, but a real mouse sends many
    const down = (e: PointerEvent): void => {
      const onRoom = e.target instanceof Element && e.target.closest("[data-drags-room]") !== null;
      if (e.pointerType !== "mouse" && onRoom) held = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, vx: 0, vy: 0 };
    };
    const move = (e: PointerEvent): void => {
      const scene = stage.current?.scene;
      if (scene === undefined) return;
      if (e.pointerType === "mouse") {
        if (++mouse > 4) scene.look((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
      } else if (held !== null && held.id === e.pointerId) {
        const dx = e.clientX - held.x;
        const dy = e.clientY - held.y;
        const dt = Math.max(4, e.timeStamp - held.t);
        scene.drag(dx, dy);
        held = { id: held.id, x: e.clientX, y: e.clientY, t: e.timeStamp, vx: held.vx * 0.6 + (dx / dt) * 0.4, vy: held.vy * 0.6 + (dy / dt) * 0.4 };
      }
    };
    const up = (e: PointerEvent): void => {
      if (held === null || held.id !== e.pointerId) return;
      if (e.type === "pointerup" && e.timeStamp - held.t < 60) stage.current?.scene.drag(held.vx * 240, held.vy * 240, 4);
      held = null;
    };
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [stage, on]);
}
