/**
 * The pictures of a room and of what is outside its window: how they come in, fade from one light to
 * the next, and start to move (a looping film laid over its own still picture).
 */

import type { Dress } from "./paint.js";

/** Fetch a file, telling `heard` how many bytes have come. */
export async function fetchFile(src: string, heard?: (bytes: number) => void): Promise<Blob> {
  const r = await fetch(src);
  const type = r.headers.get("content-type") ?? "";
  if (!r.ok || type.startsWith("text/html")) throw new Error(`could not load ${src}`);   // a dev server answers a missing file with the page itself
  if (heard === undefined || r.body === null) return r.blob();
  const parts: BlobPart[] = [];
  const reader = r.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return new Blob(parts, { type });
    parts.push(value as BlobPart);
    heard(value.length);
  }
}

/** Something that shows: a light of the room, or the view outside. */
export interface Plate {
  play?(): void;
  rest?(): void;
  step?(dt: number): void;
  free(): void;
}

/** A picture that can fade into another: the one showing, the one coming, and how far along the change is. */
export class Fader<K extends string, P extends Plate> {
  now: P | null = null;
  next: P | null = null;
  /** How far `now` has faded into `next`, 0 to 1. */
  t = 0;
  private want: K | null = null;
  private readonly made = new Map<K, Promise<P>>();
  /** Plates that were made before a `renew`, to be freed once they are off the screen. */
  private readonly past = new Set<P>();

  /** `few` lets go of the pictures that are not showing, for a phone's small memory. */
  constructor(private readonly make: (key: K) => Promise<P>, private readonly few: boolean) {}

  async show(key: K, cut: boolean): Promise<void> {
    if (key === this.want) return;
    this.want = key;
    let making = this.made.get(key);
    if (making === undefined) this.made.set(key, (making = this.make(key)));
    let plate: P;
    try { plate = await making; } catch (e) {
      if (this.made.get(key) === making) {
        this.made.delete(key);
        if (this.want === key) this.want = null;
      }
      throw e;
    }
    // Something else is wanted by now, or this one is out of date.
    if (this.want !== key || this.made.get(key) !== making) { this.sweep(); return; }
    plate.play?.();
    const were = [this.now, this.next];
    if (cut || this.now === null) {
      this.now = this.next = plate;
      this.t = 0;
    } else {
      if (this.next !== this.now && this.t > 0.5) this.now = this.next;
      this.next = plate;
      this.t = 0;
    }
    // One that dropped out of the change, half-way or not, stops its film.
    for (const p of were) if (p !== this.now && p !== this.next) p?.rest?.();
    this.sweep();
  }

  /** Make what shows again and fade into it; everything made before is let go. */
  async renew(cut: boolean): Promise<void> {
    const key = this.want;
    for (const making of this.made.values()) void making.then((p) => { this.past.add(p); this.sweep(); }, () => {});
    this.made.clear();
    this.want = null;
    if (key !== null) await this.show(key, cut);
  }

  step(dt: number, seconds: number): void {
    if (this.now === null || this.next === null) return;
    if (this.next !== this.now) {
      this.t = Math.min(1, this.t + dt / seconds);
      if (this.t >= 1) { this.now.rest?.(); this.now = this.next; this.t = 0; this.sweep(); }
    }
    this.now.step?.(dt);
    if (this.next !== this.now) this.next.step?.(dt);
  }

  private sweep(): void {
    for (const p of this.past) {
      if (p === this.now || p === this.next) continue;
      this.past.delete(p);
      p.free();
    }
    if (!this.few) return;
    for (const [key, making] of this.made) {
      if (key === this.want) continue;
      void making.then((p) => {
        if (this.want === key || p === this.now || p === this.next || this.made.get(key) !== making) return;
        this.made.delete(key);
        p.free();
      }, () => {});
    }
  }

  free(): void {
    for (const making of this.made.values()) void making.then((p) => p.free(), () => {});
    this.made.clear();
    this.now = this.next = null;
    this.sweep();
  }
}

/** What a film needs of the scene that shows it. */
export interface Projector {
  readonly gl: WebGL2RenderingContext;
  /** Something covers the room, so no film may run. */
  readonly covered: boolean;
  film(src: string): Promise<HTMLVideoElement>;
  fill(texture: WebGLTexture, src: TexImageSource, wear?: Dress): WebGLTexture;
}

/** What is seen through the window: a still picture and, once it is ready to play, its film on top. */
export class View implements Plate {
  readonly still: WebGLTexture;
  moving: WebGLTexture | null = null;
  /** How much of the film shows, 0 to 1. */
  mix = 0;
  wide: number;
  private video: HTMLVideoElement | null = null;
  private on = false;
  private asked = false;
  private gone = false;
  private due = false;
  private last = -1;

  /** `wear` stays with the view for its film too, so one that is fading out keeps its color; a film laid out otherwise has `filmWear`. */
  constructor(private readonly scene: Projector, still: ImageBitmap, private readonly loop: string | undefined, wear?: Dress, private readonly filmWear: Dress | undefined = wear) {
    this.still = scene.fill(scene.gl.createTexture()!, still, wear);
    this.wide = still.width;
    still.close();
  }

  play(): void {
    this.on = true;
    if (this.video !== null) { this.heed(); return; }
    if (this.loop === undefined || this.asked) return;
    this.asked = true;
    this.scene.film(this.loop).then((v) => {
      if (this.gone) { stopFilm(v); return; }
      this.video = v;
      if ("requestVideoFrameCallback" in v) {
        const heard = () => { this.due = true; v.requestVideoFrameCallback(heard); };
        v.requestVideoFrameCallback(heard);
      }
      this.heed();
    }, () => { this.asked = false; });
  }

  /** Run the film if this view is showing and nothing covers the room; hold it while something does. */
  heed(): void {
    if (this.video === null) return;
    if (this.scene.covered) this.video.pause();
    else if (this.on) void this.video.play().catch(() => {});
  }

  rest(): void {
    this.on = false;
    this.video?.pause();
  }

  step(dt: number): void {
    const v = this.video;
    if (v !== null && !("requestVideoFrameCallback" in v) && (v as HTMLVideoElement).currentTime !== this.last) {
      this.last = (v as HTMLVideoElement).currentTime;
      this.due = true;
    }
    if (v !== null && this.due && v.readyState >= 2) {
      this.due = false;
      this.moving = this.scene.fill(this.moving ?? this.scene.gl.createTexture()!, v, this.filmWear);
      this.wide = v.videoWidth;
    }
    if (this.moving !== null) this.mix = Math.min(1, this.mix + dt / 1.2);
  }

  free(): void {
    this.gone = true;
    this.scene.gl.deleteTexture(this.still);
    if (this.moving !== null) this.scene.gl.deleteTexture(this.moving);
    if (this.video !== null) stopFilm(this.video);
  }
}

/** Whether this browser plays the big films, which are AV1. The small ones are H.264, for everybody. */
export const playsBigFilms = (): boolean => document.createElement("video").canPlayType('video/mp4; codecs="av01.0.12M.08"') === "probably";
/** A looping film played from memory. Muted, so that a page may start it by itself. */
export async function openFilm(file: Promise<Blob>): Promise<HTMLVideoElement> {
  const v = document.createElement("video");
  v.muted = v.loop = v.playsInline = true;
  v.preload = "auto";
  v.src = URL.createObjectURL(await file);
  return v;
}
export function stopFilm(v: HTMLVideoElement): void {
  const src = v.src;
  v.pause();
  v.removeAttribute("src");
  v.load();
  URL.revokeObjectURL(src);
}
