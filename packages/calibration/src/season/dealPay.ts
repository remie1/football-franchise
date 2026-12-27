import type { PlayerContract } from "@ff/contracts";

/** A deal's APY (CHOSEN, as the cap check's own top deals read it): its cap hits over its real (not void) years, a year. */
export function apyOfDeal(c: Pick<PlayerContract, "years">): number {
  const real = c.years.filter((y) => !y.voidYear);
  return real.reduce((s, y) => s + y.capHit, 0) / Math.max(1, real.length);
}
