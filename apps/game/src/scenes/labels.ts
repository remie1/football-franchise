/**
 * The names on the things in a room: a ring on each, and its name beside it, which goes where the thing
 * goes as the camera moves. A name takes the side that has room for it, goes away with a thing that is
 * out of sight, and never lies on top of another name or of the page's own buttons. In a place where names
 * may wait, one whose thing lies just past the left or right edge waits inside that edge.
 */
import type { Point, Scene } from "./Scene.js";

export interface Label {
  el: HTMLElement;
  at: Point;
  on?: string;
  /** Its name goes to the left of the ring, where there is room for it. */
  left?: boolean;
}
interface Placed extends Label {
  flip: boolean;
  aside: number | undefined;
}
interface Name { label: Placed; x: number; y: number; to: number; left: number; right: number }

const LINE = 28;
/** How far inside the edge a name waits, in pixels, and how far past it its thing may be, as a part of the screen's width. */
const INSIDE = 22;
const PAST = 0.14;

/** Where a ring goes across the screen, and whether its thing is out of sight that way. `waits`: names may wait at the edge. */
export function across(x: number, wide: number, waits: boolean): { x: number; off: boolean } {
  if (!waits) return { x, off: x < 4 || x > wide - 4 };
  return { x: Math.min(wide - INSIDE, Math.max(INSIDE, x)), off: x < -PAST * wide || x > wide + PAST * wide };
}

export class Labels {
  private all: Placed[] = [];
  private taken: DOMRect[] = [];
  private age = 1;

  private readonly waits: boolean;

  /** `keepClear` finds what the page has of its own on the screen. */
  constructor(private readonly scene: Scene, private readonly keepClear: () => readonly Element[], { waits = false }: { waits?: boolean } = {}) {
    this.waits = waits;
    scene.frames.add(this.follow);
  }

  set(labels: readonly Label[]): void {
    this.all = labels.map((l) => ({ ...l, flip: false, aside: undefined }));
    this.age = 1;
  }

  free(): void {
    this.scene.frames.delete(this.follow);
  }

  private readonly follow = (dt: number): void => {
    const { scene } = this;
    if ((this.age += dt) > 0.4) {
      this.age = 0;
      this.taken = this.keepClear().map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
    }
    const turned = scene.w * (scene.w <= 640 ? 0.56 : 0.72);
    const names: Name[] = [];
    for (const label of this.all) {
      const [seen, y] = scene.project(label.at, label.on);
      const { x, off } = across(seen, scene.w, this.waits);
      const wide = label.el.offsetWidth;
      const flip = label.left === true ? x - wide > (label.flip ? 4 : 16) : x > turned + (label.flip ? -12 : 12);
      if (flip !== label.flip) { label.flip = flip; label.el.classList.toggle("flip", flip); }
      label.el.classList.toggle("off", off || y > scene.h + 20);
      names.push({ label, x, y, to: y, left: flip ? x - wide : x - 8, right: flip ? x + 8 : x + wide });
    }
    this.spread(names.filter((n) => !n.label.el.classList.contains("off")).sort((a, b) => a.y - b.y));
    for (const { label, x, y, to } of names) {
      label.aside = label.aside === undefined ? to - y : label.aside + (to - y - label.aside) * Math.min(1, dt * 8);
      label.el.style.transform = `translate(${x.toFixed(1)}px,${(y + label.aside).toFixed(1)}px) translate(${label.flip ? "-100%" : "0"},-50%)`;
    }
  };

  /** Down past the names above them, and then up again where a button below leaves no room. */
  private spread(seen: Name[]): void {
    const meet = (a: Name, b: Name): boolean => a.right > b.left && a.left < b.right && Math.abs(a.to - b.to) < LINE;
    const clear = (n: Name): void => {
      for (const r of this.taken) {
        if (n.right > r.left - 6 && n.left < r.right + 6 && n.to + 15 > r.top && n.to - 15 < r.bottom) n.to = r.top > this.scene.h / 2 ? r.top - 16 : r.bottom + 16;
      }
    };
    seen.forEach((n, i) => {
      clear(n);
      for (const p of seen.slice(0, i)) if (meet(n, p)) n.to = p.to + LINE;
    });
    for (let i = seen.length - 1; i >= 0; i--) {
      const n = seen[i]!;
      clear(n);
      for (const p of seen.slice(i + 1)) if (meet(n, p)) n.to = p.to - LINE;
    }
  }
}
