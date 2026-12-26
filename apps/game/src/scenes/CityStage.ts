/**
 * The City as the game uses it: the street down from the stadium and the four places on it that are open
 * (PlaceStage.ts). It walks in and out, puts the city's signs on its walls and the team's colors on its
 * awnings and shirts, and is told the hour, the weather and whether it is game day. The screens (React) tell
 * it what is going on; it holds no game facts of its own.
 */
import type { TeamLabel } from "@ff/contracts";
import { cityOf } from "./cities.js";
import type { Dress } from "./paint.js";
import { PlaceStage, type Stand } from "./PlaceStage.js";
import type { Scene, SceneOptions } from "./Scene.js";
import { markImage } from "./signs.js";
import { DOORS, cityDress, cityRooms, lightFor, street, streetDress, type CityOutside, type CityRoom, type CityWhere, type StreetDoor } from "./street.js";
import { StreetScene } from "./StreetScene.js";
import { SIGN_FONTS, streetArt, type StreetArt } from "./streetSigns.js";

export type { CityOutside, Stand };

export class CityStage extends PlaceStage<CityWhere, CityRoom> {
  private readonly road: StreetScene;
  private specs = cityRooms("");
  private team: TeamLabel | null = null;
  /** The signs of the team's city, drawn once for each team. */
  private art: StreetArt | null = null;
  private now: CityOutside = { night: false, rain: false, crowd: false };
  private dressing = 0;

  /** Throws when the browser has no WebGL 2. */
  constructor(canvas: HTMLCanvasElement, options: SceneOptions) {
    super(canvas, options, "street", "The City");
    this.road = new StreetScene(canvas, this.options, (picture, light) =>
      this.team === null || this.art === null ? undefined : streetDress(picture, light, this.team, this.art));
  }

  protected sceneOf(place: CityWhere): Scene {
    return place === "street" ? this.road : this.inside;
  }
  protected isRoom(place: CityWhere): place is CityRoom {
    return place !== "street";
  }
  protected doorsOf(place: CityWhere): readonly StreetDoor[] {
    return place === "street" ? DOORS : [];
  }
  protected ready(place: CityWhere): Promise<void> {
    return place === "street" ? Promise.resolve() : this.inside.prepare(place, this.specs[place]);
  }
  protected dressRoom(id: CityRoom): Dress | undefined {
    return this.team === null || this.art === null ? undefined : cityDress(id, this.team, this.art);
  }

  /** Fetch the street, with the team's city written on it. `heard` follows the loading, in bytes. */
  async open(base: string, team: TeamLabel, heard: (bytes: number) => void): Promise<void> {
    this.specs = cityRooms(base);
    await this.dress(team);
    if (this.gone) return;
    await this.road.load(street(base), lightFor(this.now), heard);
    if (this.gone) return;
    this.opened = true;
    this.road.set(lightFor(this.now), true);
    if (!this.covered) this.road.run();
    // What fails here (a lost graphics context, no network) is asked for again on the way there, and told then.
    this.soon = setTimeout(() => void this.aheadRooms(Object.values(this.specs), this.now.night).catch(() => {}), 1500);
  }

  /** The team's city and colors. */
  wear(team: TeamLabel): void {
    void this.dress(team);
  }
  private async dress(team: TeamLabel): Promise<void> {
    const mine = ++this.dressing;
    const [mark] = await Promise.all([markImage(team), this.fonts()]);
    if (mine !== this.dressing || this.gone) return;
    this.team = team;
    this.art = streetArt(team, cityOf(team.team), mark);
    const arts = Object.values(this.art) as HTMLCanvasElement[];
    void this.road.redress(this.covered || this.shows !== "street", arts);
    void this.inside.redress(this.covered || !this.isRoom(this.shows), arts);
  }
  /** After three seconds the signs are drawn with what is there. */
  private fonts(): Promise<unknown> {
    const all = Promise.all(SIGN_FONTS.map((font) => document.fonts.load(font).catch(() => [])));
    return Promise.race([all, new Promise((ok) => setTimeout(ok, 3000))]);
  }

  /** The hour, the weather and the crowd. What shows eases to it; what doesn't is there at once. */
  outside(now: CityOutside): void {
    this.now = { ...now };
    const cut = this.covered || !this.opened;
    this.road.set(lightFor(now), cut || this.shows !== "street");
    this.inside.set(now, cut || !this.isRoom(this.shows));
  }

  protected freeOwn(): void {
    this.road.free();
  }
}
