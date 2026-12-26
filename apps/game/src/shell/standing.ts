/** Where you stand in a place you can walk about in (scenes/PlaceStage.ts), while nothing is picked up and after you have left. */
import { useEffect, useRef, useState } from "react";

interface Walked<Where extends string> {
  readonly where: string;
  /** True once it shows; false when it can't be shown or something else was wanted in the meantime. */
  go(to: Where): Promise<boolean>;
}

/** The walk back waiting for each stage, after its screen was left. */
const goingBack = new WeakMap<object, ReturnType<typeof setTimeout>>();

/** Once another place has faded in over this one, stand where you stood: nobody sees it, and it is so on your return. */
export function useStepBack<Where extends string>(stage: Walked<Where>, where: Where): void {
  const to = useRef(where);
  to.current = where;
  useEffect(() => {
    clearTimeout(goingBack.get(stage));
    return () => void goingBack.set(stage, setTimeout(() => void stage.go(to.current), 1000));
  }, [stage]);
}

/**
 * Walks to where you stand whenever nothing is picked up, and says where the names may go: only once the picture shows
 * that place, and nowhere while something is open. `onStuck` hears where the picture is when the way there can't be shown.
 */
export function useStanding<Where extends string>(stage: Walked<Where>, open: string | null, where: Where, onStuck?: (at: string) => void): Where | null {
  const [placed, setPlaced] = useState<Where | null>(null);
  useEffect(() => {
    if (open !== null) { setPlaced(null); return; }
    let live = true;
    if (stage.where !== where) setPlaced(null);
    void stage.go(where).then((there) => {
      if (!live) return;
      if (there) setPlaced(where);
      else onStuck?.(stage.where);
    });
    return () => { live = false; };
  }, [stage, open, where, onStuck]);
  return open === null && placed === where ? placed : null;
}

const NOTHING = {};
/** What is looked at on the open paper, so that the wall beside it shows it too; nothing again once it is put down. */
export function useLooked<Look extends object>(open: string | null): [Look, (look: Look) => void] {
  const [look, setLook] = useState(NOTHING as Look);
  if (open === null && look !== NOTHING) setLook(NOTHING as Look);
  return [look, setLook];
}
