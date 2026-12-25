/**
 * The buttons over the discs on the table: each goes where its disc goes as the camera moves. The box that
 * holds them is told how large a disc is (`--disc`); a button that is out of sight is `off`; one low on the
 * screen is `above`, so that its name goes over the disc instead of under it; and its name, the button's last
 * child, is moved aside so that it stays on the screen.
 */
import type { Point, Scene } from "./Scene.js";

export interface DiscButton {
  el: HTMLElement;
  at: Point;
}
interface Placed extends DiscButton {
  /** Half the width of its name, measured when the screen was `on` wide. */
  tip: number;
  on: number;
  aside: number;
}

/** How wide a disc is, in 1600ths of the picture. */
const DISC = 60;
/** How near the edge of the screen a name may come. */
const EDGE = 12;

export class Discs {
  private all: Placed[] = [];
  private disc = 0;

  constructor(private readonly scene: Scene, private readonly box: HTMLElement) {
    scene.frames.add(this.follow);
  }

  set(buttons: readonly DiscButton[]): void {
    this.all = buttons.map((b) => ({ ...b, tip: 0, on: 0, aside: 0 }));
  }

  free(): void {
    this.scene.frames.delete(this.follow);
  }

  private readonly follow = (): void => {
    const { scene } = this;
    const disc = Math.round((DISC * scene.wide) / 1600);
    if (disc !== this.disc) { this.disc = disc; this.box.style.setProperty("--disc", `${disc}px`); }
    for (const b of this.all) {
      const [x, y] = scene.project(b.at);
      const name = b.el.lastElementChild as HTMLElement | null;
      b.el.classList.toggle("off", x < -16 || x > scene.w + 16 || y < -20 || y > scene.h + 20);
      b.el.classList.toggle("above", y > scene.h * 0.7);
      if (name !== null) {
        if (b.on !== scene.w || b.tip === 0) { b.on = scene.w; b.tip = name.offsetWidth / 2; }
        const aside = Math.round(Math.min(scene.w - b.tip - EDGE, Math.max(b.tip + EDGE, x)) - x);
        if (aside !== b.aside) { b.aside = aside; name.style.marginLeft = `${aside}px`; }
      }
      b.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(0,-50%)`;
    }
  };
}
