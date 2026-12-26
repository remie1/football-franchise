/** A place whose pictures wear the team's color and signs: each goes through the painter on its way to the graphics card. */
import { Painter, type Dress } from "./paint.js";
import type { Projector } from "./plates.js";
import { Scene, type SceneOptions } from "./Scene.js";

export abstract class DressedScene extends Scene implements Projector {
  protected readonly painter: Painter;

  constructor(canvas: HTMLCanvasElement, options: SceneOptions = {}) {
    super(canvas, options);
    this.painter = new Painter(this.gl, this.corners);
  }

  /** Put a picture in a texture, painted if it is to be. */
  override fill(texture: WebGLTexture, src: TexImageSource, wear?: Dress): WebGLTexture {
    if (wear === undefined) return super.fill(texture, src);
    // A film's own size is not the size it is shown at.
    const [wide, high] = "videoWidth" in src ? [src.videoWidth, src.videoHeight] : [(src as ImageBitmap).width, (src as ImageBitmap).height];
    this.painter.paint(texture, src, wide, high, wear);
    return this.smooth(texture);
  }
  /** A new texture of a picture, which is closed. */
  protected made(picture: ImageBitmap, wear?: Dress): WebGLTexture {
    const texture = this.fill(this.gl.createTexture()!, picture, wear);
    picture.close();
    return texture;
  }
}
