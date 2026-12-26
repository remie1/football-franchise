/**
 * The Building as the game uses it: the great hall, the rooms and the view from above (PlaceStage.ts). It walks
 * in, out and up, puts the team's color, name and logo on the walls, and is told the hour and the weather. The
 * screens (React) tell it what is going on; it holds no game facts of its own.
 */
import type { TeamLabel } from "@ff/contracts";
import { AT_NIGHT, DOORS, hall, roomDress, rooms, type Door, type Inside, type RoomSpec, type Wear, type Where } from "./building.js";
import { DOORS as YARD, HALL, grounds } from "./grounds.js";
import { GroundsScene, type GroundsLook } from "./GroundsScene.js";
import { HallScene, type HallLook } from "./HallScene.js";
import type { Dress } from "./paint.js";
import { PlaceStage, type Stand } from "./PlaceStage.js";
import type { Scene, SceneOptions } from "./Scene.js";
import { SIGN_FONT, drawLogo, drawName, drawNumber, markImage } from "./signs.js";

export type { Stand };

export interface Outside {
  night: boolean;
  rain: boolean;
  people: boolean;
}

export class BuildingStage extends PlaceStage<Where, Inside> {
  private readonly hall: HallScene;
  /** The view from above is made when it is first wanted, and its pictures are fetched once. */
  private above: GroundsScene | null = null;
  private risen: Promise<void> | null = null;
  private base = "";
  private specs: Record<Inside, RoomSpec> = rooms("");
  private now: Outside = { night: false, rain: false, people: true };
  private wearing: Wear = { numbers: [] };
  private plates: readonly number[] = [];
  private dressing = 0;
  private readonly surface: HTMLCanvasElement;

  /** Throws when the browser has no WebGL 2. */
  constructor(canvas: HTMLCanvasElement, options: SceneOptions) {
    super(canvas, options, "hall", "The Building");
    this.surface = canvas;
    this.hall = new HallScene(canvas, this.options);
    this.hall.lit(AT_NIGHT);
  }

  protected sceneOf(place: Where): Scene {
    if (place === "hall") return this.hall;
    return place === "above" ? this.grounds() : this.inside;
  }
  protected isRoom(place: Where): place is Inside {
    return place !== "hall" && place !== "above";
  }
  protected doorsOf(place: Where): readonly Door[] {
    return place === "hall" ? DOORS : place === "above" ? YARD : [];
  }
  protected dressRoom(id: Inside): Dress | undefined {
    return roomDress(id, this.wearing);
  }
  private grounds(): GroundsScene {
    if (this.above === null) {
      this.above = new GroundsScene(this.surface, this.options);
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
    await this.aheadRooms(Object.values(this.specs), night);
    if (this.gone) return;
    const yard = grounds(this.base);
    const { sun, quiet, rain: wet, night: dark } = yard.lights;
    await this.grounds().ahead([yard.maps, yard.mask, yard.cars, ...(this.touch ? [night ? dark : rain ? wet : this.now.people ? sun : quiet] : [sun, wet, dark])]);
  }

  protected ready(place: Where): Promise<void> {
    if (place === "hall") return Promise.resolve();
    if (place !== "above") return this.inside.prepare(place, this.specs[place]);
    this.risen ??= this.grounds().load(grounds(this.base), this.groundsLook()).catch((why: unknown) => {
      this.risen = null;
      throw why;
    });
    return this.risen;
  }

  /** Up out of the hall, the camera starts close over its roof and pulls back. */
  protected override arrive(place: Scene, to: Where, from: Where | undefined): void {
    if (to !== "above" || from === undefined || from === "rehab") {
      super.arrive(place, to, from);
      return;
    }
    place.push({ at: HALL.at, zoom: HALL.zoom }, true);
    place.push(null);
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
      color: team.colors?.primary, name: drawName(team.name), logo: logo === undefined ? undefined : drawLogo(logo), numbers: this.plates.map((n) => drawNumber(n)),
    };
    void this.hall.wear(this.wearing, this.covered || this.shows !== "hall");
    this.dressRooms();
  }
  private font(): Promise<unknown> {
    return Promise.race([document.fonts.load(SIGN_FONT).catch(() => []), new Promise((ok) => setTimeout(ok, 3000))]);
  }

  /** The numbers over the lockers behind the near one. */
  numbers(plates: readonly number[]): void {
    this.plates = [...plates];
    this.wearing = { ...this.wearing, numbers: this.plates.map((n) => drawNumber(n)) };
    this.dressRooms();
  }
  private dressRooms(): void {
    const { logo, numbers } = this.wearing;
    void this.inside.redress(this.covered || !this.isRoom(this.shows), [logo, ...numbers].filter((a) => a !== undefined));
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
    this.inside.set(now, cut || !this.isRoom(this.shows));
    void this.above?.set(this.groundsLook(), cut || this.shows !== "above").catch((why: unknown) => console.warn("The grounds keep their old light.", why));
  }

  protected freeOwn(): void {
    this.hall.free();
    this.above?.free();
  }
}
