/**
 * When a play is shown again, and for how long (replay.ts says what of it is shown): the band comes, the replay runs under it,
 * and the next play comes out from under the band.
 */
import type { GamePlay, LeagueGame, PlayerId, TeamId } from "@ff/contracts";
import type { Reel } from "./reel.js";
import { Replay, isShownAgain, lookAt, paceAt, shotsOf, whose, type Shot } from "./replay.js";
import type { View } from "./staged.js";
import { COVERS } from "./wipeClock.js";

/** The band across the picture (wipe.ts). */
export interface Band {
  readonly on: boolean;
  over(team: TeamId, then: () => void | Promise<void>): void;
}
/** What a replay asks of game day. */
export interface Screen {
  /** The camera looks where `view` says while the play is shown again; without it, things are as before. */
  looks(view?: (t: number) => View): void;
  /** The next picture comes out of this one. */
  cuts(): void;
  /** Brings the play that comes next; settles when it is on. */
  goesOn(): Promise<void>;
}

export class Again {
  /** Big plays are shown again. */
  wanted = true;
  /** So many seconds the stands are behind the page's clock: what is shown slowly is slow for them too. */
  behind = 0;
  private replay: Replay | undefined;
  private team: TeamId | undefined;
  /** The band that takes it away has been sent for. */
  private leaving = false;
  /** The plays that have had their turn: none has two. */
  private readonly had = new Set<number>();

  constructor(private readonly band: Band, private readonly screen: Screen) {}

  get on(): boolean {
    return this.replay !== undefined;
  }
  /** The moment of the play that is shown. */
  get t(): number | undefined {
    return this.replay?.t;
  }
  /** The man the shot is about. */
  get star(): PlayerId | undefined {
    return this.replay?.shot.star;
  }
  /** The game starts over: every play has its turn again. */
  forget(): void {
    this.had.clear();
  }

  /** Play `n` is about to end: if it is one to show again, the band starts, and the replay under it. */
  due(n: number, film: GamePlay, reel: Reel, game: LeagueGame): void {
    if (!this.wanted || this.had.has(n) || !isShownAgain(film)) return;
    this.had.add(n);
    const shots = shotsOf(film, reel);
    if (shots.length === 0) return;
    const team = whose(film, game);
    this.band.over(team, () => this.begins(shots, team));
  }
  private begins(shots: readonly Shot[], team: TeamId): void {
    const replay = new Replay(shots);
    this.replay = replay;
    this.team = team;
    this.leaving = false;
    this.screen.looks((t) => lookAt(replay.shot, t));
  }
  /** Ends it at once. */
  end(): void {
    if (this.replay === undefined) return;
    this.replay = undefined;
    this.screen.looks();
  }

  /** `dt` seconds more of it. It stands still while another play is `coming`. */
  runs(dt: number, coming: boolean): void {
    const replay = this.replay;
    if (replay === undefined || coming || dt === 0) return;
    if (this.leaving) {
      // the band has gone and nothing came under it: the play goes on as if there had been no replay
      if (!this.band.on) { this.end(); return; }
    } else if (replay.left <= COVERS && !this.band.on) {
      // the last of it lies under the band that brings the next play
      this.leaving = true;
      this.band.over(this.team!, () => this.screen.goesOn());
    }
    this.behind += dt * (1 - paceAt(replay.shot, replay.t));
    if (replay.goes(dt) === "CUTS") this.screen.cuts();
  }
}
