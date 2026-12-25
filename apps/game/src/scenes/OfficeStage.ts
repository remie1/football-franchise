/**
 * The office as the game uses it: opens the room, stands it out of focus behind the menus or sharp around
 * the desk, writes the league's news on its things, and moves the camera. The screens (React) tell it what
 * is going on; it holds no game facts of its own.
 */
import type { HubView, ScheduleView, StandingsView, TeamLabel } from "@ff/contracts";
import { LivingScene, type SceneOptions, type Shot } from "./LivingScene.js";
import { airNotes, boardNotes, seasonCells, type AirNotes } from "./notes.js";
import { lookOf, office, onTv, type Outside, type Spot } from "./office.js";
import { stopFilm } from "./plates.js";
import { markUrl } from "./marks.js";
import { dress } from "./paint.js";
import { AIR_SIZE, BOARD_SIZE, CANVAS_FONTS, PAGE_SIZE, drawAir, drawBoard, drawSeason, type Draw } from "./writing.js";

/** The host's views that the room's things show. */
export interface OfficeViews {
  hub: HubView;
  schedule: ScheduleView | null;
  standings: StandingsView | null;
}

/** Behind the start screen and the menus: a little closer, at night, with nothing in focus. */
const BACKDROP: Shot = { at: [0.62, 0.56], zoom: 1.18, walk: 0.4, soft: 0.8, haze: true };
/** Behind another place that is still opening: out of focus where you stand. */
const ASIDE: Shot = { ...BACKDROP, zoom: 1.06 };

const page = ([w, h]: readonly [number, number]): Draw => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext("2d")!;
};

export class OfficeStage {
  readonly scene: LivingScene;
  private readonly still: boolean;
  private readonly board = page(BOARD_SIZE);
  private readonly season = page(PAGE_SIZE);
  private readonly air = page(AIR_SIZE);
  private readonly marks = new Map<string, Promise<HTMLImageElement | undefined>>();
  private readonly drawn = new Map<string, HTMLImageElement>();
  private base = "";
  private out: Outside = { field: "practice", night: false, rain: false };
  private backdrop = true;
  private views: OfficeViews | null = null;
  private onAir: { notes: AirNotes; still?: ImageBitmap; film?: HTMLVideoElement } | null = null;
  private live = false;
  private tape = 0;
  private due = 0;
  private turn = 0;
  private gone = false;

  /** Throws when the browser has no WebGL 2. */
  constructor(canvas: HTMLCanvasElement, options: SceneOptions) {
    this.scene = new LivingScene(canvas, options);
    this.still = options.still ?? false;
    this.scene.frames.add(this.roll);
  }

  /** Open the room behind the start screen. `heard` follows the loading, in bytes. */
  async open(base: string, heard: (bytes: number) => void): Promise<void> {
    this.base = base;
    const fonts = Promise.all(CANVAS_FONTS.map((f) => document.fonts.load(f).catch(() => [])));
    const soon = Promise.race([fonts, new Promise((ok) => setTimeout(ok, 3000))]);
    await Promise.all([this.scene.load(office(base), this.look(), heard), soon]);
    if (this.gone) return;
    this.scene.push(BACKDROP, true);
    this.scene.run();
    void this.scene.warm([lookOf({ field: "practice", night: false, rain: false }), lookOf({ field: "gameday", night: false, rain: false })]);
  }

  private look(): ReturnType<typeof lookOf> {
    return lookOf(this.backdrop ? { field: "empty", night: true, rain: this.out.rain } : this.out);
  }

  /** Stand behind the menus, or come back to the desk. */
  menus(on: boolean): void {
    if (this.backdrop === on) return;
    this.backdrop = on;
    this.scene.push(on ? BACKDROP : null, this.scene.covered);
    void this.scene.set(this.look(), this.scene.covered);
  }

  /** Go out of focus, in the light there is, or come back. */
  aside(on: boolean): void {
    this.scene.push(on ? ASIDE : null, this.scene.covered);
  }

  get outsideNow(): Readonly<Outside> {
    return this.out;
  }
  /** Change the hour, the weather, or what is on the field. */
  outside(change: Partial<Outside>): void {
    this.out = { ...this.out, ...change };
    void this.scene.set(this.look(), this.scene.covered);
  }

  /** Paint the room in a team's color; none: as the pictures came. The television wears its own game's. */
  wear(color: string | undefined): void {
    void this.scene.wear(color);
  }

  /** Go up to a thing, or step back to the whole room. `side`: how far off the middle it ends up, to make room for a sheet of paper; `clear`: the part of the height it leaves free on a narrow screen. */
  goTo(spot: Spot | null, { side = 0, clear = null }: { side?: number; clear?: Shot["clear"] } = {}): void {
    if (spot === null) { this.scene.push(null); return; }
    const shot: Shot = { at: spot.see ?? spot.at, side, clear };
    if (spot.on !== undefined) shot.on = spot.on;
    if (spot.zoom !== undefined) shot.zoom = spot.zoom;
    this.scene.push(shot);
  }

  /** Something covers the room (the game viewer), or has gone again. */
  cover(on: boolean): void {
    if (on) {
      this.scene.pause();
      this.onAir?.film?.pause();
    } else {
      this.scene.run();
      void this.onAir?.film?.play().catch(() => {});
    }
  }

  /** Write the league as it stands on the whiteboard, the desk and the television. A game that was on is over. */
  async write(views: OfficeViews): Promise<void> {
    const mine = ++this.turn;
    const { hub, schedule, standings } = views;
    const teams = [hub.you.team, ...(schedule?.games.map((g) => g.opponent) ?? [])];
    await Promise.all(teams.map((t) => this.mark(t)));
    if (mine !== this.turn || this.gone) return;
    this.views = views;
    this.live = false;
    const marks = (t: TeamLabel): HTMLImageElement | undefined => this.drawn.get(t.mark ?? "");
    drawBoard(this.board, boardNotes(hub, schedule, standings), marks);
    this.scene.put("whiteboard", this.board.canvas);
    if (schedule !== null) {
      const { weeks, rounds } = seasonCells(schedule, hub);
      drawSeason(this.season, `${hub.calendar.season} season`, weeks, rounds, marks);
      this.scene.put("calendar", this.season.canvas);
    }
    void this.tune();
  }

  /** While a game is being played the television shows it, and not yet its score. */
  async showing(live: boolean): Promise<void> {
    this.live = live;
    await this.tune();
  }

  private async tune(): Promise<void> {
    if (this.views === null) return;
    const notes = airNotes(this.views.hub, this.views.standings, this.live);
    const was = this.onAir;
    if (was !== null && was.notes.film === notes.film) { was.notes = notes; this.due = 0; if (this.still) this.show(); return; }
    const now: NonNullable<OfficeStage["onAir"]> = (this.onAir = { notes });
    if (was?.film !== undefined) stopFilm(was.film);
    was?.still?.close();
    const files = onTv(notes.film);
    const still = await this.scene.picture(`${this.base}${files.still}`).catch(() => undefined);
    if (this.onAir !== now || this.gone) { still?.close(); return; }
    if (still !== undefined) now.still = still;
    this.show();
    if (this.still || files.clip === undefined) return;
    const film = await this.scene.clip(`${this.base}${files.clip}`).catch(() => undefined);
    if (film === undefined) return;
    if (this.onAir !== now || this.gone) { stopFilm(film); return; }
    now.film = film;
    if (!this.scene.covered) void film.play().catch(() => {});
  }
  private show(): void {
    if (this.onAir === null) return;
    const { notes, still, film } = this.onAir;
    const picture = film !== undefined && film.readyState >= 2 ? film : still;
    drawAir(this.air, notes, (t) => this.drawn.get(t.mark ?? ""), picture !== undefined, this.tape);
    this.scene.put("television", this.air.canvas, picture && { picture, wear: dress(onTv(notes.film).paints, notes.color) });
  }
  private readonly roll = (dt: number): void => {
    if (this.still || this.onAir === null) return;
    this.tape += dt;
    if ((this.due -= dt) > 0) return;
    this.due = 1 / 31;
    this.show();
  };

  private mark(team: TeamLabel): Promise<HTMLImageElement | undefined> {
    const url = markUrl(team);
    if (url === undefined || team.mark === undefined) return Promise.resolve(undefined);
    const name = team.mark;
    let coming = this.marks.get(name);
    if (coming === undefined) {
      const img = new Image();
      img.src = url;
      coming = img.decode().then(() => { this.drawn.set(name, img); return img; }, () => undefined);
      this.marks.set(name, coming);
    }
    return coming;
  }

  free(): void {
    this.gone = true;
    if (this.onAir?.film !== undefined) stopFilm(this.onAir.film);
    this.onAir?.still?.close();
    this.scene.free();
  }
}
