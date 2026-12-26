/**
 * What every place you walk into from a picture has in common (the Building, the street): one canvas and one
 * graphics context for the picture and its rooms, of which only the one that shows is drawn. It walks up to a
 * door, makes the next picture ready on the way, lays a still copy of the one before over it while it fades,
 * keeps what is on each room's wall until the room is there, and stands aside when something covers it.
 */
import type { Dress } from "./paint.js";
import { InsideScene, type RoomSpec } from "./InsideScene.js";
import type { Point, Scene, SceneOptions, Shot } from "./Scene.js";

/** Where the camera stands about a sheet of paper: how far off the middle it ends up, and the part of the height left free on a narrow screen. */
export interface Stand {
  side?: number;
  clear?: Shot["clear"];
}

/** A name in a picture that can be walked up to, and the room behind it if it opens. */
export interface PlaceDoor {
  id: string;
  /** Where its ring is. */
  at: Point;
  /** Where to walk to, if that is not there. */
  door?: Point;
  zoom: number;
  /** Where it leads; absent: it is shut. */
  into?: string;
}

/** Straight at a door, or beside a sheet of paper that says why it is shut. */
const upTo = (door: PlaceDoor, { side = 0, clear = null }: Stand = {}): Shot => ({ at: door.door ?? door.at, zoom: door.zoom, side, clear });

export abstract class PlaceStage<Place extends string, Room extends Place> {
  protected readonly inside: InsideScene<Room>;
  protected readonly options: SceneOptions;
  protected readonly still: boolean;
  protected readonly touch: boolean;
  protected shows: Place;
  private stood: Stand = {};
  /** The shut door the camera has walked up to. */
  private door: string | null = null;
  private readonly walls = new Map<Room, HTMLCanvasElement>();
  /** A still copy of what showed last, fading away over what shows now. */
  private flat: HTMLCanvasElement | null = null;
  /** Counts what has been asked for, so that a walk that has been overtaken stops. */
  private turn = 0;
  /** The place being walked into. */
  private heading: { to: Place; there: Promise<boolean> } | null = null;
  protected opened = false;
  protected covered = false;
  protected gone = false;
  protected soon: ReturnType<typeof setTimeout> | undefined;

  /** `home` is the picture it opens on, `called` what a warning calls the place. Throws when the browser has no WebGL 2. */
  constructor(private readonly canvas: HTMLCanvasElement, options: SceneOptions, private readonly home: Place, private readonly called: string) {
    this.options = { ...options, shared: true };
    this.still = options.still ?? false;
    this.touch = options.touch ?? false;
    this.shows = home;
    this.inside = new InsideScene<Room>(canvas, this.options, (id) => this.dressRoom(id));
  }

  // ---- what a place says of itself ----

  /** The picture that shows a place. One scene serves all the rooms. */
  protected abstract sceneOf(place: Place): Scene;
  protected abstract isRoom(place: Place): place is Room;
  /** The names in a place. A room has none. */
  protected abstract doorsOf(place: Place): readonly PlaceDoor[];
  /** Have a place's pictures at hand. */
  protected abstract ready(place: Place): Promise<void>;
  /** What is painted on a room's picture. */
  protected abstract dressRoom(id: Room): Dress | undefined;
  /** Let go of the place's own pictures. */
  protected abstract freeOwn(): void;

  // ---- what it is told ----

  /** The one that is drawn now. */
  get scene(): Scene {
    return this.sceneOf(this.shows);
  }
  get where(): Place {
    return this.shows;
  }

  /** Walk there. True once it shows; false when it can't be shown or something else was wanted in the meantime. */
  async go(to: Place, stand: Stand = {}): Promise<boolean> {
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
    if (!this.isRoom(to) || to === from) this.inside.forget();
    if (to === from) {
      if (this.isRoom(to)) this.inside.stand(stand);
      else this.scene.push(null);
      return true;
    }
    const door = this.doorsOf(from).find((d) => d.into === to);
    // Out of a room and home, there is nothing to wait for.
    if (to === this.home && door === undefined) {
      this.show(to, "fade");
      return true;
    }
    const there = this.walk(to, from, door, turn);
    this.heading = { to, there };
    return there;
  }

  private async walk(to: Place, from: Place, door: PlaceDoor | undefined, turn: number): Promise<boolean> {
    const left = this.scene;
    const looks = !this.isRoom(from);
    // Straight at the door; where there is none, the camera steps back and waits.
    if (looks) left.push(door === undefined ? null : upTo(door), this.covered);
    try {
      await Promise.all([this.ready(to), door === undefined ? undefined : left.arrived(0.94)]);
    } catch (why) {
      console.warn(`${this.called} can't show "${to}".`, why);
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

  /** Put another place on the canvas, with a copy of the one before fading off it. */
  private show(to: Place, how: "in" | "fade"): void {
    const from = this.shows;
    const last = this.scene;
    const next = this.sceneOf(to);
    const cut = this.covered || this.still;
    const flat = cut ? null : this.copy(last);
    last.pause();
    if (last !== next) next.takeUp(last);
    this.shows = to;
    if (this.isRoom(to)) {
      this.inside.take();
      this.inside.push(null, true);
      this.inside.put(this.walls.get(to) ?? null);
      this.inside.stand(this.stood, cut);
    } else this.arrive(next, to, how === "in" ? undefined : from);
    if (!this.covered) next.run();
    if (flat !== null) this.fade(flat, how);
  }

  /** Come out of the door that leads where we were, and step back from it. */
  protected arrive(place: Scene, to: Place, from: Place | undefined): void {
    const door = from === undefined ? undefined : this.doorsOf(to).find((d) => d.into === from);
    if (door !== undefined) place.push(upTo(door), true);
    place.push(null, door === undefined);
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
    if (this.isRoom(this.shows)) this.inside.stand(stand);
    else {
      const door = this.doorsOf(this.shows).find((d) => d.id === this.door);
      if (door !== undefined) this.scene.push(upTo(door, stand));
    }
  }

  /** Walk up to a door that does not open here, or (with null) step back. */
  goTo(id: string | null, stand: Stand = {}): void {
    if (this.isRoom(this.shows)) return;
    this.turn++;
    this.heading = null;
    this.inside.forget();
    const door = this.doorsOf(this.shows).find((d) => d.id === id);
    this.door = door?.id ?? null;
    this.stood = stand;
    this.scene.push(door === undefined ? null : upTo(door, stand));
  }

  /** What is on a room's wall; it is kept until the room is there. */
  put(room: Room, canvas: HTMLCanvasElement): void {
    this.walls.set(room, canvas);
    if (this.inside.room === room) this.inside.put(canvas);
  }

  /** Something covers the place, or has gone again. */
  cover(on: boolean): void {
    this.covered = on;
    if (on) {
      this.flat?.remove();
      this.scene.pause();
    } else if (this.opened) this.scene.run();
  }

  /** The pictures of its rooms, one at a time in quiet moments, so that the first way there is quick. A phone fetches only those of the hour. */
  protected aheadRooms(specs: readonly RoomSpec<string>[], night: boolean): Promise<void> {
    return this.inside.ahead(specs.flatMap((r) => {
      const hour = night ? r.night ?? r.day : r.day;
      return [r.maps, ...(r.mask === undefined ? [] : [r.mask]), ...(this.touch ? [hour] : [r.day, ...(r.night === undefined ? [] : [r.night])])];
    }));
  }

  free(): void {
    this.gone = true;
    this.turn++;
    clearTimeout(this.soon);
    this.flat?.remove();
    this.flat = null;
    this.freeOwn();
    this.inside.free();
    // The canvas is thrown away with the stage, and a browser allows only so many contexts at once.
    this.canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
