/**
 * The names in a picture that lead somewhere: a button for each, which follows its thing as the camera moves
 * (scenes/labels.ts). For the pointer and the keyboard alike. Where a finger drags a place that is wider than
 * the screen, an arrow at each edge says that there is more that way, and goes there.
 */
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Labels } from "../scenes/labels.js";
import type { Point, Scene } from "../scenes/Scene.js";

export interface PlaceSpot {
  id: string;
  /** Where its ring is. */
  at: Point;
  /** The thing it is on, if that is one that stands in front of the picture. */
  on?: string | undefined;
  /** Its name goes to the left of the ring. */
  left?: boolean | undefined;
  name: string | undefined;
  /** The line under the name. */
  says: string;
  /** Drawn fainter. */
  shut?: boolean | undefined;
}

/** The buttons are there at once, for the keyboard; they show once `placed` puts them on their things. */
export function Spots({ box, scene, spots, placed, onPress, onPoint }: {
  box: RefObject<HTMLDivElement>;
  scene: Scene;
  spots: readonly PlaceSpot[];
  placed: boolean;
  onPress: (id: string) => void;
  onPoint?: (id: string | null) => void;
}) {
  const hangs = useRef<Labels>();
  const [more, setMore] = useState<readonly [boolean, boolean]>([false, false]);
  // The names are hung again only when what hangs where has changed, not each time the lines under them do.
  const hung = JSON.stringify(spots.map((s) => [s.id, s.at, s.left ?? false, s.on]));
  useLayoutEffect(() => {
    if (!placed) return;
    const labels = new Labels(scene, () => Array.from(document.querySelectorAll("[data-keep-clear]")), { waits: true, onPast: (left, right) => setMore([left, right]) });
    hangs.current = labels;
    const buttons = Array.from(box.current!.children) as HTMLElement[];
    labels.set(spots.map((s, i) => ({ el: buttons[i]!, at: s.at, left: s.left ?? false, ...(s.on === undefined ? {} : { on: s.on }) })));
    return () => { labels.free(); setMore([false, false]); };
  }, [scene, box, hung, placed]);
  const point = (id: string | null): void => onPoint?.(id);
  const turn = (side: 0 | 1): void => {
    const at = hangs.current?.past[side];
    if (at !== undefined) scene.face(at);
  };
  return (
    <>
      <div ref={box} className={`spots doors ${placed ? "" : "unplaced"}`} data-drags-room>
        {spots.map((s) => (
          <button key={s.id} data-spot={s.id} className={`spot ${s.shut === true ? "shut" : ""}`} onClick={() => onPress(s.id)}
            onPointerEnter={() => point(s.id)} onPointerLeave={() => point(null)} onBlur={() => point(null)}
            onFocus={(e) => {
              point(s.id);
              if (placed && e.currentTarget.classList.contains("off")) scene.face(s.at);
            }}>
            <i /><span><b>{s.name}</b><em>{s.says}</em></span>
          </button>
        ))}
      </div>
      {/* The keyboard and a screen reader have every name already, and the view turns to the one they are on. */}
      {(["left", "right"] as const).map((side, i) => more[i] === true && (
        <button key={side} type="button" className={`turn ${side}`} tabIndex={-1} aria-hidden data-keep-clear onClick={() => turn(i as 0 | 1)}>
          <svg viewBox="0 0 24 24" width="22" height="22"><path d={side === "left" ? "M15 5 8 12l7 7" : "m9 5 7 7-7 7"} /></svg>
        </button>
      ))}
    </>
  );
}
