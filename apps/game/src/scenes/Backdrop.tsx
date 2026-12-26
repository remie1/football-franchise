/**
 * A place behind the screens: one canvas that stays while what lies on top of it changes. It reports the
 * stage once the place is open, or that there is none to show (no pictures, no WebGL 2). A place that lies
 * over another (`over`) fades in when it is wanted and out when it is not, and is not drawn while nobody sees it.
 */
import { useEffect, useRef, useState } from "react";
import type { Pictures } from "../shell/settings.js";
import type { Scene, SceneOptions } from "./Scene.js";
import { useLook } from "./useLook.js";

export interface Stage {
  readonly scene: Scene;
  cover(on: boolean): void;
  free(): void;
}

/** How long a place takes to fade in or out, in milliseconds (scenes.css). */
const FADE = 900;
/** The big films are AV1. A phone, or a browser that can't play those, gets the smaller H.264 ones. */
const plays = (): boolean => document.createElement("video").canPlayType('video/mp4; codecs="av01.0.12M.08"') === "probably";

export function Backdrop<S extends Stage>({ says, make, open, tune, bytes, pictures, still, hidden, over = false, behind = false, onStage }: {
  says: string;
  /** A new stage on a new canvas. Throws without WebGL 2. */
  make: (canvas: HTMLCanvasElement, options: SceneOptions) => S;
  open: (stage: S, heard: (bytes: number) => void) => Promise<void>;
  /** What it must know from the start and after every change. */
  tune: (stage: S) => void;
  /** What comes first, for the bar. */
  bytes: number;
  pictures: Exclude<Pictures, "OFF">;
  still: boolean;
  hidden: boolean;
  /** It comes up over a place that is already there, instead of out of the dark. */
  over?: boolean;
  /** Behind the menus. */
  behind?: boolean;
  /** The open stage; null when there is none to show; undefined when the open one is being let go. */
  onStage: (stage: S | null | undefined) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [come, setCome] = useState(0);
  const [ready, setReady] = useState(false);
  /** Its graphics context was taken while nobody saw it: it opens again when it is wanted. */
  const [dropped, setDropped] = useState(false);
  const stage = useRef<S | null>(null);
  const tuned = useRef(tune);
  tuned.current = tune;
  const unseen = useRef(hidden);
  unseen.current = hidden;

  useEffect(() => { if (!hidden) setDropped(false); }, [hidden]);

  useEffect(() => {
    if (dropped) return;
    // A canvas of its own for every opening: a browser gives a canvas one WebGL context for good.
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    box.current!.append(canvas);
    const touch = window.matchMedia("(hover: none)").matches;
    let live = true;
    let had = 0;
    let handed = false;
    setReady(false);
    setCome(0);
    const fail = (why: unknown): void => {
      if (!live) return;
      handed = false;
      console.warn(`${says} failed, so the game goes on without that picture.`, why);
      onStage(null);
    };
    // A graphics card can take its context back (a driver restart, a phone short of memory): the place would stay black.
    canvas.addEventListener("webglcontextlost", () => {
      if (live && unseen.current) setDropped(true);
      else fail("the graphics context was lost");
    });
    try {
      const made = (stage.current = make(canvas, { still, touch, small: touch || pictures === "LIGHT" || !plays() }));
      tuned.current(made);
      open(made, (n) => { had += n; if (live) setCome(Math.min(1, had / bytes)); }).then(() => {
        if (!live) return;
        setReady(true);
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
  }, [says, make, open, bytes, pictures, still, onStage, dropped]);

  useEffect(() => { if (stage.current !== null) tuned.current(stage.current); }, [tune]);

  useEffect(() => {
    if (!ready) return;
    if (!hidden || !over) { stage.current?.cover(hidden); return; }
    const faded = setTimeout(() => stage.current?.cover(true), FADE);
    return () => clearTimeout(faded);
  }, [hidden, over, ready]);

  useLook(stage, ready && !hidden);

  const bar = <p>{says}<span className="room-bar"><i style={{ transform: `scaleX(${come})` }} /></span></p>;
  if (!over) {
    return (
      <div className="room" hidden={hidden}>
        <div ref={box} />
        <div className={`room-cover ${ready ? "gone" : ""}`} aria-hidden={ready}>{bar}</div>
      </div>
    );
  }
  return (
    <div className={`room over ${ready && !hidden ? "up" : ""} ${behind ? "behind" : ""}`}>
      <div ref={box} />
      {!hidden && !ready && <div className="room-wait">{bar}</div>}
    </div>
  );
}
