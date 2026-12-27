/** The Stadium's pictures and how they come in. What each of them shows is in their list, `assets/scenes/stadium.json`. */
import { fetchFile, openFilm, playsBigFilms } from "../scenes/plates.js";
import type { Body, Pictures, Skin } from "./look/look.js";
import { checkMovement, type Movement } from "./pose.js";

/** The four files of a body that comes by name: its points and bones, and three pictures of its skin. */
const bodyFiles = (name: string) => ({ body: `${name}.json`, shape: `${name}-shape.webp`, look: `${name}-look.webp`, wear: `${name}-wear.webp` });
export const FILES = {
  photo: "top-row.jpg", smallPhoto: "top-row-small.jpg", sun: "sun.png", crowd: "crowd.png", front: "near-posts.png", turf: "turf.webp",
  movement: "movement.json",
  bodies: { lean: bodyFiles("lean"), big: bodyFiles("big"), official: bodyFiles("official") },
  smallBodies: { lean: bodyFiles("lean-small"), big: bodyFiles("big-small"), official: bodyFiles("official-small") },
  film: "people.mp4", smallFilm: "people-small.mp4",
} as const;
/** What has to be here before the first play; `small` takes the lighter photo and bodies. */
export const firstFiles = (small: boolean): string[] => [
  small ? FILES.smallPhoto : FILES.photo, FILES.sun, FILES.crowd, FILES.front, FILES.turf, FILES.movement,
  ...Object.values(small ? FILES.smallBodies : FILES.bodies).flatMap((files) => Object.values(files)),
];
/** What those weigh, for the bar. */
export const FIRST_BYTES = { full: 11_165_000, small: 4_419_000 } as const;
type Heard = (bytes: number) => void;

/** A file on its way, for whoever comes to ask for it. */
class Sent {
  private got = 0;
  private heard: Heard | undefined;
  readonly file: Promise<Blob>;
  constructor(src: string) {
    this.file = fetchFile(src, (bytes) => {
      this.got += bytes;
      this.heard?.(bytes);
    });
    this.file.catch(() => {});   // whoever asks for it hears of it
  }
  hear(heard: Heard): Promise<Blob> {
    heard(this.got);
    this.heard = heard;
    return this.file;
  }
}
const ahead = new Map<string, Sent>();
/** Sends for the pictures while something else is still on the screen. */
export function sendFor(folder: string, small: boolean): void {
  for (const file of firstFiles(small)) {
    if (!ahead.has(folder + file)) ahead.set(folder + file, new Sent(folder + file));
  }
}
function bring(src: string, heard: Heard): Promise<Blob> {
  const sent = ahead.get(src) ?? new Sent(src);
  ahead.delete(src);
  return sent.hear(heard);
}
const picture = async (src: string, heard: Heard): Promise<ImageBitmap> => createImageBitmap(await bring(src, heard), { premultiplyAlpha: "none", colorSpaceConversion: "none" });

const read = async <T>(src: string, heard: Heard): Promise<T> => JSON.parse(await (await bring(src, heard)).text()) as T;
async function openSkin(folder: string, files: ReturnType<typeof bodyFiles>, heard: Heard): Promise<Skin> {
  const [body, shape, look, wear] = await Promise.all([
    read<Body>(folder + files.body, heard), picture(folder + files.shape, heard), picture(folder + files.look, heard), picture(folder + files.wear, heard),
  ]);
  return { body, shape, look, wear };
}

/** Everything a game is drawn with. `folder` ends in a slash; `small` for a phone, or for "lighter pictures". */
export async function openPictures(folder: string, small: boolean, heard: Heard): Promise<Pictures> {
  const bodies = small ? FILES.smallBodies : FILES.bodies;
  const [photo, sun, crowd, front, turf, movement, lean, big, official] = await Promise.all([
    picture(folder + (small ? FILES.smallPhoto : FILES.photo), heard), picture(folder + FILES.sun, heard), picture(folder + FILES.crowd, heard), picture(folder + FILES.front, heard),
    picture(folder + FILES.turf, heard), read<Movement>(folder + FILES.movement, heard).then(checkMovement),
    openSkin(folder, bodies.lean, heard), openSkin(folder, bodies.big, heard), openSkin(folder, bodies.official, heard),
  ]);
  return { photo, sun, crowd, front, turf, movement, bodies: { lean, big, official } };
}
/** The people in front, who move while the camera is wide. */
export const openPeople = (folder: string, small: boolean): Promise<HTMLVideoElement> =>
  openFilm(fetchFile(folder + (small || !playsBigFilms() ? FILES.smallFilm : FILES.film)));

/** A photo no larger than this graphics card holds. */
export async function fitted(photo: ImageBitmap, most: number): Promise<ImageBitmap> {
  if (photo.width <= most) return photo;
  const smaller = await createImageBitmap(photo, { resizeWidth: most, resizeHeight: Math.round((most * photo.height) / photo.width), resizeQuality: "high" });
  photo.close();
  return smaller;
}
