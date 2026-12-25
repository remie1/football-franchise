/** Looking around: the place follows the mouse, or is dragged with a finger. */
import { useEffect } from "react";
import type { Scene } from "./Scene.js";

export function useLook(stage: { current: { readonly scene: Scene } | null }, on: boolean): void {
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
