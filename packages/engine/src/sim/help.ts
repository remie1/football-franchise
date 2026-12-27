/**
 * ADR-089 §4.10, step 9: THE SPARE BLOCKER'S HELP (`pocket.protection.help`; `pocket-1` only, absent from
 * `DEFAULT_TUNABLES` and every named build). Pure and dieless.
 *
 * THE PROTECTION AS RUN is every offensive lineman on the snap picture, plus every other man in the card's
 * pairings or the pickup pool.
 *
 * Who is a SPARE: a man of the pool (the card's `available` men, the men the line kept in, the protectors
 * whose man did not rush) who came out of the pickups with no rusher, and then a lineman on the field whom
 * neither the pairings nor the pool name (he takes part in no pickup; a card pairing can leave a tackle
 * out of both). A man who took a rusher, won or lost the pickup, is not spare, and neither is a man a
 * twist left behind.
 * Who is HELPED: only a rusher blocked at the snap by a named blocker, never an unblocked or late-blocked man.
 *
 * THE RULE. One helper a rusher and one rusher a helper. First every spare is offered his own kind (a
 * lineman an INTERIOR rusher, any other man an EDGE rusher), then a man off the line who is left may take an
 * INTERIOR rusher who is left. A lineman never crosses to an EDGE rusher: between him and that man stands a
 * tackle (the reason playbook's pairing never answers a wide rusher from across the ball). Within a pass the
 * nearest pair by the snap picture's x goes first; ties by the spare's place in the pool, then the rusher's in
 * the card's rush. Only distances across the field are read, so a mirrored picture gives the same help.
 *
 * What help does is one thing, in `resolve/passRush.ts`: a helped rusher's positive tick margin is divided by
 * `divisor`. The helper's own ratings are not read.
 */
import type { PlayerId, Position, RushAlignment } from "@ff/contracts";
import type { ProtectionHelpTunables } from "../tunables.js";

const LINE_POSITIONS: ReadonlySet<Position> = new Set<Position>(["LT", "LG", "C", "RG", "RT"]);

/** Whether a man of this position is an offensive lineman: the help rule's line man. */
export function isLineman(position: Position): boolean {
  return LINE_POSITIONS.has(position);
}

export interface Spare {
  readonly id: PlayerId;
  readonly position: Position;
  /** His snap spot's x. */
  readonly x: number;
}

export interface HelpedCandidate {
  readonly id: PlayerId;
  readonly alignment: RushAlignment;
  readonly x: number;
}

export interface Help {
  readonly helper: PlayerId;
  readonly rusher: PlayerId;
}

/**
 * A helped rusher's `pass_rush_rep` gain as §4.0's approach card reads it: divided as his ticks' gains are. A
 * rep he did not gain on is read as it is.
 */
export function helpedRepMargin(repMargin: number, divisor: number): number {
  return repMargin > 0 ? Math.round(repMargin / divisor) : repMargin;
}

/** Whether the scope reaches this play: `blockers` is the number of men in the protection as run. */
export function helpApplies(help: ProtectionHelpTunables, blockers: number): boolean {
  return help.scope === "EVERY_SPARE" || blockers >= help.maxProtectMinBlockers;
}

/** The helpers, in the card's rush order of the men they help. `spares` in pool order, then the unlisted linemen in the
 * snap picture's order; `rushers` in rush order. */
export function assignHelp(spares: readonly Spare[], rushers: readonly HelpedCandidate[]): readonly Help[] {
  const busy = new Set<number>();
  const helped = new Map<number, number>();
  const offer = (allowed: (s: Spare, r: HelpedCandidate) => boolean): void => {
    const pairs = spares
      .flatMap((s, si) => rushers.flatMap((r, ri) => (allowed(s, r) ? [{ si, ri, away: Math.abs(s.x - r.x) }] : [])))
      .sort((a, b) => a.away - b.away || a.si - b.si || a.ri - b.ri);
    for (const { si, ri } of pairs) {
      if (busy.has(si) || helped.has(ri)) continue;
      busy.add(si);
      helped.set(ri, si);
    }
  };
  const onLine = (s: Spare): boolean => isLineman(s.position);
  offer((s, r) => r.alignment === (onLine(s) ? "INTERIOR" : "EDGE"));
  offer((s, r) => !onLine(s) && r.alignment === "INTERIOR");
  return rushers.flatMap((r, ri) => {
    const si = helped.get(ri);
    return si === undefined ? [] : [{ helper: (spares[si] as Spare).id, rusher: r.id }];
  });
}
