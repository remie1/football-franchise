/** A sheet of paper beside the thing it belongs to, or below it on a narrow screen. */
import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { Shot } from "../scenes/Scene.js";

/** How the camera stands while the sheet lies there: beside it, or above it on a narrow screen. */
export interface Frame {
  side?: number;
  clear?: Shot["clear"];
}

const UPRIGHT = "(max-width: 640px), (max-width: 900px) and (orientation: portrait)";

export function Sheet({ title, sub, wide = false, left = false, back, go, onClose, children }: {
  title: ReactNode;
  sub?: ReactNode;
  wide?: boolean;
  /** Which side it lies on. */
  left?: boolean;
  /** The words on its button. */
  back: string;
  /** Moves the camera up to what was picked, or (null) back. */
  go: (frame: Frame | null) => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const box = useRef<HTMLElement>(null);
  const move = useRef(go);
  move.current = go;
  useLayoutEffect(() => {
    const upright = window.matchMedia(UPRIGHT);
    const paper = box.current!;
    const stand = (): void => {
      const top = document.querySelector(".room-top")!.getBoundingClientRect().bottom / window.innerHeight;
      move.current(upright.matches ? { clear: [Math.min(0.2, top), 1 - paper.offsetHeight / window.innerHeight] } : { side: (left ? 1 : -1) * (wide ? 0.22 : 0.17) });
    };
    stand();
    paper.focus({ preventScroll: true });
    // A long page opens where the season stands.
    const now = paper.querySelector("tr.mine");
    if (now !== null) paper.scrollTop = now.getBoundingClientRect().top - paper.getBoundingClientRect().top - paper.clientHeight / 2;
    // Below the thing it grows upward as its page arrives, so the camera stands again.
    const grown = new ResizeObserver(() => { if (upright.matches) stand(); });
    grown.observe(paper);
    upright.addEventListener("change", stand);
    return () => { grown.disconnect(); upright.removeEventListener("change", stand); move.current(null); };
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
