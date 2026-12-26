/** Something to be done a moment after the last time it was asked for, once. */
import { useEffect, useMemo, useRef } from "react";

export interface Soon {
  do: (what: () => Promise<void>) => void;
  /** Without waiting any longer. Settled when it is done, also when it had begun already. */
  now: () => Promise<void>;
  drop: () => void;
}

export function soon(after: number): Soon {
  let waiting: { what: () => Promise<void>; timer: ReturnType<typeof setTimeout> } | undefined;
  let last = Promise.resolve();
  const drop = (): void => {
    clearTimeout(waiting?.timer);
    waiting = undefined;
  };
  const now = (): Promise<void> => {
    const what = waiting?.what;
    drop();
    if (what !== undefined) last = what();
    return last;
  };
  return {
    do: (what) => {
      drop();
      waiting = { what, timer: setTimeout(() => void now(), after) };
    },
    now,
    drop,
  };
}

export function useSoon(after: number): Soon {
  const one = useRef<Soon>();
  const it = useMemo(() => (one.current ??= soon(after)), [after]);
  useEffect(() => it.drop, [it]);
  return it;
}
