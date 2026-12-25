/** The camera of the living pictures, without a graphics card: what it shows from one frame to the next. */
import { describe, expect, it } from "vitest";
import { Scene, type Point, type SceneOptions, type Shot } from "../src/scenes/Scene.js";

const W = 1600;
const H = 900;
/** A flat place with nothing in it. */
class Bare extends Scene {
  protected readonly ready = true;
  protected nearOf(): number { return this.framing.rest; }
  protected advance(): void {}
  protected draw(): void {}
  protected release(): void {}
  /** Where the middle of the picture is on the screen, a frame at a time. */
  watch(seconds: number): Point[] {
    return Array.from({ length: Math.round(seconds * 60) }, () => { this.step(1 / 60); return this.project([0.5, 0.5]); });
  }
}
/** Answers whatever it is asked: every constant is its own name, and a program has no uniforms. */
const graphics = new Proxy({}, {
  get: (_, name: string) => (/^[A-Z]/.test(name) ? name : name === "getProgramParameter" ? (_p: unknown, what: string) => (what === "ACTIVE_UNIFORMS" ? 0 : 1) : () => ({})),
});
const place = (options?: SceneOptions): Bare =>
  new Bare({ getContext: () => graphics, clientWidth: W, clientHeight: H } as unknown as HTMLCanvasElement, options);
/** The longest way between two frames, in pixels. */
const leap = (path: readonly Point[]): number => Math.max(...path.slice(1).map((p, i) => Math.hypot(p[0] - path[i]![0], p[1] - path[i]![1])));
const LEFT: Shot = { at: [0.25, 0.35], zoom: 2.2 };
const RIGHT: Shot = { at: [0.7, 0.6], zoom: 1.8 };
const near = (a: Point, b: Point): void => a.forEach((v, i) => expect(v).toBeCloseTo(b[i]!, 0));

describe("the camera", () => {
  it("walks up to a thing and back in about a second", () => {
    const s = place();
    const [rest] = s.watch(1 / 60);
    s.push(LEFT);
    const there = s.watch(1);
    near(s.project(LEFT.at), [W / 2, H / 2]);
    s.push(null);
    const back = s.watch(1);
    near(back.at(-1)!, rest!);
    expect(Math.max(leap(there), leap(back))).toBeLessThan(60);
  });

  it("glides from one thing to the next without a jump, also while it is still on its way", () => {
    const s = place();
    s.push(LEFT);
    let before = s.watch(1).at(-1)!;
    s.push(null);   // one sheet of paper goes as the next one comes
    s.push(RIGHT);
    let path = s.watch(1);
    expect(leap([before, ...path])).toBeLessThan(100);
    near(s.project(RIGHT.at), [W / 2, H / 2]);

    s.push(null);
    before = s.watch(0.4).at(-1)!;
    s.push(LEFT);
    path = s.watch(0.3);
    s.push(RIGHT);
    path.push(...s.watch(1));
    expect(leap([before, ...path])).toBeLessThan(100);
    near(s.project(RIGHT.at), [W / 2, H / 2]);
  });

  it("is there at once when nothing is to move by itself", () => {
    const s = place({ still: true });
    s.push(LEFT);
    s.watch(1 / 60);
    near(s.project(LEFT.at), [W / 2, H / 2]);
    s.push(RIGHT);
    s.watch(1 / 60);
    near(s.project(RIGHT.at), [W / 2, H / 2]);
  });

  it("keeps what is picked up in the part of a narrow screen that is free, at the picture's edges too", () => {
    const s = place();
    for (const at of [[0.4, 0.05], [0.4, 0.95]] as Point[]) {
      s.push({ at, clear: [0.12, 0.4] });
      s.watch(1);
      expect(s.project(at)[1]).toBeGreaterThan(0.12 * H);
      expect(s.project(at)[1]).toBeLessThan(0.4 * H);
    }
  });
});
