/** Something to be done a moment after the last time it was asked for, once. */
import { useEffect, useMemo, useRef } from "react";

export interface Soon {
  do: (what: () => void) => void;
  drop: () => void;
}

export function soon(after: number): Soon {
  let waiting: ReturnType<typeof setTimeout> | undefined;
  const drop = (): void => clearTimeout(waiting);
  return {
    do: (what) => {
      drop();
      waiting = setTimeout(what, after);
    },
    drop,
  };
}

export function useSoon(after: number): Soon {
  const one = useRef<Soon>();
  const it = useMemo(() => (one.current ??= soon(after)), [after]);
  useEffect(() => it.drop, [it]);
  return it;
}
