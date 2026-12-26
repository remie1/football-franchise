/** The stadium's big scoreboard: rows of light bulbs, old-school, and always right. */
import { sheet } from "./paint.js";

/** Letters five bulbs wide and seven high, a column after the other from the left; in each the lowest bit is the bulb on top. */
const LETTERS = new Map(
  ("0 3e5149453e,1 00427f4000,2 4261514946,3 2141454b31,4 1814127f10,5 2745454539,6 3c4a494930,7 0171090503,8 3649494936,9 064949291e,"
    + "A 7e1111117e,B 7f49494936,C 3e41414122,D 7f4141221c,E 7f49494941,F 7f09090901,G 3e4149497a,H 7f0808087f,I 00417f4100,J 2040413f01,"
    + "K 7f08142241,L 7f40404040,M 7f020c027f,N 7f0408107f,O 3e4141413e,P 7f09090906,Q 3e4151215e,R 7f09192946,S 4649494931,T 01017f0101,"
    + "U 3f4040403f,V 1f2040201f,W 3f4038403f,X 6314081463,Y 0708700807,Z 6151494543,: 0036360000,- 0808080808,! 00005f0000,& 3649552250,"
    + ". 0060600000,' 0005030000").split(",").map((g) => [g[0]!, g.slice(2).match(/../g)!.map((column) => Number.parseInt(column, 16))] as const),
);
/** Pixels a bulb; bulbs across and down, and where the big screen starts under the small one with the clock. */
const PITCH = 8;
const WIDE = 170;
const HIGH = 97;
const TOP = 35;
/** How many bulbs a line of the big screen has room for. */
export const ROOM = WIDE - 12;
const wide = (text: string, size: number): number => (text.length * 6 - 1) * size;
/** The largest letters, 1 to 3 bulbs thick, that fit a line. */
export const fits = (text: string, room = ROOM): number => [3, 2].find((size) => wide(text, size) <= room) ?? 1;

export interface Row {
  left?: string;
  right?: string;
  y: number;
  size: number;
}
export interface Sign {
  clock: string;
  rows: readonly Row[];
  /** Bulbs running round the edge. */
  flash?: boolean;
}

export class Bulbs {
  readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private readonly dots: HTMLCanvasElement;
  private readonly on: CanvasRenderingContext2D;
  private readonly glass: CanvasPattern;
  private shows = "";

  constructor() {
    [this.canvas, this.g] = sheet(WIDE * PITCH, HIGH * PITCH);
    [this.dots, this.on] = sheet(WIDE, HIGH);
    const [bulb, g] = sheet(PITCH, PITCH);
    const c = PITCH / 2;
    const round = g.createRadialGradient(c, c, 0.6, c, c, c * 1.04);
    round.addColorStop(0, "#000");
    round.addColorStop(0.7, "rgba(0,0,0,.92)");
    round.addColorStop(1, "transparent");
    g.fillStyle = round;
    g.fillRect(0, 0, PITCH, PITCH);
    this.glass = this.g.createPattern(bulb, "repeat")!;
  }

  /** `from` is how much of the text lies left of `x`: none, half or all of it. */
  private write(text: string, x: number, y: number, size: number, from: number): void {
    let at = Math.round(x - from * wide(text, size));
    for (const letter of text) {
      (LETTERS.get(letter) ?? []).forEach((bits, i) => {
        for (let r = 0; r < 7; r++) if ((bits & (1 << r)) !== 0) this.on.fillRect(at + i * size, y + r * size, size, size);
      });
      at += 6 * size;
    }
  }

  /** Shows the clock on the small screen and the rows on the big one. Says whether anything changed. */
  show(sign: Sign): boolean {
    const shows = JSON.stringify(sign);
    if (shows === this.shows) return false;
    this.shows = shows;
    const { on, g, glass, canvas: { width, height } } = this;
    on.clearRect(0, 0, WIDE, HIGH);
    on.fillStyle = "#fff";
    this.write(sign.clock, 86.5, 8, 2, 0.5);
    if (sign.flash === true) for (let i = 0; i < WIDE; i++) for (const j of [1, 2, HIGH - TOP - 3, HIGH - TOP - 2]) if ((i + j) % 4 < 2) on.fillRect(i, TOP + j, 1, 1);
    for (const { left, right, y, size } of sign.rows) {
      if (left !== undefined) this.write(left, 6, TOP + y, size, 0);
      if (right !== undefined) this.write(right, WIDE - 6, TOP + y, size, 1);
    }
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, width, height);
    g.imageSmoothingEnabled = false;
    g.drawImage(this.dots, 0, 0, width, height);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = "#ffc266";
    g.fillRect(0, 0, width, height);
    g.globalCompositeOperation = "destination-in";
    g.fillStyle = glass;
    g.fillRect(0, 0, width, height);
    // the bulbs that are off
    g.globalCompositeOperation = "destination-over";
    g.globalAlpha = 0.16;
    g.fillRect(0, TOP * PITCH, width, height - TOP * PITCH);
    g.fillRect(49 * PITCH, 3 * PITCH, 75 * PITCH, 23 * PITCH);
    g.globalAlpha = 1;
    return true;
  }
}
