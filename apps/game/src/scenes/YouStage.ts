/**
 * Your dressing room as the game uses it: opens the room in your team's color with you in it, is told the
 * hour and the weather and what you wear, and moves the camera. The screen (React) tells it what is going on;
 * it holds no game facts of its own.
 */
import type { TeamLabel } from "@ff/contracts";
import type { Frame } from "../shell/Sheet.js";
import type { SceneOptions, Shot } from "./Scene.js";
import { canvasFonts } from "./pens.js";
import { WALK, colorsOf, sightOf, spotOf, you, type Look, type Sky, type SpotId } from "./you.js";
import { YouScene, type YouSight } from "./YouScene.js";

export class YouStage {
  readonly scene: YouScene;
  private sky: Sky = { night: false, rain: false, crowd: false };
  private opened = false;
  private covered = false;
  private gone = false;

  /** Throws when the browser has no WebGL 2. */
  constructor(canvas: HTMLCanvasElement, options: SceneOptions) {
    this.scene = new YouScene(canvas, options);
  }

  private sight(): YouSight {
    return { ...sightOf(this.sky), night: this.sky.night, rain: this.sky.rain };
  }

  /** Fetch the room, with you in it. `heard` follows the loading, in bytes. */
  async open(base: string, team: TeamLabel, look: Look, heard: (bytes: number) => void): Promise<void> {
    await Promise.all([this.scene.load(you(base), this.sight(), look, colorsOf(team), heard), canvasFonts()]);
    if (this.gone) return;
    this.opened = true;
    // What was told while the pictures were on their way.
    void this.scene.set(this.sight(), true);
    if (!this.covered) this.scene.run();
  }

  /** Put on your team's colors. */
  wear(team: TeamLabel): void {
    void this.scene.wear(colorsOf(team));
  }

  /** Change your face or your clothes. Settles once you stand there in them; the last call wins. */
  dress(look: Look): Promise<void> {
    return this.scene.dress(look);
  }

  /** The hour, the weather, and whether it is game day. */
  outside(sky: Sky): void {
    this.sky = { ...sky };
    void this.scene.set(this.sight(), this.covered || !this.opened).catch((why: unknown) => console.warn("The room keeps its old light.", why));
  }

  /** Walk up to a thing, or (with null) step back to the whole room, beside or above a sheet of paper. */
  goTo(id: SpotId | null, { side = 0, clear = null }: Frame = {}): void {
    if (id === null) { this.scene.push(null); return; }
    const spot = spotOf(id);
    const shot: Shot = { at: spot.door, zoom: spot.zoom, walk: WALK, side, clear };
    if (spot.on !== undefined) shot.on = spot.on;
    this.scene.push(shot);
  }

  /** Something covers the room, or has gone again. */
  cover(on: boolean): void {
    this.covered = on;
    if (on) this.scene.pause();
    else if (this.opened) this.scene.run();
  }

  free(): void {
    this.gone = true;
    this.scene.free();
  }
}
