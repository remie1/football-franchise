/**
 * The names on the things in a room: a ring on each, and its name beside it, which goes where the thing
 * goes as the camera moves. A name takes the side that has room for it, goes away with a thing that is
 * out of sight, and never lies on top of another name or of the page's own buttons. In a place where names
 * may wait, one whose thing lies just past the left or right edge waits inside that edge, and what lies
 * further that way can be asked for.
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

/** The nearest of the things out of sight to the left and to the right, by where they are across the screen. */
export function beyond<T extends { x: number }>(all: readonly T[], wide: number): [T | undefined, T | undefined] {
  const nearer = (a: T | undefined, b: T): T => (a === undefined || Math.abs(b.x - wide / 2) < Math.abs(a.x - wide / 2) ? b : a);
  return [all.filter((t) => t.x < 0), all.filter((t) => t.x > wide)].map((side) => side.reduce(nearer, undefined as T | undefined)) as [T | undefined, T | undefined];
}

/** A long name on a narrow screen may have room on neither side of its ring: the ring then goes in with it, as far as it must. */
export function within(x: number, name: number, wide: number, flip: boolean): number {
  return flip ? Math.max(x, name + 4) : Math.min(x, wide - name - 4);
}

export class Labels {
  /** The nearest thing out of sight to the left, and to the right. */
  past: readonly (Point | undefined)[] = [];
  private all: Placed[] = [];
  private taken: DOMRect[] = [];
  private age = 1;

  private readonly waits: boolean;
  private readonly onPast: ((left: boolean, right: boolean) => void) | undefined;

  /** `keepClear` finds what the page has of its own on the screen; `onPast` hears when something goes out of sight to a side, or the last there comes back. */
  constructor(private readonly scene: Scene, private readonly keepClear: () => readonly Element[], { waits = false, onPast }: { waits?: boolean; onPast?: (left: boolean, right: boolean) => void } = {}) {
    this.waits = waits;
    this.onPast = onPast;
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
    const gone: { x: number; at: Point }[] = [];
    for (const label of this.all) {
      const [seen, y] = scene.project(label.at, label.on);
      const { x: ring, off } = across(seen, scene.w, this.waits);
      const wide = label.el.offsetWidth;
      const flip = label.left === true ? ring - wide > (label.flip ? 4 : 16) : ring > turned + (label.flip ? -12 : 12);
      const x = within(ring, wide, scene.w, flip);
      if (flip !== label.flip) { label.flip = flip; label.el.classList.toggle("flip", flip); }
      label.el.classList.toggle("off", off || y > scene.h + 20);
      if (off) gone.push({ x: seen, at: label.at });
      names.push({ label, x, y, to: y, left: flip ? x - wide : x - 8, right: flip ? x + 8 : x + wide });
    }
    const had = this.past;
    this.past = beyond(gone, scene.w).map((g) => g?.at);
    if ([0, 1].some((i) => (had[i] === undefined) !== (this.past[i] === undefined))) this.onPast?.(this.past[0] !== undefined, this.past[1] !== undefined);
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
