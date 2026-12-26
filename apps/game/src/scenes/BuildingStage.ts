/**
 * The Building as the game uses it: one canvas and one graphics context carry the great hall, the rooms and
 * the view from above, and only the one that shows is drawn. It walks in, out and up, puts the team's color,
 * name and logo on the walls, and is told the hour and the weather. The screens (React) tell it what is
 * going on; it holds no game facts of its own.
 */
import type { TeamLabel } from "@ff/contracts";
import { AT_NIGHT, DOORS, hall, rooms, type Door, type Inside, type RoomSpec, type Wear, type Where } from "./building.js";
import { DOORS as YARD, HALL, grounds } from "./grounds.js";
import { GroundsScene, type GroundsLook } from "./GroundsScene.js";
import { HallScene, type HallLook } from "./HallScene.js";
import { InsideScene } from "./InsideScene.js";
import type { Scene, SceneOptions, Shot } from "./Scene.js";
import { SIGN_FONT, drawLogo, drawName, drawNumber, markImage } from "./signs.js";

/** Where the camera stands about a sheet of paper: how far off the middle it ends up, and the part of the height left free on a narrow screen. */
export interface Stand {
  side?: number;
  clear?: Shot["clear"];
}

export interface Outside {
  night: boolean;
  rain: boolean;
  people: boolean;
}

/** Straight at a door, or beside a sheet of paper that says why it is shut. */
const upTo = (door: Door, { side = 0, clear = null }: Stand = {}): Shot => ({ at: door.door ?? door.at, zoom: door.zoom, side, clear });
/** The names in a place, and where they lead. A room has none. */
const doorsOf = (place: Where): readonly Door[] => (place === "hall" ? DOORS : place === "above" ? YARD : []);

export class BuildingStage {
  private readonly hall: HallScene;
  private readonly inside: InsideScene;
  /** The view from above is made when it is first wanted, and its pictures are fetched once. */
  private above: GroundsScene | null = null;
  private risen: Promise<void> | null = null;
  private base = "";
  private specs: Record<Inside, RoomSpec> = rooms("");
  private shows: Where = "hall";
  private now: Outside = { night: false, rain: false, people: true };
  private stood: Stand = {};
  /** The shut door the camera has walked up to. */
  private door: string | null = null;
  private readonly walls = new Map<Inside, HTMLCanvasElement>();
  private wearing: Wear = { numbers: [] };
  private plates: readonly number[] = [];
  private dressing = 0;
  /** A still copy of what showed last, fading away over what shows now. */
  private flat: HTMLCanvasElement | null = null;
  /** Counts what has been asked for, so that a walk that has been overtaken stops. */
  private turn = 0;
  /** The room being walked into. */
  private heading: { to: Where; there: Promise<boolean> } | null = null;
  private opened = false;
  private covered = false;
  private gone = false;
  private soon: ReturnType<typeof setTimeout> | undefined;
  private readonly options: SceneOptions;
  private readonly still: boolean;
  private readonly touch: boolean;

  /** Throws when the browser has no WebGL 2. */
  constructor(private readonly canvas: HTMLCanvasElement, options: SceneOptions) {
    this.options = { ...options, shared: true };
    this.still = options.still ?? false;
    this.touch = options.touch ?? false;
    this.hall = new HallScene(canvas, this.options);
    this.inside = new InsideScene(canvas, this.options);
    this.hall.lit(AT_NIGHT);
  }

  /** The one that is drawn now. */
  get scene(): Scene {
    return this.sceneOf(this.shows);
  }
  get where(): Where {
    return this.shows;
  }
  private sceneOf(place: Where): Scene {
    if (place === "hall") return this.hall;
    return place === "above" ? this.grounds() : this.inside;
  }
  private grounds(): GroundsScene {
    if (this.above === null) {
      this.above = new GroundsScene(this.canvas, this.options);
      this.above.pause();
    }
    return this.above;
  }

  /** Fetch the hall, in the team's color. `heard` follows the loading, in bytes. */
  async open(base: string, team: TeamLabel, heard: (bytes: number) => void): Promise<void> {
    this.base = base;
    this.specs = rooms(base);
    await this.dress(team);
    if (this.gone) return;
    await this.hall.load(hall(base), this.hallLook(), heard);
    if (this.gone) return;
    this.opened = true;
    if (!this.covered) this.hall.run();
    // What fails here (a lost graphics context, no network) is asked for again on the way there, and told then.
    this.soon = setTimeout(() => void this.ahead().catch(() => {}), 1500);
  }
  /** The pictures of the rooms, and then those from above, come in quiet moments, so that the first way there is quick. A phone fetches only those of the hour. */
  private async ahead(): Promise<void> {
    const { night, rain } = this.now;
    await this.inside.ahead(Object.values(this.specs).flatMap((r) => [r.maps, ...(r.mask === undefined ? [] : [r.mask]), ...(this.touch ? [night ? r.night : r.day] : [r.day, r.night])]));
    if (this.gone) return;
    const yard = grounds(this.base);
    const { sun, quiet, rain: wet, night: dark } = yard.lights;
    await this.grounds().ahead([yard.maps, yard.mask, yard.cars, ...(this.touch ? [night ? dark : rain ? wet : this.now.people ? sun : quiet] : [sun, wet, dark])]);
  }

  /** Walk there. True once it shows; false when it can't be shown or something else was wanted in the meantime. */
  async go(to: Where, stand: Stand = {}): Promise<boolean> {
    if (this.gone || !this.opened) return false;
    // Asked for again on the way there: it is the same walk.
    if (this.heading?.to === to) {
      this.stood = stand;
      return this.heading.there;
    }
    this.heading = null;
    const turn = ++this.turn;
    const from = this.shows;
    this.stood = stand;
    this.door = null;
    if (to === "hall" || to === "above" || to === from) this.inside.forget();
    if (to === from) {
      if (to === "hall" || to === "above") this.scene.push(null);
      else this.inside.stand(stand);
      return true;
    }
    const door = doorsOf(from).find((d) => d.into === to);
    // Out of a room and into the hall, there is nothing to wait for.
    if (to === "hall" && door === undefined) {
      this.show(to, "fade");
      return true;
    }
    const there = this.walk(to, from, door, turn);
    this.heading = { to, there };
    return there;
  }

  private async walk(to: Where, from: Where, door: Door | undefined, turn: number): Promise<boolean> {
    const left = this.scene;
    const looks = from === "hall" || from === "above";
    // Straight at the door; where there is none, the camera steps back and waits.
    if (looks) left.push(door === undefined ? null : upTo(door), this.covered);
    try {
      await Promise.all([this.ready(to), door === undefined ? undefined : left.arrived(0.94)]);
    } catch (why) {
      console.warn(`The Building can't show "${to}".`, why);
      if (turn === this.turn) {
        this.heading = null;
        if (looks) left.push(null);
      }
      return false;
    }
    if (turn !== this.turn || this.gone) return false;
    this.heading = null;
    this.show(to, door === undefined ? "fade" : "in");
    return true;
  }

  /** Have a place's pictures at hand. */
  private ready(place: Where): Promise<void> {
    if (place === "hall") return Promise.resolve();
    if (place !== "above") return this.inside.prepare(place, this.specs[place]);
    this.risen ??= this.grounds().load(grounds(this.base), this.groundsLook()).catch((why: unknown) => {
      this.risen = null;
      throw why;
    });
    return this.risen;
  }

  /** Put another place on the canvas, with a copy of the one before fading off it. */
  private show(to: Where, how: "in" | "fade"): void {
    const from = this.shows;
    const last = this.scene;
    const next = this.sceneOf(to);
    const cut = this.covered || this.still;
    const flat = cut ? null : this.copy(last);
    last.pause();
    if (last !== next) next.takeUp(last);
    this.shows = to;
    if (to === "hall" || to === "above") this.arrive(next, to, how === "in" ? undefined : from);
    else {
      this.inside.take();
      this.inside.push(null, true);
      this.inside.put(this.walls.get(to) ?? null);
      this.inside.stand(this.stood, cut);
    }
    if (!this.covered) next.run();
    if (flat !== null) this.fade(flat, how);
  }

  /** Come out of a door and step back from it; up out of the hall, the camera starts close over its roof and pulls back. */
  private arrive(place: Scene, to: "hall" | "above", from: Where | undefined): void {
    const door = from === undefined ? undefined : doorsOf(to).find((d) => d.into === from);
    const over = to === "above" && from !== undefined && from !== "rehab";
    if (over) place.push({ at: HALL.at, zoom: HALL.zoom }, true);
    else if (door !== undefined) place.push(upTo(door), true);
    place.push(null, !over && door === undefined);
  }

  private copy(of: Scene): HTMLCanvasElement {
    this.flat?.remove();
    const flat = (this.flat = document.createElement("canvas"));
    of.snapshot(flat, 0.5);
    const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = this.canvas;
    Object.assign(flat.style, { position: "absolute", left: `${offsetLeft}px`, top: `${offsetTop}px`, width: `${offsetWidth}px`, height: `${offsetHeight}px`, pointerEvents: "none" });
    this.canvas.after(flat);
    return flat;
  }
  /** Going in, the copy grows as it fades, as if we went on through it. */
  private fade(flat: HTMLCanvasElement, how: "in" | "fade"): void {
    if (how === "in") flat.animate([{ transform: "none" }, { transform: "scale(1.1)" }], { duration: 800, easing: "cubic-bezier(.2,.6,.4,1)", fill: "forwards" });
    const gone = flat.animate([{ opacity: 1 }, { opacity: 0 }], { duration: how === "in" ? 600 : 500, easing: "ease", fill: "forwards" });
    const remove = (): void => {
      flat.remove();
      if (this.flat === flat) this.flat = null;
    };
    void gone.finished.then(remove, remove);
  }

  /** The sheet of paper has another size now. */
  stand(stand: Stand): void {
    this.stood = stand;
    if (this.shows === "hall" || this.shows === "above") {
      const door = doorsOf(this.shows).find((d) => d.id === this.door);
      if (door !== undefined) this.scene.push(upTo(door, stand));
    } else this.inside.stand(stand);
  }

  /** Walk up to a shut door of the hall or of the grounds, or (with null) step back. */
  goTo(id: string | null, stand: Stand = {}): void {
    if (this.shows !== "hall" && this.shows !== "above") return;
    this.turn++;
    this.heading = null;
    this.inside.forget();
    const door = doorsOf(this.shows).find((d) => d.id === id);
    this.door = door?.id ?? null;
    this.stood = stand;
    this.scene.push(door === undefined ? null : upTo(door, stand));
  }

  /** From above, what is pointed at lights up a little. */
  point(id: string | null): void {
    this.above?.point(this.shows === "above" ? id : null);
  }

  /** The team's color, name and logo. */
  wear(team: TeamLabel): void {
    void this.dress(team);
  }
  private async dress(team: TeamLabel): Promise<void> {
    const mine = ++this.dressing;
    const [logo] = await Promise.all([markImage(team), this.font()]);
    if (mine !== this.dressing || this.gone) return;
    this.wearing = {
      color: team.colors?.primary, name: drawName(team.name), logo: logo === undefined ? undefined : drawLogo(logo), numbers: this.plates.map(drawNumber),
    };
    void this.hall.wear(this.wearing, this.covered || this.shows !== "hall");
    void this.inside.wear(this.wearing, this.covered || this.shows === "hall" || this.shows === "above");
  }
  private font(): Promise<unknown> {
    return Promise.race([document.fonts.load(SIGN_FONT).catch(() => []), new Promise((ok) => setTimeout(ok, 3000))]);
  }

  /** The numbers over the lockers behind the near one. */
  numbers(plates: readonly number[]): void {
    this.plates = [...plates];
    this.wearing = { ...this.wearing, numbers: this.plates.map(drawNumber) };
    void this.inside.wear(this.wearing, this.covered || this.shows === "hall" || this.shows === "above");
  }

  /** What is on a room's wall; it is kept until the room is there. */
  put(room: Inside, canvas: HTMLCanvasElement): void {
    this.walls.set(room, canvas);
    if (this.inside.room === room) this.inside.put(canvas);
  }

  private hallLook(): HallLook {
    const { night, rain, people } = this.now;
    return { light: night ? "night" : rain ? "gray" : "sun", people, rain };
  }
  private groundsLook(): GroundsLook {
    const { night, rain, people } = this.now;
    return { practice: people, night, rain };
  }
  /** The hour, the weather, and whether anybody is about. What shows eases to it; what doesn't is there at once. */
  outside(now: Outside): void {
    this.now = { ...now };
    const cut = this.covered || !this.opened;
    this.hall.set(this.hallLook(), cut || this.shows !== "hall");
    this.inside.set(now, cut || this.shows === "hall" || this.shows === "above");
    void this.above?.set(this.groundsLook(), cut || this.shows !== "above").catch((why: unknown) => console.warn("The grounds keep their old light.", why));
  }

  /** Something covers the Building, or has gone again. */
  cover(on: boolean): void {
    this.covered = on;
    if (on) {
      this.flat?.remove();
      this.scene.pause();
    } else if (this.opened) this.scene.run();
  }

  free(): void {
    this.gone = true;
    this.turn++;
    clearTimeout(this.soon);
    this.flat?.remove();
    this.flat = null;
    this.hall.free();
    this.inside.free();
    this.above?.free();
    // The canvas is thrown away with the stage, and a browser allows only so many contexts at once.
    this.canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
