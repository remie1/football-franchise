/** Names over the men who matter now, and the bright trail behind a ball in the air: laid over the picture and moved with it every frame. */
import type { GameMan, PlayerId, TeamId } from "@ff/contracts";
import { clamp } from "./math.js";
import type { NameNow } from "./reel.js";

const NOTES: Record<NonNullable<NameNow["note"]>, string> = {
  MISSED: "missed him", TACKLE: "the tackle", SACK: "the sack", BROKEN_UP: "broke it up", PICKED_OFF: "picked it off", DROPPED: "dropped it",
};
/** The trail's pieces, and how far apart in time they are. */
const PIECES = 14;
export const PIECE = 0.036;
/** The least a stem is long, in CSS pixels. */
const STEM = 9;

interface Tag {
  el: HTMLElement;
  note: HTMLElement;
  /** How far it has moved up to keep off another name, and when that was. */
  lift: number | undefined;
  was: number;
}

export class Tags {
  private readonly tags = new Map<PlayerId, Tag>();
  private readonly pieces: SVGPathElement[];

  constructor(private readonly box: HTMLElement, trail: SVGSVGElement, private readonly men: ReadonlyMap<PlayerId, GameMan>, private readonly called: (id: PlayerId) => string, private readonly home: TeamId) {
    this.pieces = Array.from({ length: PIECES }, (_, i) => {
      const piece = document.createElementNS("http://www.w3.org/2000/svg", "path");
      piece.setAttribute("stroke-opacity", (0.62 * (1 - i / PIECES) ** 1.4).toFixed(3));
      piece.setAttribute("stroke-width", (3.4 - i * 0.16).toFixed(2));
      trail.append(piece);
      return piece;
    });
  }

  private make(who: PlayerId): Tag {
    const man = this.men.get(who)!;
    const el = document.createElement("div");
    el.className = `name-tag ${man.team === this.home ? "home" : "away"}`;
    const part = (kind: string, text: string): HTMLElement => {
      const e = document.createElement(kind);
      e.textContent = text;
      el.append(e);
      return e;
    };
    part("i", String(man.number));
    part("span", this.called(who));
    const tag: Tag = { el, note: part("em", ""), lift: undefined, was: -Infinity };
    this.box.append(el);
    this.tags.set(who, tag);
    return tag;
  }

  /** `places` are in CSS pixels of the box, which is `w` by `h`; `t` is the play's own clock. */
  draw(names: readonly NameNow[], places: readonly (readonly [number, number])[], w: number, h: number, t: number): void {
    const placed: { x: number; y: number; w: number }[] = [];
    const seen = new Set<PlayerId>();
    names.forEach(({ who, shows, note }, i) => {
      const [x, y] = places[i]!;
      seen.add(who);
      const tag = this.tags.get(who) ?? this.make(who);
      const { el } = tag;
      const said = note === undefined ? "" : NOTES[note];
      if (tag.note.textContent !== said) tag.note.textContent = said;
      tag.note.hidden = said === "";
      el.hidden = x < -80 || x > w + 80 || y < 0 || y > h + 40;
      if (el.hidden) return;
      el.style.opacity = shows.toFixed(3);
      // two names never lie over each other: the later one goes up
      const [wide, high] = [el.offsetWidth, el.offsetHeight];
      const up = placed.reduce((far, o) => (Math.abs(o.x - x) < (o.w + wide) / 2 + 4 && Math.abs(o.y - (y - far)) < high + 3 ? Math.max(far, y - o.y + high + 3) : far), 0);
      const dt = Math.abs(t - tag.was);
      const lift = tag.lift === undefined || dt > 0.5 ? up : tag.lift + (up - tag.lift) * Math.min(1, dt * 9);
      tag.lift = lift;
      tag.was = t;
      placed.push({ x, y: y - up, w: wide });
      // a name at the edge of the picture stays in it whole; its stem still points at the man
      const aside = clamp(x, wide / 2 + 4, w - wide / 2 - 4) - x;
      el.style.setProperty("--stem", `${(STEM + lift).toFixed(1)}px`);
      el.style.setProperty("--aside", `${(-aside).toFixed(1)}px`);
      el.style.transform = `translate(${(x + aside).toFixed(1)}px, ${(y - STEM - lift).toFixed(1)}px) translate(-50%, -100%)`;
      el.style.zIndex = String(Math.max(0, Math.round(y - lift)));   // the stem of a name that went up runs behind the names under it
    });
    for (const [who, { el }] of this.tags) {
      if (seen.has(who)) continue;
      el.remove();
      this.tags.delete(who);
    }
  }
  /** Where the ball was, the latest first, one place more than there are pieces; nothing when it is in nobody's air. */
  trail(places: readonly (readonly [number, number])[]): void {
    this.pieces.forEach((piece, i) => {
      const [a, b] = [places[i], places[i + 1]];
      const d = a === undefined || b === undefined ? "" : `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
      if (piece.getAttribute("d") !== d) piece.setAttribute("d", d);
    });
  }
  get length(): number {
    return PIECES + 1;
  }

  free(): void {
    for (const { el } of this.tags.values()) el.remove();
    for (const piece of this.pieces) piece.remove();
    this.tags.clear();
  }
}
