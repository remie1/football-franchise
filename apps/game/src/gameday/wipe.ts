/**
 * What comes across the picture before and after a replay, as on TV: a slanted band in a team's color with its mark. While it
 * covers everything, the picture under it changes. Where less motion is asked for, nothing sweeps across: the color and the
 * mark fade in and out.
 */
import type { LeagueGame, TeamId, TeamLabel } from "@ff/contracts";
import { markUrl } from "../scenes/marks.js";
import { PLAIN, onAir } from "./look/kit.js";
import { clamp } from "./math.js";
import { WipeClock } from "./wipeClock.js";

/** How far its edges lean, in parts of its height; and how much slower it is in the middle than on the whole. */
const LEANS = Math.tan((25 * Math.PI) / 180);
const SLOWS = 0.8;
/** The stripes before and behind it, each as wide as this and as far from the one before, in parts of the picture's height. */
const STRIPES = [[0.05, 0.022], [0.022, 0.016]] as const;
const MIDDLE = "translate(-50%, -50%)";

/** One team's band, made once. */
interface Side {
  field: HTMLDivElement;
  /** Its mark, large and faint behind, and again in the middle; none for a team without one. */
  marks: readonly [huge: HTMLImageElement, mark: HTMLImageElement] | undefined;
  bar: string;
}

export class Wipe {
  readonly box = document.createElement("div");
  /** Less motion: it fades and does not move. */
  calm = false;
  private readonly clock = new WipeClock();
  private readonly stripes = Array.from({ length: 4 }, () => document.createElement("i"));
  private readonly sides = new Map<TeamId, Side>();
  private side: Side | undefined;

  constructor() {
    this.box.className = "wipe";
    this.box.hidden = true;
    this.box.append(...this.stripes);
  }
  teams({ home, away }: LeagueGame): void {
    for (const team of [home, away]) this.sides.set(team.team, this.make(team));
  }
  private make(team: TeamLabel): Side {
    const { field: color, bar } = onAir(team.colors ?? PLAIN);
    const field = document.createElement("div");
    field.hidden = true;
    field.style.setProperty("--field", color);
    this.box.append(field);
    const url = markUrl(team);
    if (url === undefined) return { field, marks: undefined, bar };
    const [huge, mark] = [document.createElement("img"), document.createElement("img")];
    huge.className = "huge";
    for (const img of [huge, mark]) {
      img.src = url;
      // ready before it is first needed; the game does not wait for it
      void img.decode?.().catch(() => {});
    }
    field.append(huge, mark);
    return { field, marks: [huge, mark], bar };
  }

  get on(): boolean {
    return this.clock.on;
  }
  /** Everything is covered. */
  get covers(): boolean {
    return this.clock.covers;
  }
  /** Starts it in a team's colors. `then` is called once it covers everything; it stays there until that is done. */
  over(team: TeamId, then: () => void | Promise<void>): void {
    this.side = this.sides.get(team);
    for (const side of this.sides.values()) side.field.hidden = side !== this.side;
    this.box.style.setProperty("--bar", this.side?.bar ?? PLAIN.secondary);
    this.clock.over(then);
  }
  /** Takes it away at once. */
  off(): void {
    this.clock.off();
    this.box.hidden = true;
  }
  draw(dt: number): void {
    if (!this.on) return;
    this.clock.draw(dt);
    this.box.hidden = !this.on;
    if (this.on && this.side !== undefined) this.lay(this.side);
  }

  private lay({ field, marks }: Side): void {
    for (const stripe of this.stripes) stripe.hidden = this.calm;
    this.box.style.opacity = this.calm ? this.clock.shade.toFixed(3) : "";
    if (this.calm) {
      field.style.clipPath = "";
      for (const img of marks ?? []) img.style.transform = MIDDLE;
      return;
    }
    const { k } = this.clock;
    const [w, h] = [this.box.clientWidth, this.box.clientHeight];
    const lean = LEANS * h;
    const beside = STRIPES.reduce((sum, [wide, gap]) => sum + (wide + gap) * h, 0);
    // it is as long as the picture and a little more, so that it covers it for as long as it stays
    const speed = (x: number): number => x + (SLOWS * Math.sin(2 * Math.PI * x)) / (2 * Math.PI);
    const long = (w + lean) * (1 + 0.16);
    const from = -lean / 2 - beside - long;
    const left = from + (w + lean / 2 + beside - from) * speed(clamp(k, 0, 1));
    const right = left + long;
    const point = (x: number, y: number): string => `${x.toFixed(1)}px ${y}px`;
    field.style.clipPath = `polygon(${point(left + lean / 2, 0)}, ${point(right + lean / 2, 0)}, ${point(right - lean / 2, h)}, ${point(left - lean / 2, h)})`;
    if (marks !== undefined) {
      const [huge, mark] = marks;
      mark.style.transform = `${MIDDLE} scale(${(0.94 + 0.1 * k).toFixed(4)})`;
      huge.style.transform = `${MIDDLE} translateX(${((k - 0.5) * 0.12 * h).toFixed(1)}px)`;
    }
    let at = 0;
    STRIPES.forEach(([wide, gap], i) => {
      at += gap * h;
      this.stripes[i]!.style.transform = `translateX(${(right + at).toFixed(1)}px) skewX(-25deg)`;
      this.stripes[i]!.style.width = `${(wide * h).toFixed(1)}px`;
      this.stripes[i + 2]!.style.transform = `translateX(${(left - at - wide * h).toFixed(1)}px) skewX(-25deg)`;
      this.stripes[i + 2]!.style.width = `${(wide * h).toFixed(1)}px`;
      at += wide * h;
    });
  }
}
