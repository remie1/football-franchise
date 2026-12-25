/**
 * The League as the game uses it: opens the table, sets a disc out for every team, shows a week on it, and
 * moves the camera. The screens (React) tell it what is going on; it holds no game facts of its own.
 */
import type { TeamId, TeamLabel } from "@ff/contracts";
import { drawCoins } from "./coins.js";
import { OFFICE, placeOf, table } from "./league.js";
import type { Point, SceneOptions, Shot } from "./Scene.js";
import { lookOf, moments, type TableWeek } from "./tableNotes.js";
import { TableScene, type Disc } from "./TableScene.js";

export class LeagueStage {
  readonly scene: TableScene;
  private teams: readonly TeamLabel[] = [];
  private you: TeamId | undefined;
  private week: TableWeek | null = null;
  private pointed: TeamId | "office" | null = null;
  private loaded = false;
  private covered = false;
  private gone = false;

  /** Throws when the browser has no WebGL 2. */
  constructor(canvas: HTMLCanvasElement, options: SceneOptions) {
    this.scene = new TableScene(canvas, options);
  }

  /** Fetch the table and draw the discs' logos. `heard` follows the loading, in bytes. */
  async open(base: string, teams: readonly TeamLabel[], you: TeamId, heard: (bytes: number) => void): Promise<void> {
    this.teams = teams;
    this.you = you;
    this.lay();
    const [, sheet] = await Promise.all([this.scene.load(table(base), heard), drawCoins(teams)]);
    if (this.gone) return;
    this.scene.seat(teams.flatMap((t): Disc[] => {
      const p = placeOf(t.name);
      if (p === undefined) return [];
      const disc: Disc = { team: t.team, at: p.disc, you: t.team === you };
      if (p.city !== undefined) disc.city = p.city;
      return [disc];
    }), sheet);
    this.loaded = true;
    if (!this.covered) this.scene.run();
    // Where the screen shows only part of the table, it opens at your own city.
    const mine = this.teams.find((t) => t.team === you);
    const home = mine === undefined ? undefined : placeOf(mine.name);
    if (home !== undefined) this.scene.openAt(home.city ?? home.disc);
  }

  /** Where a team's disc lies, as a place in the picture. */
  at(team: TeamId): Point | undefined {
    const t = this.teams.find((x) => x.team === team);
    return t === undefined ? undefined : placeOf(t.name)?.disc;
  }

  /** Show a week. The first is there at once; when the same games have just been played, each settles at its own moment. */
  write(week: TableWeek): void {
    const wait = this.week === null ? undefined : moments(this.week, week);
    this.week = week;
    this.lay(wait);
  }

  private lay(wait?: ReadonlyMap<string, number>): void {
    if (this.week === null || this.you === undefined) return;
    this.scene.lay(lookOf(this.week, { you: this.you, pointed: this.pointed, teams: this.teams }), wait);
  }

  point(at: TeamId | "office" | null): void {
    if (at === this.pointed) return;
    this.pointed = at;
    this.scene.point(at);
    this.lay();
  }

  /** Walk up to a disc or the League Office, or step back to the whole table. `side` and `clear` as for the office (OfficeStage). */
  goTo(at: TeamId | "office" | null, { side = 0, clear = null }: { side?: number; clear?: Shot["clear"] } = {}): void {
    const point = at === null ? undefined : at === "office" ? OFFICE.at : this.at(at);
    this.scene.push(point === undefined ? null : { at: point, zoom: at === "office" ? 1.8 : 2.2, side, clear });
  }

  outside({ night, rain }: { night: boolean; rain: boolean }): void {
    this.scene.outside(night, rain, !this.loaded || this.covered);
  }

  /** Something covers the table, or has gone again. */
  cover(on: boolean): void {
    this.covered = on;
    if (on) this.scene.pause();
    else this.scene.run();
  }

  free(): void {
    this.gone = true;
    this.scene.free();
  }
}
