/**
 * Game day on the screen: which play is on and how far, at the player's pace; the camera in his hand; the names over the men.
 * The words around the picture are the screen's own (shell/Stadium.tsx), which hears of every change (`listen`).
 */
import type { GameMan, GamePlay, GameScore, GameView, PlayerId } from "@ff/contracts";
import { stopFilm } from "../scenes/plates.js";
import { markUrl } from "../scenes/marks.js";
import { Again } from "./again.js";
import { fitted, openPeople, openPictures } from "./files.js";
import type { Shown } from "./look/camera.js";
import { Look } from "./look/look.js";
import { lettersReady, type Picture } from "./look/paint.js";
import { Show, TELLS } from "./look/show.js";
import { SEAT } from "./look/stadium.js";
import { clamp, ease } from "./math.js";
import { Pace } from "./pace.js";
import type { Moment } from "./play.js";
import type { Movement } from "./pose.js";
import { ballAt, namesAt, type Reel } from "./reel.js";
import { startReels, type Reels } from "./reels.js";
import type { Rig, Rigs } from "./skeleton.js";
import { PIECE, Tags } from "./tags.js";
import { Teller } from "./tell.js";
import { Wipe } from "./wipe.js";
import { COVERS } from "./wipeClock.js";

/** The big scoreboard before the first play; the call, before the snap; the play; what came of it; the last moment before the next; the play once more; the game is over. */
export type Phase = "OPENING" | "BEFORE" | "LIVE" | "AFTER" | "CUT" | "REPLAY" | "OVER";
export interface DayNow {
  /** Which play is on, from 0; as many as there are once the game is over. */
  n: number;
  /** An earlier play is being shown again: the game itself stands further on. */
  back: boolean;
  /** Of how many plays the game itself has said how they ended. */
  told: number;
  phase: Phase;
  score: GameScore;
  /** Seconds left in the quarter. */
  seconds: number;
  playing: boolean;
  slow: boolean;
  /** The TV camera stays close to the ball. */
  close: boolean;
  /** It goes from one big play to the next. */
  big: boolean;
  names: boolean;
  /** The camera is in the player's hand. */
  held: boolean;
  /** The next play is still being made. */
  waiting: boolean;
  /** The play's own clock, for the line under the picture: from when to when, and what has happened on the way so far. */
  line: { from: number; to: number; moments: readonly Moment[] } | undefined;
}
export interface DayOptions {
  /** For a phone, or "lighter pictures": a smaller photo and fewer pixels. */
  small: boolean;
}

/** The most pixels a frame has, and how far that goes down on a slow machine. */
const MOST = { full: 3_700_000, small: 1_900_000 } as const;
const LEAST_SHARE = 0.45;
/** How long one play takes to come out of the one before, in seconds. */
const FADES = 0.45;
const SLOW = 0.3;
/** Running it again starts so long before the snap. */
const AGAIN = -1.5;

export class GameDay {
  now: DayNow = {
    n: 0, back: false, told: 0, phase: "OPENING", score: { away: 0, home: 0 }, seconds: 900, playing: false, slow: false, close: false, big: false, names: true, held: false, waiting: true, line: undefined,
  };
  /** Told the play's own clock on every frame. */
  onTime: ((t: number) => void) | undefined;
  /** A press on the picture that was no drag. */
  onTap: ((touch: boolean) => void) | undefined;
  /** The graphics card has taken the picture away. */
  onLost: (() => void) | undefined;
  private readonly canvas = document.createElement("canvas");
  /** What lies over the picture: the ball's trail, and the names. */
  private readonly trail = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  private readonly names = document.createElement("div");
  private readonly wipe = new Wipe();
  private readonly replaying = new Again(this.wipe, {
    looks: (view) => { if (view !== undefined) this.fade = 0; this.show!.replay(view); },
    cuts: () => this.cut(),
    goesOn: () => { void this.put(this.pace.next); return this.settled(); },
  });
  private readonly listeners = new Set<() => void>();
  private look: Look | undefined;
  private show: Show | undefined;
  private reels: Reels | undefined;
  private tags: Tags | undefined;
  private view: GameView | undefined;
  private people: HTMLVideoElement | undefined;
  private peopleDue = false;
  private reel: Reel | undefined;
  private pace = new Pace([]);
  /** How far into the play on the screen it has been. */
  private far = 0;
  private t = 0;
  private fade = 0;
  /** Counts what was asked for, so that only the last of it comes; `here` is the count of what has come. */
  private asked = 0;
  private here = 0;
  /** The bringing of the play asked for last. */
  private latest: Promise<void> = Promise.resolve();
  private gone = false;
  private frame = 0;
  private was = 0;
  /** Pixels of the picture for each of the page's, and how much of the most this machine keeps up with. */
  private fine = 1;
  private share = 1;
  private counted = 0;
  private spent = 0;
  private readonly watcher: ResizeObserver;
  private readonly off = new AbortController();

  /** Puts its picture into `box`, which it fills. */
  constructor(box: HTMLElement, private readonly folder: string, private readonly options: DayOptions) {
    this.trail.setAttribute("class", "ball-trail");
    this.names.className = "name-tags";
    for (const layer of [this.canvas, this.trail, this.names, this.wipe.box]) {
      layer.setAttribute("aria-hidden", "true");
      box.append(layer);
    }
    this.watcher = new ResizeObserver(() => this.size());
    this.watcher.observe(this.canvas);
    this.canvas.addEventListener("webglcontextlost", () => { if (!this.gone) this.onLost?.(); }, { signal: this.off.signal });
    this.hands();
  }

  /** Big plays are shown again. */
  set replays(on: boolean) {
    this.replaying.wanted = on;
  }
  /** Less motion: nothing sweeps across the picture. */
  set calm(on: boolean) {
    this.wipe.calm = on;
  }

  // ---- opening

  /** Brings the pictures. Throws where the Stadium cannot be drawn. */
  async open(heard: (bytes: number) => void): Promise<void> {
    const probe = document.createElement("canvas").getContext("webgl2");
    if (probe === null) throw new Error("this browser cannot draw the Stadium");
    const most = probe.getParameter(probe.MAX_TEXTURE_SIZE) as number;
    probe.getExtension("WEBGL_lose_context")?.loseContext();
    const [pictures] = await Promise.all([openPictures(this.folder, this.options.small, heard), lettersReady()]);
    pictures.photo = await fitted(pictures.photo, most);
    if (this.gone) return;
    this.size();
    this.look = new Look(this.canvas, pictures);
    const { photo, sun, crowd, front, turf, turfHeight, above, bodies, movement } = pictures;
    const rig = ({ bones, touches, girth }: Rig): Rig => ({ bones, touches, girth });
    this.moves = { rigs: { lean: rig(bodies.lean.body), big: rig(bodies.big.body), official: rig(bodies.official.body) }, movement };
    // the card has them now
    for (const picture of [photo, sun, crowd, front, turf, turfHeight, above, ...Object.values(bodies).flatMap(({ shape, look, wear }) => [shape, look, wear])]) picture.close();
    openPeople(this.folder, this.options.small).then((film) => this.walks(film), () => {});   // without it the people in front stand still
  }
  /** What the worker needs to move the men: the bones of their bodies and how they move. */
  private moves: { rigs: Rigs; movement: Movement } | undefined;
  private walks(film: HTMLVideoElement): void {
    if (this.gone) { stopFilm(film); return; }
    this.people = film;
    if (!("requestVideoFrameCallback" in film)) return;
    const heard = (): void => { this.peopleDue = true; film.requestVideoFrameCallback(heard); };
    film.requestVideoFrameCallback(heard);
  }

  /** Puts a game on from play `n`: the first with the big scoreboard before it, one past the last is the final score. */
  async begin(view: GameView, n: number): Promise<void> {
    const side = async (team: GameView["game"]["home"]): Promise<{ team: typeof team; mark: Picture | undefined }> => {
      const url = markUrl(team);
      const mark = url === undefined ? undefined : await fetch(url).then((r) => r.blob()).then((b) => createImageBitmap(b)).catch(() => undefined);
      return { team, mark };
    };
    const [home, away] = await Promise.all([side(view.game.home), side(view.game.away)]);
    if (this.gone || this.look === undefined) return;
    this.view = view;
    this.pace = new Pace(view.plays);
    const teller = new Teller(view);
    const men = new Map<PlayerId, GameMan>(view.men.map((m) => [m.player, m]));
    this.show = new Show(this.look, view, home, away);
    this.show.closeUp = this.now.close;
    this.reels = startReels(view, this.moves!.rigs, this.moves!.movement);
    this.tags = new Tags(this.names, this.trail, men, (id) => teller.name(id), view.game.home.team);
    this.wipe.teams(view.game);
    await this.put(n, n === 0);
    if (this.gone) return;
    this.was = performance.now();
    this.frame = requestAnimationFrame((time) => this.turns(time));
  }

  // ---- what is on

  listen = (heard: () => void): (() => void) => {
    this.listeners.add(heard);
    return () => { this.listeners.delete(heard); };
  };
  /** Says what is new, if anything is. */
  private say(change: Partial<DayNow>): void {
    const next = { ...this.now, ...change };
    if ((Object.keys(next) as (keyof DayNow)[]).every((k) => next[k] === this.now[k])) return;
    this.now = next;
    for (const heard of [...this.listeners]) heard();
  }
  private get plays(): readonly GamePlay[] {
    return this.view?.plays ?? [];
  }
  private phase(): Phase {
    const { reel, t, show } = this;
    if (reel === undefined || show === undefined) return "OPENING";
    if (this.replaying.on) return "REPLAY";
    if (t < reel.from) return "OPENING";
    if (t < -0.25) return "BEFORE";
    if (t < reel.end + TELLS) return "LIVE";
    return this.now.playing && t > reel.to - 0.35 ? "CUT" : "AFTER";
  }
  /** Tells what the picture shows now. */
  private report(): void {
    const { reel, now, pace } = this;
    if (now.phase === "OVER" || reel === undefined) return;
    const { score, seconds } = this.show!.situation(this.t);
    const same = score.away === now.score.away && score.home === now.score.home;
    // what is still to come in a play stays off the line until it has been seen
    this.far = Math.max(this.far, this.t);
    const seen = now.back ? reel.moments : reel.moments.filter((m) => m.t <= this.far);
    const line = seen.length === now.line?.moments.length ? now.line : { from: reel.from, to: reel.to, moments: seen };
    const phase = this.phase();
    if (phase === "AFTER" || phase === "CUT") pace.tells();
    this.say({ phase, seconds, held: this.show!.held, line, told: pace.told, ...(same ? {} : { score }) });
  }

  /** Puts a play on as soon as it is made; the one before stands still until then. */
  private put(n: number, opens = false): Promise<void> {
    const ask = ++this.asked;
    return (this.latest = this.brings(n, ask, opens).finally(() => { if (ask === this.asked) this.here = ask; }));
  }
  /** A play has been asked for and is not on yet. */
  private get coming(): boolean {
    return this.here !== this.asked;
  }
  /** Settles when the play asked for last is on, whoever asked. */
  private async settled(): Promise<void> {
    let last: Promise<void>;
    do {
      last = this.latest;
      await last;
    } while (last !== this.latest);
  }
  private async brings(n: number, ask: number, opens: boolean): Promise<void> {
    if (!this.wipe.covers) this.wipe.off();
    const film = this.plays[n];
    if (film === undefined) { this.finish(); return; }
    // the hand gives the camera back for the next play
    this.show!.tv();
    const late = setTimeout(() => { if (ask === this.asked) this.say({ waiting: true }); }, 120);
    let reel: Reel;
    try { reel = await this.reels!.get(n); } catch (e) {
      clearTimeout(late);
      if (ask !== this.asked || this.gone) return;
      console.warn(`Play ${n} could not be shown, so the game goes on without it.`, e);
      return this.put(n + 1);
    }
    clearTimeout(late);
    if (ask !== this.asked || this.gone) return;
    // under a wipe that covers everything the picture just changes
    if (this.wipe.covers) this.fade = 0;
    else if (this.reel !== undefined || this.now.phase === "OVER") this.cut();
    this.replaying.end();
    this.reel = reel;
    this.show!.load(film, reel, opens);
    this.far = this.t = this.show!.from;
    const { pace } = this;
    pace.put(n);
    this.say({ n, back: pace.back, told: pace.told, phase: opens ? "OPENING" : "BEFORE", waiting: false, line: undefined });
    this.report();
    // the next two are made while this one runs
    for (const next of [pace.next, pace.next + 1]) if (next < this.plays.length) void this.reels!.get(next).catch(() => {});
  }

  /** The next picture comes out of the one there is. */
  private cut(): void {
    this.look!.hold();
    this.fade = 1;
  }

  /** Any play by its number. One before where the game stands is a look back. */
  go(n: number): void {
    this.say({ playing: true });
    void this.put(clamp(n, 0, this.plays.length));
  }
  /** The whole game from its beginning. */
  start(): void {
    this.pace.start();
    this.replaying.forget();
    this.say({ playing: true });
    void this.put(0, true);
  }
  /** One play on; from the big scoreboard to the first one, and from a look back to the game again. */
  next(): void {
    if (this.now.phase === "OPENING") this.seek(this.reel?.from ?? 0, true);
    else if (this.now.phase !== "OVER") this.go(this.pace.next);
  }
  /** On to the next drive: to the kick that starts it, if one does. */
  nextDrive(): void {
    if (this.now.phase !== "OVER") this.go(this.pace.nextDrive);
  }
  /** The one before. */
  before(): void {
    this.go(this.now.n - 1);
  }
  /** The final score. */
  finish(): void {
    this.here = ++this.asked;
    if (!this.wipe.covers) this.wipe.off();
    this.replaying.end();
    const { plays, view, show } = this;
    if (view === undefined || show === undefined || this.now.phase === "OVER") return;
    const last = plays.at(-1);
    const score = last?.end.score ?? { away: 0, home: 0 };
    if (this.wipe.covers) this.fade = 0;
    else if (this.reel !== undefined) this.cut();
    show.tv();
    show.close(score, (last?.start.period ?? 4) > 4);
    this.reel = undefined;
    this.pace.finish();
    this.t = 0;
    this.tags?.draw([], [], 1, 1, 0);
    this.tags?.trail([]);
    this.say({ n: plays.length, back: false, told: plays.length, phase: "OVER", score, seconds: 0, playing: true, waiting: false, line: undefined, held: false });
  }

  // ---- the buttons

  run(on = !this.now.playing): void {
    this.say({ playing: on });
  }
  /** To a moment of this play, standing still there. */
  seek(t: number, on = false): void {
    if (this.reel === undefined) return;
    // what was on its way does not come after all: the player wants this play
    if (this.coming) { this.here = ++this.asked; this.say({ waiting: false }); }
    this.replaying.end();
    this.wipe.off();
    this.t = clamp(t, this.reel.from, this.reel.to);
    this.say({ playing: on });
    this.report();
  }
  /** The play once more, from just before the snap; from the beginning if that is already near. */
  again(): void {
    if (this.reel === undefined) return;
    this.show!.tv();
    this.seek(this.atStart ? this.reel.from : AGAIN, true);
  }
  /** The play has only just come on. */
  get atStart(): boolean {
    return !this.replaying.on && this.t < AGAIN + 0.5;
  }
  slower(on = !this.now.slow): void {
    this.say({ slow: on });
  }
  closer(on = !this.now.close): void {
    if (this.show !== undefined) this.show.closeUp = on;
    this.say({ close: on });
  }
  bigger(on = !this.now.big): void {
    this.pace.big = on;
    this.say({ big: on });
  }
  naming(on = !this.now.names): void {
    this.say({ names: on });
  }
  /** Gives the camera back to TV. */
  tv(): void {
    this.show?.tv();
    this.say({ held: false });
  }

  // ---- the clock

  /** As fine as the screen, but no finer than this machine keeps up with. */
  private size(): void {
    const { canvas } = this;
    const [w, h] = [Math.max(1, canvas.clientWidth), Math.max(1, canvas.clientHeight)];
    const fine = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt((this.options.small ? MOST.small : MOST.full) / (w * h))) * this.share;
    const [W, H] = [Math.max(2, Math.round(w * fine)), Math.max(2, Math.round(h * fine))];
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    this.fine = W / w;
  }
  private keepsUp(dt: number): void {
    // a page that was away for a while is not slow
    if (dt > 0.6) return;
    this.counted++;
    this.spent += Math.min(dt, 0.2);
    if (this.counted < 50) return;
    const mean = this.spent / this.counted;
    this.counted = this.spent = 0;
    if (mean <= 0.027 || this.share <= LEAST_SHARE) return;
    this.share *= 0.82;
    this.size();
  }
  private turns(time: number): void {
    if (this.gone) return;
    this.frame = requestAnimationFrame((next) => this.turns(next));
    const past = (time - this.was) / 1000;
    this.was = time;
    this.keepsUp(past);
    this.step(clamp(past, 0, 0.1), time / 1000);
  }
  /** Moves everything on by `dt` seconds and draws it. */
  step(dt: number, time: number): void {
    const { now, show } = this;
    if (show === undefined) return;
    // once the game is over nothing stands still any more
    const run = now.playing || now.phase === "OVER" ? dt : 0;
    if (this.replaying.on) this.replaying.runs(run, this.coming);
    else this.goes(run);
    this.wipe.draw(run);
    this.t = this.replaying.t ?? this.t;
    this.fade = Math.max(0, this.fade - dt / FADES);
    this.moveFront();
    const shown = show.draw(this.t, time - this.replaying.behind, dt, ease(this.fade));
    this.report();
    if (shown !== undefined && this.reel !== undefined) this.label(shown);
    this.onTime?.(this.t);
  }
  /** The play runs on; at its end it is shown again if it is one for that, and then the next one comes. */
  private goes(dt: number): void {
    const { reel, now } = this;
    const speed = now.slow && now.phase !== "OVER" ? SLOW : 1;
    this.t += dt * speed;
    if (reel === undefined) return;
    const film = this.plays[now.n];
    // the band needs the same time on the page however slowly the play runs
    if (film !== undefined && now.playing && !now.back && !this.coming && this.t >= reel.to - COVERS * speed) this.replaying.due(now.n, film, reel, this.view!.game);
    if (this.t < reel.to) return;
    this.t = reel.to;
    if (now.playing && !this.coming && !this.wipe.on) void this.put(this.pace.next);
  }

  /** The people in front move by a film, which shows only while the camera is wide. */
  private moveFront(): void {
    const { people, look, show } = this;
    if (people === undefined || look === undefined || people.readyState < 2) return;
    const wide = (show?.shown?.lens ?? 0) / this.canvas.width < (SEAT.lens / SEAT.size[0]) * 1.12;
    if (!wide) { if (!people.paused) people.pause(); return; }
    if (people.paused) void people.play().catch(() => {});
    if (!this.peopleDue && "requestVideoFrameCallback" in people) return;
    this.peopleDue = false;
    look.setPeople(people);
  }
  private label(shown: Shown): void {
    const { reel, tags, t, fine, now } = this;
    if (reel === undefined || tags === undefined) return;
    const [w, h] = [shown.w / fine, shown.h / fine];
    const place = (x: number, y: number, z: number): [number, number] => {
      const [a, b] = shown.spot(x, y, z);
      return [a / fine, b / fine];
    };
    const star = this.replaying.star;
    const names = now.names ? namesAt(reel, t).filter((n) => star === undefined || n.who === star) : [];
    tags.draw(names, names.map((n) => place(...this.show!.hangs(n, t))), w, h, t);
    const flight = reel.moments.findIndex((m) => m.what === "THROW" || m.what === "KICK");
    const [out, into] = [reel.moments[flight]?.t, reel.moments[flight + 1]?.t];
    if (this.replaying.on || out === undefined || into === undefined || t < out || t > into + 0.3) { tags.trail([]); return; }
    tags.trail(Array.from({ length: tags.length }, (_, i) => ballAt(reel, clamp(t - PIECE * i, out, into))?.at).flatMap((at) => (at === undefined ? [] : [place(...at)])));
  }

  // ---- looking round by hand

  private hands(): void {
    const { canvas } = this;
    const fingers = new Map<number, [number, number]>();
    const on = <K extends keyof HTMLElementEventMap>(kind: K, does: (e: HTMLElementEventMap[K]) => void, more: AddEventListenerOptions = {}): void =>
      canvas.addEventListener(kind, does, { signal: this.off.signal, ...more });
    let far = 0;
    let gap = 0;
    on("pointerdown", (e) => {
      canvas.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size === 1) far = 0;
      gap = 0;
    });
    on("pointermove", (e) => {
      const had = fingers.get(e.pointerId);
      if (had === undefined) return;
      const [dx, dy] = [e.clientX - had[0], e.clientY - had[1]];
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      far += Math.hypot(dx, dy);
      if (far < 6) return;
      const [a, b] = [...fingers.values()];
      if (b === undefined) this.show?.turn(dx * this.fine, dy * this.fine);
      else {
        const apart = Math.hypot(a![0] - b[0], a![1] - b[1]);
        if (gap > 0) this.show?.zoom(apart / gap);
        gap = apart;
      }
    });
    const up = (e: PointerEvent): void => {
      if (!fingers.delete(e.pointerId)) return;
      if (far < 6 && e.type === "pointerup" && fingers.size === 0) this.onTap?.(e.pointerType !== "mouse");
      gap = 0;
    };
    on("pointerup", up);
    on("pointercancel", up);
    on("wheel", (e) => {
      e.preventDefault();
      this.show?.zoom(Math.exp(-e.deltaY * (e.deltaMode === 0 ? 0.0011 : 0.03)));
    }, { passive: false });
  }

  free(): void {
    this.gone = true;
    cancelAnimationFrame(this.frame);
    this.wipe.off();
    this.off.abort();
    this.watcher.disconnect();
    this.listeners.clear();
    this.reels?.free();
    this.tags?.free();
    if (this.people !== undefined) stopFilm(this.people);
    this.look?.free();
    for (const layer of [this.canvas, this.trail, this.names, this.wipe.box]) layer.remove();
  }
}
