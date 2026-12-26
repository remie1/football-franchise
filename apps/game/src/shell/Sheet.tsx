/** A sheet of paper beside the thing it belongs to, or below it on a narrow screen. */
import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { Shot } from "../scenes/Scene.js";

/** How the camera stands while the sheet lies there: beside it, or above it on a narrow screen. */
export interface Frame {
  side?: number;
  clear?: Shot["clear"];
}

const UPRIGHT = "(max-width: 640px) and (min-height: 561px), (max-width: 900px) and (orientation: portrait)";

/** What was picked comes to stand in the middle of what the sheet leaves free beside it. */
function beside(paper: HTMLElement, left: boolean): Frame {
  const screen = window.innerWidth;
  const free = left ? (paper.offsetLeft + paper.offsetWidth + screen) / 2 : paper.offsetLeft / 2;
  return { side: free / screen - 0.5 };
}

export function Sheet({ title, sub, wide = false, left = false, back, go, onClose, children }: {
  title: ReactNode;
  sub?: ReactNode;
  wide?: boolean;
  /** Which side it lies on. */
  left?: boolean;
  /** The words on its button. */
  back: string;
  /**
   * Moves the camera up to what was picked, or (null) back. Where the way there is a walk, it returns a promise, and the
   * sheet is laid down once that has settled.
   */
  go: (frame: Frame | null) => void | Promise<unknown>;
  onClose: () => void;
  children: ReactNode;
}) {
  const box = useRef<HTMLElement>(null);
  const move = useRef(go);
  move.current = go;
  useLayoutEffect(() => {
    const upright = window.matchMedia(UPRIGHT);
    const paper = box.current!;
    let live = true;
    let first = true;
    const lay = (): void => {
      if (!live) return;
      paper.classList.remove("walking");
      paper.focus({ preventScroll: true });
    };
    const stand = (): void => {
      // While something covers the whole screen there is nothing to measure.
      if (paper.offsetHeight === 0) return;
      const top = document.querySelector(".room-top")!.getBoundingClientRect().bottom / window.innerHeight;
      const walk = move.current(upright.matches ? { clear: [Math.min(0.2, top), 1 - paper.offsetHeight / window.innerHeight] } : beside(paper, left));
      if (first && walk instanceof Promise) {
        paper.classList.add("walking");
        void walk.then(lay, lay);
      }
      first = false;
    };
    stand();
    if (!paper.classList.contains("walking")) paper.focus({ preventScroll: true });
    // A long page opens where the season stands.
    const now = paper.querySelector("tr.mine");
    if (now !== null) paper.scrollTop = now.getBoundingClientRect().top - paper.getBoundingClientRect().top - paper.clientHeight / 2;
    // Below the thing it grows upward as its page arrives, so the camera stands again.
    const grown = new ResizeObserver(() => { if (upright.matches) stand(); });
    grown.observe(paper);
    window.addEventListener("resize", stand);
    return () => { live = false; grown.disconnect(); window.removeEventListener("resize", stand); void move.current(null); };
  }, [wide, left]);
  return (
    <section ref={box} className={`paper ${left ? "left" : ""} ${wide ? "wide" : ""}`} role="dialog" aria-labelledby="paper-title" tabIndex={-1}>
      <h1 id="paper-title">{title}</h1>
      {sub && <p className="sub">{sub}</p>}
      {children}
      <button className="back" onClick={onClose}>{back}</button>
    </section>
  );
}
