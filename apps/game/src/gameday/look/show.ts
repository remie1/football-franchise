/**
 * A game shown a play at a time: what the camera does, what stands on the big scoreboard, how loud the stands are, and what is
 * painted on the grass at every moment. Whoever holds the clock says which moment to draw.
 */
import type { GameMan, GamePlay, GameScore, GameView, PlayerId, TeamLabel } from "@ff/contracts";
import { nickname } from "../../scenes/notes.js";
import { between, clamp, ease, lerp } from "../math.js";
import type { Moment } from "../play.js";
import { carry, type Vec } from "../skeleton.js";
import type { View } from "../staged.js";
import { ballAt, closeAt, fieldOf, stands, viewAt, type NameNow, type Reel, type ReelMan } from "../reel.js";
import { across } from "../replay.js";
import { downWord, lastName, quarterWord } from "../tell.js";
import { blurs, handLimit, pan, type Aim, type Shown } from "./camera.js";
import { Bulbs, fits, type Row, type Sign } from "./bulbs.js";
import { drawCall } from "./call.js";
import { PLAIN, REFEREE, STRIPES, awayKit, homeKit, light, type Kit } from "./kit.js";
import type { Look, Standing, Wears } from "./look.js";
import { helmetMarks, nameplates, paintField, type Picture } from "./paint.js";

/** A game opens on the big scoreboard: so long before the first play, and the turn to the field takes so much of it. */
export const OPENING = 6.4;
const TURNS = 4.2;
/** What a play came to is told so long after the whistle. */
export const TELLS = 1;
/** When the game is over the camera stays out in the stadium so long, and takes so long to go up to the scoreboard. */
const STAYS = 1.6;
const RISES = 6;
/** After a touchdown the camera leaves the field so long after the whistle, and is all the way out so much later. */
const PULLS_OUT = 1.5;
const ALL_OUT = 3.2;
/** So long the camera takes from the TV view to the close one and back. */
const CLOSES = 0.7;
/** The top of a helmet on the body as it was modeled, in meters. */
const HELMET = 1.87;

const inBulbs = (text: string): string => text.normalize("NFD").replace(/[^\w\s&:.'!-]/g, "").toUpperCase();

export interface Situation {
  /** It has been told how the play ended. */
  over: boolean;
  score: GameScore;
  /** Left in the quarter. */
  seconds: number;
}
/** What every scoreboard says at second `t` of a play that is dead at second `whole`. */
export function situationAt({ start, end }: GamePlay, whole: number, t: number): Situation {
  const over = t > whole + TELLS;
  // The clock runs with the play, and never past where it stood after it: an extra point takes no time at all.
  const pace = Math.min(1, Math.max(0, start.clockSeconds - end.clockSeconds) / whole);
  const seconds = over ? end.clockSeconds : start.clockSeconds - Math.floor(clamp(t, 0, whole) * pace);
  return { over, score: over ? end.score : start.score, seconds: Math.max(0, seconds) };
}

export interface Side {
  team: TeamLabel;
  mark: Picture | undefined;
}

export class Show {
  private readonly men: ReadonlyMap<PlayerId, GameMan>;
  private readonly kits: Record<"home" | "away" | "officials" | "referee", Kit>;
  private readonly wears = new Map<ReelMan, Wears>();
  private readonly bulbs = new Bulbs();
  private film: GamePlay | undefined;
  private reel: Reel | undefined;
  private opens = false;
  private final: { score: GameScore; late: boolean; from: Aim | undefined } | undefined;
  private cheers: { t: number; loud: number }[] = [];
  /** What the camera does by itself now, and where the hand has turned it. */
  private aim: Aim | undefined;
  private hand: Aim | undefined;
  private byHand = 0;
  /** The close view is wanted; and how far the camera is on its way there, 0 to 1. */
  closeUp = false;
  private near = 0;
  /** While the play is shown again: where the camera looks. What is told of a play is told as after it, and nothing is painted on the grass. */
  private again: ((t: number) => View) | undefined;
  /** The last moment drawn. */
  shown: Shown | undefined;

  constructor(readonly look: Look, private readonly game: Pick<GameView, "men" | "yours">, private readonly home: Side, private readonly away: Side) {
    this.men = new Map(game.men.map((m) => [m.player, m]));
    this.kits = { home: homeKit(home.team.colors ?? PLAIN, home.team.mark), away: awayKit(away.team.colors ?? PLAIN, away.team.mark), officials: STRIPES, referee: REFEREE };
    look.setTeams(paintField({ city: home.team.city, name: nickname(home.team), colors: home.team.colors ?? PLAIN, mark: home.mark }), helmetMarks(home.mark, away.mark));
  }

  /** Puts a play on; nothing is drawn yet. `opens` starts it on the big scoreboard. */
  load(film: GamePlay, reel: Reel, opens = false): void {
    this.film = film;
    this.reel = reel;
    this.opens = opens;
    this.final = undefined;
    this.wears.clear();
    const names: string[] = [];
    // the officials stand in the reel in the order of their posts, the referee first
    const referee = reel.men.find((m) => m.who === undefined);
    for (const man of reel.men) {
      const wears = this.dress(man, man === referee);
      const who = man.who === undefined ? undefined : this.men.get(man.who);
      this.wears.set(man, who === undefined ? wears : { ...wears, name: names.push(lastName(who.name)) - 1 });
    }
    this.look.setNames(nameplates(names), names.length);
    this.cheers = this.cheering(film, reel.moments);
    const yours = this.game.yours === this.home.team.team ? this.home : this.away;
    this.look.setCall(reel.called === undefined ? undefined : drawCall(reel.called, fieldOf(reel), light((yours.team.colors ?? PLAIN).secondary)));
  }
  /** The game is over: nobody is left on the grass. From here `t` counts from now. `late`: it went past the fourth quarter. */
  close(score: GameScore, late: boolean): void {
    this.final = { score, late, from: this.aim };
    this.look.setCall(undefined);
  }
  /** Where the picture of the play on starts and ends, in seconds from the snap or the kick. */
  get from(): number {
    return (this.reel?.from ?? 0) - (this.opens ? OPENING : 0);
  }
  get to(): number {
    return this.reel?.to ?? 0;
  }

  private dress({ who, girth, own }: ReelMan, referee: boolean): Wears {
    const man = who === undefined ? undefined : this.men.get(who);
    if (man === undefined) return { kit: referee ? this.kits.referee : this.kits.officials, number: -1, girth, skin: [0.1, 0.75, 0.3, 0.9, 0.2, 0.6, 0.45][own % 7]!, sleeves: 0, darkGloves: false, darkShoes: true };
    const bare = [0, 0, 0.6, 0, 0.9, 0, 0][own % 7]!;
    return {
      kit: man.team === this.home.team.team ? this.kits.home : this.kits.away, number: man.number, girth, skin: (man.skinTone - 1) / 9,
      sleeves: man.position === "QB" ? 0 : bare, darkGloves: own % 3 !== 0, darkShoes: own % 2 === 0,
    };
  }

  /** Shows the play that is on again, looking where `view` says; without it things are as before. The camera leaves the hand. */
  replay(view?: (t: number) => View): void {
    this.again = view;
    this.hand = undefined;
    // the camera is somewhere else at once, and the final score does not start from where a replay looked last
    this.aim = undefined;
    this.near = view !== undefined || this.closeUp ? 1 : 0;
  }

  // ---- the stands

  /** What the home crowd gets up for, and how loud. */
  private cheering(film: GamePlay, moments: readonly Moment[]): { t: number; loud: number }[] {
    const ours = film.start.ball === this.home.team.team;
    const [yards, loses] = [film.end.yards ?? 0, film.end.lost !== undefined];
    return moments.flatMap(({ t, what }) => {
      const loud = {
        TOUCHDOWN: loses === ours ? 0.12 : 1, SAFETY: ours ? 0.1 : 0.9, PICKED_OFF: ours ? 0.12 : 0.95, SACK: ours ? 0.1 : 0.75, GOOD: ours ? 0.65 : 0.05, NO_GOOD: ours ? 0.05 : 0.7,
        CATCH: ours ? clamp(0.2 + yards / 40, 0.2, 0.6) : 0.05, RUNS: ours ? 0.3 : 0.1, KICK: film.kind === "KICKOFF" ? 0.4 : 0.1, TACKLE: ours ? clamp(yards / 30, 0, 0.5) : yards < 2 ? 0.4 : 0.05,
        BROKEN_UP: ours ? 0.05 : 0.5, INCOMPLETE: ours ? 0.05 : 0.35, THROW: 0.15,
      }[what as "THROW"];
      return loud === undefined ? [] : [{ t, loud }];
    });
  }
  /** 0 to 1. The home crowd is at its loudest before the other side's third downs. */
  private roar(t: number): number {
    const { start } = this.film!;
    const theirs = start.ball !== this.home.team.team && (start.down ?? 0) >= 3;
    const before = (theirs ? 0.5 : 0.1) * ease((t + (theirs ? 4 : 1.5)) / 1.5) * (1 - 0.8 * ease((t - 2) / 2));
    return clamp(this.cheers.reduce((sum, c) => sum + (t < c.t ? 0 : c.loud * ease((t - c.t) / 0.7) * (1 - 0.7 * ease((t - c.t - 2.4) / 5))), before), 0, 1);
  }

  // ---- the big scoreboard

  private nameOf(id: PlayerId | undefined): string | undefined {
    const man = id === undefined ? undefined : this.men.get(id);
    return man === undefined ? undefined : inBulbs(lastName(man.name));
  }
  /** What the board says when it is over: what happened and who did it, or who and how far; nothing when there is nothing to put up. */
  private headline(film: GamePlay): string[] {
    const { beats, end, kind } = film;
    const by = (...kinds: GamePlay["beats"][number]["kind"][]): string[] => {
      const beat = beats.filter((b) => kinds.includes(b.kind)).at(-1);
      const name = beat !== undefined && "by" in beat ? this.nameOf(beat.by) : undefined;
      return name === undefined ? [] : [name];
    };
    const far = (yards: number): string => (yards === 0 ? "NO GAIN" : yards < 0 ? `LOSS OF ${-yards}` : `${yards} YARD${yards === 1 ? "" : "S"}`);
    switch (end.by) {
      case "TOUCHDOWN": return ["TOUCHDOWN", ...by("CARRY", "CATCH", "PICKED_OFF")];
      case "INTERCEPTION": return ["INTERCEPTED", ...by("PICKED_OFF")];
      case "SACK": return ["SACK", ...by("SACK")];
      case "SAFETY": return ["SAFETY"];
      case "GOOD": {
        const tried = beats.find((b) => b.kind === "KICK")?.yards;
        return ["IT IS GOOD", ...(kind === "EXTRA_POINT" || tried === undefined ? [] : [`${tried} YARDS`])];
      }
      case "NO_GOOD": return ["NO GOOD"];
      case "TOUCHBACK": return ["TOUCHBACK"];
      case "DOWNED": return end.yardsToGo === undefined ? ["DOWNED"] : ["DOWNED", `AT THE ${Math.min(end.yardsToGo, 100 - end.yardsToGo)}`];
      case "TACKLE": {
        const back = beats.find((b) => b.kind === "RETURN");
        const who = by("RETURN", "CARRY", "CATCH");
        return who.length === 0 ? [] : [...who, far(back?.kind === "RETURN" ? back.yards : (end.yards ?? 0))];
      }
      default: return [];
    }
  }
  /** What stands on every scoreboard at a moment of the play. */
  situation(t: number): Situation {
    return situationAt(this.film!, this.reel!.end, this.again === undefined ? t : Infinity);
  }
  private sayBoard(t: number): void {
    const film = this.film!;
    const { start, end } = film;
    const { over, score, seconds } = this.situation(t);
    const [top, low] = over ? this.headline(film) : [];
    let rows: Row[];
    if (top !== undefined) {
      rows = low === undefined ? [{ left: top, y: 20, size: fits(top) }] : [{ left: top, y: 8, size: fits(top) }, { left: low, y: 38, size: Math.min(2, fits(low)) }];
    } else {
      const down = start.down === undefined ? "" : inBulbs(downWord(film)).replaceAll(" ", "");
      rows = [...this.scoreInBulbs(score), { left: inBulbs(quarterWord(start.period)), right: down, y: 43, size: 2 }];
    }
    const flash = over && end.points !== undefined && Math.floor(t * 3) % 2 === 0;
    this.puts({ clock: `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`, rows, flash });
  }
  private puts(sign: Sign): void {
    if (this.bulbs.show(sign)) this.look.setBoard(this.bulbs.canvas);
  }
  private scoreInBulbs(score: GameScore): Row[] {
    const names = this.teamsInBulbs();
    return [{ left: names.away, right: String(score.away), y: 4, size: 2 }, { left: names.home, right: String(score.home), y: 23, size: 2 }];
  }
  /** The two cities; the teams' own names when a city is too long for the board or both are from the same one. */
  private teamsInBulbs(): { home: string; away: string } {
    const [home, away] = [this.home.team, this.away.team];
    const one = (team: TeamLabel): string => inBulbs(home.city === away.city || team.city.length > 10 ? nickname(team) : team.city);
    return { home: one(home), away: one(away) };
  }

  // ---- the camera

  /** Where a name hangs: at its usual height for the TV camera, and from close just over his helmet, wherever he has it. */
  hangs({ who, x, y, z }: NameNow, t: number): Vec {
    const k = ease(this.near);
    if (k === 0) return [x, y, z];
    const man = this.reel!.men.find((m) => m.who === who)!;
    const skeleton = this.look.skeletons[man.body];
    const { pose, turn, lift, ...stand } = stands(this.reel!, man, t);
    const head = skeleton.place(carry(skeleton.local(pose), skeleton.bone.head, 0, 0, HELMET), stand.x, stand.y, turn, man.size, lift);
    return [lerp(x, head[0], k), lerp(y, head[1], k), lerp(z, head[2], k)];
  }
  private aimAt(t: number, time: number): Aim {
    const { look: { camera, canvas: { width: w, height: h } }, reel, film } = this;
    const tall = Math.max(1, (h / w) * 1.1);
    const looks = ({ x, y, z, wide }: View): Aim => camera.at(x, y, z, Math.max(wide / tall ** 0.75, Math.min(wide, 14)));
    if (this.again !== undefined) {
      const view = this.again(t);
      return this.steady(camera.at(view.x, view.y, view.z, across(view, tall)), time);
    }
    let aim = looks(viewAt(reel!, t));
    if (this.near > 0) aim = pan(aim, looks(closeAt(reel!, t)), ease(this.near));
    if (t < reel!.from) {
      const on = t - this.from;
      const near = camera.toward(1255 + 12 * on, 402, 1010 - 18 * on);
      aim = pan(near, aim, ease((on - (OPENING - TURNS)) / TURNS), 0.75);
    }
    if (film!.end.by === "TOUCHDOWN" && t > reel!.end + PULLS_OUT) aim = pan(aim, this.stadium(), ease((t - reel!.end - PULLS_OUT) / ALL_OUT));
    return this.steady(aim, time);
  }
  /** All of the stadium that the picture has room for. */
  private stadium(): Aim {
    const { camera, canvas: { width: w, height: h } } = this.look;
    return camera.inside(camera.toward(2230, 1130, 3950 / Math.max(1, (h / w) * 1.1)), w * 1.01, h * 1.01);
  }
  /** On its tripod, or in the player's hand. */
  private steady(aim: Aim, time: number): Aim {
    const { camera, canvas: { width: w, height: h } } = this.look;
    // a lens on a tripod is never quite still
    const calm = 1 / Math.max(1, (aim.lens / camera.seat.lens) * 0.6);
    aim.yaw += 0.0003 * (Math.sin(time * 1.7) + 0.6 * Math.sin(time * 2.9 + 1)) * calm;
    aim.pitch += 0.00026 * (Math.sin(time * 1.3 + 2) + 0.5 * Math.sin(time * 3.3)) * calm;
    return camera.inside(this.hand === undefined ? aim : pan(aim, this.hand, ease(this.byHand)), w, h);
  }
  /** The hand takes the camera where it is. */
  private grab(): Aim {
    if (this.hand === undefined || this.byHand < 1) this.hand = { ...this.aim! };
    this.byHand = 1;
    return this.hand;
  }
  /** Looks round by so many pixels of the picture. */
  turn(dx: number, dy: number): void {
    if (this.shown === undefined || this.aim === undefined) return;
    const hand = this.grab();
    hand.yaw += dx / this.shown.lens;
    hand.pitch += dy / this.shown.lens;
    hand.lens = Math.min(hand.lens, handLimit(this.look.camera, hand));
    Object.assign(hand, this.look.camera.inside(hand, this.shown.w, this.shown.h));
  }
  zoom(by: number): void {
    if (this.shown === undefined || this.aim === undefined) return;
    const hand = this.grab();
    hand.lens = clamp(hand.lens * by, 300, handLimit(this.look.camera, hand));
    Object.assign(hand, this.look.camera.inside(hand, this.shown.w, this.shown.h));
  }
  /** Whether the camera is in the player's hand; `tv` gives it back. */
  get held(): boolean {
    return this.hand !== undefined && this.byHand === 1;
  }
  tv(): void {
    if (this.held) this.byHand = 0.999;
  }

  /**
   * Draws a moment of the play that is on. `time` is the page's own clock, `dt` how much of it has gone by since the last, `fade`
   * how much of the picture before still lies over this one.
   */
  draw(t: number, time: number, dt = 0, fade = 0): Shown | undefined {
    const { reel, film, look, final } = this;
    if (this.hand !== undefined && this.byHand < 1 && (this.byHand -= dt / 0.9) <= 0) this.hand = undefined;
    if (this.again === undefined) this.near = clamp(this.near + (this.closeUp ? dt : -dt) / CLOSES, 0, 1);
    if (final !== undefined) return this.drawFinal(final, t, time, fade);
    if (reel === undefined || film === undefined) return undefined;
    this.sayBoard(t);
    this.aim = this.aimAt(t, time);
    const men: Standing[] = reel.men.map((man) => ({ ...stands(reel, man, t), body: man.body, size: man.size, wears: this.wears.get(man)! }));
    const { down, distance, yardsToGo } = film.start;
    const field = fieldOf(reel);
    this.shown = look.draw({
      men, ball: ballAt(reel, t), roar: this.roar(t), blurs: blurs(look.camera, this.aim, look.canvas.width, look.canvas.height, this.hand === undefined ? 0 : ease(this.byHand)),
      lines: {
        scrimmage: down === undefined ? -99 : field([0, 0])[0], first: down === undefined || distance === undefined || distance >= yardsToGo ? -99 : field([distance, 0])[0],
        shows: this.again === undefined ? 1 - ease((t - reel.end - 0.8) / 0.8) : 0,
      },
      call: { drawn: lerp(-0.05, 1.05, ease((t - reel.from - 0.3) / 1.5)), shows: this.again === undefined ? between(t, reel.from + 0.2, -0.15, 0.5) : 0 },
    }, this.aim, time, fade);
    return this.shown;
  }
  private drawFinal({ score, late, from }: NonNullable<Show["final"]>, t: number, time: number, fade: number): Shown {
    const { look: { camera, canvas: { width: w, height: h } } } = this;
    const won = score.home > score.away;
    this.puts({ clock: "0:00", rows: [...this.scoreInBulbs(score), { left: "FINAL", right: late ? "OVERTIME" : "", y: 43, size: 2 }], flash: won && t < 12 && Math.floor(t * 3) % 2 === 0 });
    // the board in the upper half, with room for the score under it
    const board = camera.toward(1240, 480, Math.max(1500, (1050 * w) / h));
    const aim = pan(from === undefined ? this.stadium() : pan(from, this.stadium(), ease(t / STAYS)), board, ease((t - STAYS) / RISES));
    this.aim = this.steady(aim, time);
    const roar = won ? 0.25 + 0.75 * (1 - ease((t - 6) / 8)) : 0.05;
    this.shown = this.look.draw({ men: [], ball: undefined, roar, blurs: 0, lines: { scrimmage: -99, first: -99, shows: 0 }, call: { drawn: 0, shows: 0 } }, this.aim, time, fade);
    return this.shown;
  }
}
