/**
 * What is written and drawn on the flat things in the office: marker on the whiteboard, print and pen on
 * the season's page on the desk, and the broadcast on the television. Each draws `notes.ts`'s words on a
 * canvas that the scene lays into the room. On the board and the page, white is what is bare.
 */
import type { TeamLabel } from "@ff/contracts";
import { resultWord, versusWord } from "../shell/words.js";
import { nickname, type AirNotes, type BoardNotes, type SeasonCell } from "./notes.js";

export type Draw = CanvasRenderingContext2D;
/** A team's logo, if it has come in. */
export type Marks = (team: TeamLabel) => CanvasImageSource | undefined;

const INK = { black: "#1d2433", blue: "#1d489c", red: "#b0231c", green: "#1c7446" };
const MARKER = '"Covered By Your Grace", "Segoe Print", cursive';
const PEN = '"Nanum Pen Script", "Segoe Print", cursive';
const TYPE = '"Courier Prime", "Courier New", monospace';
const AIR = '"Barlow Condensed", "Arial Narrow", sans-serif';
/** The fonts the canvases need: they must be there before anything is drawn. */
export const CANVAS_FONTS = [`400 20px ${MARKER}`, `400 20px ${PEN}`, `700 20px ${TYPE}`, `700 20px ${AIR}`, `600 20px ${AIR}`];

export const BOARD_SIZE = [1120, 1300] as const;
export const PAGE_SIZE = [1400, 1085] as const;
export const AIR_SIZE = [1024, 576] as const;

/** The same "random" number between -0.5 and 0.5 for the same `i`, so that nothing jumps when it is drawn again. */
const wild = (i: number): number => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5; return x - Math.floor(x) - 0.5; };
function bare(c: Draw, [w, h]: readonly [number, number]): void {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = "#fff";
  c.fillRect(0, 0, w, h);
  c.textBaseline = "alphabetic";
  c.lineCap = c.lineJoin = "round";
}
function line(c: Draw, ...points: [number, number][]): void {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.stroke();
}
function curve(c: Draw, from: [number, number], a: [number, number], b: [number, number], to: [number, number]): void {
  c.beginPath();
  c.moveTo(...from);
  c.bezierCurveTo(...a, ...b, ...to);
  c.stroke();
}
/** A word by hand: never quite level, never wider than `most`, around `x`. */
function word(c: Draw, text: string, x: number, y: number, size: number, { color = INK.black, font = MARKER, tilt = 0, most = 9999 }: { color?: string; font?: string; tilt?: number; most?: number } = {}): number {
  c.save();
  c.font = `400 ${size}px ${font}`;
  const wide = c.measureText(text).width;
  const k = Math.min(1, most / Math.max(1, wide));
  c.translate(x, y);
  c.rotate(tilt);
  c.scale(k, 1);
  c.fillStyle = color;
  c.textAlign = "center";
  c.fillText(text, 0, 0);
  c.restore();
  return wide * k;
}

/** The whiteboard: the next opponent in marker, with their logo on a magnet. */
export function drawBoard(c: Draw, notes: BoardNotes, marks: Marks): void {
  const [W, H] = BOARD_SIZE;
  const mid = W / 2;
  bare(c, BOARD_SIZE);
  const wide = word(c, notes.heading, mid, 178, 168, { color: INK.blue, tilt: -0.012, most: W - 140 });
  c.strokeStyle = INK.blue;
  c.lineWidth = 10;
  curve(c, [mid - wide / 2, 216], [mid - wide * 0.2, 200], [mid + wide * 0.2, 226], [mid + wide / 2 + 6, 206]);
  const mark = notes.opponent && marks(notes.opponent);
  if (mark !== undefined) {
    const size = 470;
    c.save();
    c.shadowColor = "rgba(30,34,44,.42)";
    c.shadowBlur = 16;
    c.shadowOffsetX = 5;
    c.shadowOffsetY = 11;
    c.translate(mid, 482);
    c.rotate(-0.025);
    c.drawImage(mark, -size / 2, -size / 2, size, size);
    c.restore();
  }
  word(c, `${notes.where} ${notes.city}`.trim(), mid, 874, 190, { tilt: 0.008, most: W - 90 });
  notes.lines.slice(0, 2).forEach((l, i) => word(c, l.text, mid, 1022 + i * 138, 118, { color: { plain: INK.black, good: INK.green, bad: INK.red }[l.tone], tilt: -0.01 + i * 0.016, most: W - 110 }));
  if (notes.lines.length < 2) play(c, mid - 250, notes.lines.length === 1 ? 1176 : 1090);
  // Dry marker: light streaks where the board shows through.
  c.save();
  c.strokeStyle = "#fff";
  for (let i = 0; i < 150; i++) {
    const n = 30 + 110 * (wild(i * 3.1) + 0.5);
    const x = (wild(i) + 0.5) * W;
    const y = (wild(i * 1.7 + 5) + 0.5) * H;
    c.globalAlpha = 0.14 + 0.2 * (wild(i * 2.3) + 0.5);
    c.lineWidth = 1.5 + 2.6 * (wild(i * 5.3) + 0.5);
    if (Math.hypot(x - mid, y - 482) > 300) line(c, [x, y], [x + n, y + n * (0.12 + wild(i) * 0.3)]);
  }
  c.restore();
}
/** A run to the right, as every coach draws it: five linemen, the back, and an arrow. */
function play(c: Draw, x: number, y: number): void {
  c.strokeStyle = INK.black;
  c.lineWidth = 9;
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    c.ellipse(x + i * 84, y + wild(i) * 8, 30, 29, 0, 0.4, 7);
    c.stroke();
  }
  c.beginPath();
  c.ellipse(x + 168, y + 104, 30, 29, 0, 0.4, 7);
  c.stroke();
  c.strokeStyle = INK.red;
  curve(c, [x + 206, y + 96], [x + 330, y + 92], [x + 430, y + 60], [x + 470, y - 74]);
  line(c, [x + 440, y - 44], [x + 472, y - 80], [x + 494, y - 36]);
}

/** The season on one page: a square for every week, the opponent's logo in it, and the result in pen. */
export function drawSeason(c: Draw, season: string, weeks: readonly SeasonCell[], rounds: readonly SeasonCell[], marks: Marks): void {
  const [W, H] = PAGE_SIZE;
  const across = 6;
  const left = 24;
  const top = 118;
  const wide = (W - left * 2) / across;
  const tall = (H - top - 14) / 4;
  bare(c, PAGE_SIZE);
  c.fillStyle = "#39322c";
  c.textAlign = "center";
  c.font = `700 84px ${TYPE}`;
  c.fillText(season, W / 2, 84);
  const square = (cell: SeasonCell, i: number): void => {
    const x = left + wide * (i % across);
    const y = top + tall * Math.floor(i / across);
    c.strokeStyle = "#857a6b";
    c.lineWidth = 4;
    c.strokeRect(x, y, wide, tall);
    c.fillStyle = "#39322c";
    c.textAlign = "left";
    c.font = `700 44px ${TYPE}`;
    c.fillText(cell.label, x + 12, y + 42);
    const { row } = cell;
    if (cell.bye) {
      c.textAlign = "center";
      c.font = `700 60px ${TYPE}`;
      c.fillStyle = "#6d6357";
      c.fillText("BYE", x + wide / 2, y + tall / 2 + 26);
    }
    if (row === undefined) return;
    c.textAlign = "right";
    c.font = `700 40px ${TYPE}`;
    c.fillText(versusWord(row), x + wide - 12, y + 40);
    const mark = marks(row.opponent);
    const size = row.result === undefined ? 156 : 134;
    if (mark !== undefined) c.drawImage(mark, x + (wide - size) / 2, y + (row.result === undefined ? 52 : 32), size, size);
    if (row.result !== undefined) word(c, resultWord(row), x + wide / 2, y + tall - 14, 76, { color: row.result.outcome === "LOSS" ? "#a5281f" : "#20407f", font: PEN, tilt: wild(i) * 0.06, most: wide - 18 });
    if (!cell.next) return;
    c.strokeStyle = "#a02c23";
    c.lineWidth = 11;
    c.beginPath();
    c.ellipse(x + wide / 2, y + tall / 2, wide / 2 + 2, tall / 2 + 1, -0.04, 0.25, 6.7);
    c.stroke();
  };
  weeks.forEach(square);
  rounds.forEach((cell, i) => square(cell, across * 3 + 1 + i));
  // The leather corners cover the page.
  c.fillStyle = "#fff";
  for (const corner of [[[0, 0.79], [0, 1], [0.135, 1]], [[1, 0.83], [1, 1], [0.9, 1]]]) {
    c.beginPath();
    for (const [u, v] of corner) c.lineTo(u! * W, v! * H);
    c.fill();
  }
}

/**
 * The television's words: the score or the coming game, and the standings going by. `t` is in seconds.
 * With `moving`, a picture goes under this page, so its place is left clear.
 */
export function drawAir(c: Draw, notes: AirNotes, marks: Marks, moving: boolean, t: number): void {
  const [W, H] = AIR_SIZE;
  c.textBaseline = "alphabetic";
  c.fillStyle = "#0b0e0d";
  if (moving) c.clearRect(0, 0, W, H);
  else c.fillRect(0, 0, W, H);
  c.fillRect(0, H - 214, W, 214);
  c.textAlign = "center";
  c.fillStyle = "#f2f5f3";
  if (notes.game === undefined) {
    c.font = `700 78px ${AIR}`;
    c.fillText(notes.tag.toUpperCase(), W / 2, H - 112, W - 80);
  } else {
    const { away, home, winner } = notes.game;
    c.font = `700 38px ${AIR}`;
    c.fillText(notes.tag.toUpperCase(), W / 2, H - 116, 190);
    const side = (s: typeof away, x: number, dir: 1 | -1, won: boolean): void => {
      const mark = marks(s.team);
      if (mark !== undefined) c.drawImage(mark, x + (dir === 1 ? 0 : -124), H - 204, 124, 124);
      c.textAlign = dir === 1 ? "left" : "right";
      c.fillStyle = "#f2f5f3";
      if (s.score === undefined) {
        c.font = `700 62px ${AIR}`;
        c.fillText(nickname(s.team).toUpperCase(), x + dir * 138, H - 118, 250);
        return;
      }
      c.fillStyle = won ? "#22e584" : "#f2f5f3";
      c.font = `700 128px ${AIR}`;
      c.fillText(String(s.score), x + dir * 142, H - 98, 200);
    };
    side(away, 22, 1, winner === "away");
    side(home, W - 22, -1, winner === "home");
  }
  c.fillStyle = "#141a18";
  c.fillRect(0, H - 66, W, 66);
  c.textAlign = "left";
  c.fillStyle = "#c9d2cd";
  c.font = `600 38px ${AIR}`;
  const tape = `${notes.crawl}        `;
  const wide = Math.max(1, c.measureText(tape).width);
  if (notes.crawl !== "") for (let x = -((t * 62) % wide); x < W; x += wide) c.fillText(tape, x, H - 21);
}
