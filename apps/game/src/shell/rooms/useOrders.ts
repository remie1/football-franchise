/** The orders you are making: shown at once, sent, and given up for the host's when its answer is in. */
import { useRef, useState } from "react";
import type { DepthChartView, HostChoice, PlayerId, Position } from "@ff/contracts";
import { withOrders } from "./lineup.js";

interface Pending {
  order: readonly PlayerId[];
  /** The host's chart when it was made. */
  base: DepthChartView | undefined;
  /** Which tap made it: only the last one's answer counts. */
  tap: number;
  taken: boolean;
}

export type OnOrder = (position: Position, order: readonly PlayerId[]) => void;

export function useOrders(depth: DepthChartView | undefined, onSet: ((choice: HostChoice) => Promise<boolean>) | undefined): [DepthChartView | undefined, OnOrder] {
  const [pending, setPending] = useState<ReadonlyMap<Position, Pending>>(new Map());
  const taps = useRef(0);
  const onOrder: OnOrder = (position, order) => {
    if (onSet === undefined) return;
    const tap = ++taps.current;
    setPending((was) => new Map(was).set(position, { order, base: depth, tap, taken: false }));
    const answered = (ok: boolean): void => setPending((was) => {
      const mine = was.get(position);
      if (mine?.tap !== tap) return was;
      const next = new Map(was);
      if (ok) next.set(position, { ...mine, taken: true });
      else next.delete(position);
      return next;
    });
    void onSet({ kind: "DEPTH_CHART", position, order: [...order] }).then(answered, () => answered(false));
  };
  if (depth === undefined) return [undefined, onOrder];
  // What the host has taken stands until its new chart is here.
  const still = [...pending].filter(([, p]) => !(p.taken && p.base !== depth));
  return [withOrders(depth, new Map(still.map(([position, p]) => [position, p.order]))), onOrder];
}
