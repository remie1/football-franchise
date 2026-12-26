/**
 * The small pictures of you on the papers, head to waist, in your team's colors. They are painted the same
 * way as you are in the room (scenes/paint.ts), on a graphics context of their own that is let go after.
 */
import { Painter } from "../../scenes/paint.js";
import { clearTrims, coachFile, coachPaints, wearOf, type Colors, type Look } from "../../scenes/you.js";

/** The part of the picture of you from the front that they show: left, top, width, height. */
export const WAIST_UP = [112, 20, 450, 770] as const;
const SHEET = [1344, 1536] as const;

const made = new Map<string, Promise<HTMLCanvasElement>>();
/** One picture is painted at a time: a browser allows only so many graphics contexts. */
let queue: Promise<unknown> = Promise.resolve();

export function portrait(base: string, look: Look, colors: Colors | undefined): Promise<HTMLCanvasElement> {
  const wear = wearOf(coachPaints(look), colors);
  const key = `${base}${coachFile(look)} ${wear === undefined ? "" : `${wear.color} ${wear.second ?? ""}`}`;
  let coming = made.get(key);
  if (coming === undefined) {
    coming = queue.then(() => paint(`${base}${coachFile(look)}`, look, wear));
    queue = coming.catch(() => {});
    coming.catch(() => made.delete(key));
    made.set(key, coming);
  }
  return coming;
}

const canvasOf = (wide: number, high: number): HTMLCanvasElement => Object.assign(document.createElement("canvas"), { width: wide, height: high });

async function paint(src: string, look: Look, wear: ReturnType<typeof wearOf>): Promise<HTMLCanvasElement> {
  const answer = await fetch(src);
  if (!answer.ok) throw new Error(`could not load ${src}`);
  const file = await answer.blob();
  const [x, y, wide, high] = WAIST_UP;
  const out = canvasOf(wide, high);
  const c = out.getContext("2d")!;
  const flat = await createImageBitmap(file, x, y, wide, high);
  c.drawImage(flat, 0, 0);
  flat.close();
  if (wear !== undefined) {
    const painted = await repaint(file, wear);
    if (painted !== null) {
      // The painted picture has no clear parts: the one as it came says where they are.
      c.globalCompositeOperation = "source-in";
      c.drawImage(painted, x, y, wide, high, 0, 0, wide, high);
      c.globalCompositeOperation = "source-over";
    }
  }
  clearTrims(c, look, [x, y, wide, high]);
  return out;
}

/** The whole sheet painted, as an opaque picture; null without WebGL 2, and the picture then stays as it came. */
async function repaint(file: Blob, wear: NonNullable<ReturnType<typeof wearOf>>): Promise<HTMLCanvasElement | null> {
  const gl = canvasOf(1, 1).getContext("webgl2");
  if (gl === null) return null;
  const [wide, high] = SHEET;
  const sheet = await createImageBitmap(file, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const corners = gl.createVertexArray()!;
  const painter = new Painter(gl, corners);
  const into = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, into);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  painter.paint(into, sheet, wide, high, wear);
  sheet.close();
  const frame = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, into, 0);
  const pixels = new Uint8ClampedArray(wide * high * 4);
  gl.readPixels(0, 0, wide, high, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  const out = canvasOf(wide, high);
  out.getContext("2d")!.putImageData(new ImageData(pixels, wide, high), 0, 0);
  painter.free();
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return out;
}
