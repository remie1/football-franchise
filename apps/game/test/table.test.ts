/** How the table and what goes with it change, without a graphics card. */
import type { TeamId, TeamLabel } from "@ff/contracts";
import { describe, expect, it, vi } from "vitest";
import { Discs } from "../src/scenes/discs.js";
import { LeagueStage } from "../src/scenes/LeagueStage.js";
import type { Scene } from "../src/scenes/Scene.js";
import type { TableLook } from "../src/scenes/TableScene.js";
import { TableScene } from "../src/scenes/TableScene.js";

interface Inside {
  strands: Map<string, { now: number[]; goal: number[] }>;
  moods: Map<string, { now: number }>;
  ease(dt: number): void;
}
function scene(still = false) {
  const s = Object.assign(Object.create(TableScene.prototype) as object, { still, laid: false, stale: false, strands: new Map(), moods: new Map() });
  return s as unknown as Pick<TableScene, "lay"> & Inside;
}
const look = (bright: number, mood: number, key = "A@B"): TableLook => ({
  threads: [{ key, from: "A", to: "B", half: 5.5, bright, run: 1, a: [1, 0, 0], b: [0, 1, 0] }],
  moods: new Map([["A", mood], ["B", -mood]]),
});
const run = (s: Inside, seconds: number): void => { for (let t = 0; t < seconds; t += 0.02) s.ease(0.02); };
const bright = (s: Inside, key = "A@B"): number => s.strands.get(key)!.now[1]!;
const shows = (s: Inside, key = "A@B"): number => s.strands.get(key)!.now.at(-1)!;

describe("what is laid on the table", () => {
  it("cuts to the first look, and eases to the next", () => {
    const s = scene();
    s.lay(look(0.55, 0));
    expect([bright(s), shows(s)]).toEqual([0.55, 1]);
    s.lay(look(0.3, 1));
    expect(bright(s)).toBe(0.55);
    run(s, 0.08);
    expect(bright(s)).toBeLessThan(0.55);
    expect(bright(s)).toBeGreaterThan(0.3);
    run(s, 1);
    expect([bright(s), s.moods.get("A")!.now, s.moods.get("B")!.now]).toEqual([0.3, 1, -1]);
  });

  it("cuts every change when nothing is to move by itself", () => {
    const s = scene(true);
    s.lay(look(0.55, 0));
    s.lay(look(0.3, 1), new Map([["A@B", 2]]));
    expect([bright(s), s.moods.get("A")!.now]).toEqual([0.3, 1]);
  });

  it("lets a thread and its discs wait for their moment, even when the look changes meanwhile", () => {
    const s = scene();
    s.lay(look(0.55, 0));
    s.lay(look(0.3, 1), new Map([["A@B", 1]]));
    run(s, 0.5);
    expect([bright(s), s.moods.get("A")!.now]).toEqual([0.55, 0]);
    s.lay(look(0.2, 1));   // something is pointed at
    run(s, 0.3);
    expect(bright(s)).toBe(0.55);
    run(s, 1.5);
    expect([bright(s), s.moods.get("A")!.now]).toEqual([0.2, 1]);
  });

  it("fades a new thread in and a gone one out", () => {
    const s = scene();
    s.lay(look(0.55, 0));
    s.lay(look(0.55, 0, "A@C"), new Map());
    expect([shows(s, "A@B"), shows(s, "A@C")]).toEqual([1, 0]);
    run(s, 1);
    expect(s.strands.has("A@B")).toBe(false);
    expect(shows(s, "A@C")).toBe(1);
  });
});

describe("the League on the table", () => {
  const teams = [1, 2].map((n): TeamLabel => ({ team: `T0${n}` as TeamId, name: ["Baltimore Phantoms", "Denver Rush"][n - 1]!, city: "" }));
  const [you, other] = [teams[0]!.team, teams[1]!.team];
  function stage() {
    const fake = { lay: vi.fn(), point: vi.fn(), push: vi.fn() };
    const s = Object.assign(Object.create(LeagueStage.prototype) as object, { scene: fake, teams, you, week: null, pointed: null }) as unknown as LeagueStage;
    return { s, fake };
  }
  const week = { games: [{ away: other, home: you }], out: [] };

  it("cuts to the first week, and gives the games just played their moments", () => {
    const { s, fake } = stage();
    s.write(week);
    expect(fake.lay.mock.calls[0]![1]).toBeUndefined();
    s.write({ games: [{ away: other, home: you, winner: you }], out: [] });
    expect([...(fake.lay.mock.calls[1]![1] as Map<string, number>).keys()]).toEqual([`${other}@${you}`]);
    s.point(other);
    expect(fake.point).toHaveBeenCalledWith(other);
    expect(fake.lay.mock.calls[2]![1]).toBeUndefined();
  });

  it("walks up to a disc or the League Office, and back", () => {
    const { s, fake } = stage();
    s.goTo(you);
    expect(fake.push.mock.lastCall![0]).toMatchObject({ at: [1412 / 1600, 460 / 900], zoom: 2.2 });
    s.goTo("office", { side: 0.2 });
    expect(fake.push.mock.lastCall![0]).toMatchObject({ at: [104 / 1600, 740 / 900], zoom: 1.8, side: 0.2 });
    s.goTo(null);
    expect(fake.push.mock.lastCall![0]).toBeNull();
  });
});

describe("the buttons over the discs", () => {
  function button(width: number) {
    const classes = new Set<string>();
    const name = { offsetWidth: width, style: { marginLeft: "" } };
    const el = {
      classList: { toggle: (c: string, on: boolean) => { if (on) classes.add(c); else classes.delete(c); } },
      style: { transform: "" }, lastElementChild: name,
    };
    return { el: el as unknown as HTMLElement, classes, name, style: el.style };
  }

  it("follow their discs, keep their names on the screen, and say which are low or out of sight", () => {
    const frames = new Set<(dt: number) => void>();
    const where: Record<string, [number, number]> = { "0,0": [30, 100], "1,0": [500, 500], "0,1": [-40, 100] };
    const fake = { frames, w: 800, h: 600, wide: 1600, project: (p: [number, number]) => where[p.join()]! } as unknown as Scene;
    const box = { style: { setProperty: vi.fn() } };
    const discs = new Discs(fake, box as unknown as HTMLElement);
    const [edge, low, gone] = [button(200), button(100), button(100)];
    discs.set([{ el: edge.el, at: [0, 0] }, { el: low.el, at: [1, 0] }, { el: gone.el, at: [0, 1] }]);
    for (const f of frames) f(0.016);
    expect(box.style.setProperty).toHaveBeenCalledWith("--disc", "60px");
    expect(edge.style.transform).toBe("translate(30.0px,100.0px) translate(0,-50%)");
    expect(edge.name.style.marginLeft).toBe("82px");
    expect([...edge.classes]).toEqual([]);
    expect([...low.classes]).toEqual(["above"]);
    expect([...gone.classes]).toEqual(["off"]);
    discs.free();
    expect(frames.size).toBe(0);
  });
});
