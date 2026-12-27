/**
 * The Stadium on game day (ADR-108): your game on the field, at your pace, with the broadcast's graphics over it; or play by play
 * on the page, where there is no field to draw or nobody asked for one. It lies over everything else until you leave.
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import type { GameScore, GameView, LeagueGame } from "@ff/contracts";
import { FIRST_BYTES } from "../gameday/files.js";
import { GameDay, type DayNow } from "../gameday/GameDay.js";
import { nextDrive } from "../gameday/drives.js";
import { Teller } from "../gameday/tell.js";
import { GameBook, type BookPage } from "./GameBook.js";
import { Controls, dayKeys } from "./StadiumControls.js";
import { CallPlate, FinalPlate, ResultPlate, Strip, TitlePlate, gameTitle, gameWeek, teamColors } from "./stadiumTv.js";
import { TeamMark } from "./TeamMark.js";

/** Where its pictures lie. They are not in the repository (assets/scenes/). */
export const STADIUM_FILES = `${import.meta.env.BASE_URL}scenes/stadium/`;
/** Whether games are played on the field: at once, when somebody asks for it, or never. */
export type OnField = "YES" | "ASKED" | "NO";
/** The pages lie over the whole picture on anything narrower. */
const NARROW = "(max-width: 1240px)";
/** Set once somebody has moved the camera himself. */
const LOOKED = "ff.stadium.looked";
/** The buttons stay so long after a touch of the mouse or of the picture, in milliseconds. */
const AWAKE = { mouse: 2600, touch: 3600 } as const;

export function Stadium({ view, word, seen, field, small, replays = true, calm = false, leaving, onFinal, onLeave }: {
  view: GameView;
  /** What the final score means for you. */
  word: string;
  /** Its final score is out already. */
  seen: boolean;
  field: OnField;
  /** Smaller pictures, for a phone or because they were asked for. */
  small: boolean;
  /** Big plays are shown again. */
  replays?: boolean;
  /** Less motion was asked for. */
  calm?: boolean;
  /** It is going away. */
  leaving: boolean;
  /** The final score is out. */
  onFinal: () => void;
  onLeave: () => void;
}) {
  const { game, plays } = view;
  const teller = useMemo(() => new Teller(view), [view]);
  /** Of how many plays it has been said how they ended. */
  const [told, setTold] = useState(seen ? plays.length : 0);
  const [onField, setOnField] = useState(field === "YES");
  const [lost, setLost] = useState(false);
  const [page, setPage] = useState<BookPage | null>(null);
  /** Somebody wants to leave a game that is still on: whether it was running then. */
  const [asks, setAsks] = useState<{ playing: boolean } | null>(null);
  const root = useRef<HTMLElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const over = told >= plays.length;

  const fail = useCallback(() => { setLost(true); setOnField(false); }, []);
  const { day, now, come } = useGameDay(picture, view, { on: onField, small, from: told, onLost: fail });
  const { awake, wake, sleep } = useAwake(root);
  const looked = useLooked(now.held);
  // told to the game as they are, so that a change does not open the field anew
  useEffect(() => {
    if (day === undefined) return;
    day.replays = replays;
    day.calm = calm;
  }, [day, replays, calm]);
  useEffect(() => setTold((was) => Math.max(was, now.told)), [now.told]);
  const final = useRef(onFinal);
  final.current = onFinal;
  useEffect(() => { if (over && !seen) final.current(); }, [over, seen]);
  useEffect(() => { root.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    if (day === undefined) return;
    day.onTap = (touch) => {
      if (!touch) day.run();
      else if (root.current?.classList.contains("awake") === true) sleep();
      else wake(AWAKE.touch);
    };
  }, [day, sleep, wake]);

  /** Whether the pages stopped the play when they came up over it. */
  const held = useRef(false);
  const read = (to: BookPage | null): void => {
    if (day !== undefined && window.matchMedia(NARROW).matches) {
      if (page === null && to !== null) { held.current = day.now.playing; day.run(false); }
      if (to === null && held.current) day.run(true);
    }
    setPage(to);
  };
  const skip = (): void => {
    setAsks(null);
    setPage(onField ? null : "BOX");
    if (day !== undefined) day.finish();
    setTold(plays.length);
  };
  const leave = (): void => {
    if (over) { onLeave(); return; }
    // nothing has been seen that could be spoiled
    if (told === 0 && (day === undefined || now.phase === "OPENING")) { skip(); return; }
    setAsks({ playing: now.playing });
    day?.run(false);
  };
  const stay = (): void => {
    if (asks?.playing === true) day?.run(true);
    setAsks(null);
  };
  const onward = (to: number): void => {
    setTold(to);
    setPage(to >= plays.length ? "BOX" : page);
  };
  const paper = {
    next: () => onward(Math.min(told + 1, plays.length)),
    nextDrive: () => onward(nextDrive(plays, told)),
  };
  useKeys({
    escape: () => { if (asks !== null) stay(); else if (onField && page !== null) read(null); else if (now.held) day?.tv(); },
    ...(asks !== null ? {} : { end: leave, g: () => read(page === null ? "PLAYS" : null) }),
    ...(asks !== null ? {} : day !== undefined ? dayKeys(day) : onField || over ? {} : { " ": paper.next, arrowright: paper.next, d: paper.nextDrive }),
  });

  const play = plays[Math.min(now.n, plays.length - 1)];
  const ended = now.phase === "OVER";
  const said = told === 0 ? "" : teller.line(plays[told - 1]!);
  return (
    <section ref={root} tabIndex={-1} style={teamColors(game)} aria-label={`The Stadium, ${gameTitle(game)}`} onPointerMove={(e) => { if (e.pointerType === "mouse") wake(AWAKE.mouse); }}
      className={["stadium", leaving && "leaving", onField ? "on-field" : "on-page", page !== null && "reading", now.waiting && "waiting", ((onField && day === undefined) || awake || !now.playing || page !== null || asks !== null) && !ended && "awake"].filter(Boolean).join(" ")}>
      {onField ? (
        <>
          <div ref={picture} className="picture" />
          {day !== undefined && play !== undefined && (
            <div className="on-air">
              <TitlePlate on={now.phase === "OPENING"} game={game} />
              <CallPlate key={`call ${now.n}`} on={now.phase === "BEFORE"} play={play} teller={teller} />
              <ResultPlate key={`result ${now.n}`} on={now.phase === "AFTER"} play={play} teller={teller} home={game.home.team} />
              {!ended && now.phase !== "OPENING" && <Strip game={game} play={play} score={now.score} seconds={now.seconds} over={false} />}
              {now.phase === "REPLAY" && <p className="replay-tag">Replay</p>}
              {!looked && told === 0 && now.phase === "BEFORE" && <LookHint />}
            </div>
          )}
          {ended && page === null && (
            <FinalPlate view={view} word={word}>
              <button type="button" className="main" autoFocus onClick={onLeave}>Leave the Stadium</button>
              <button type="button" onClick={() => read("BOX")}>Box score</button>
              <button type="button" onClick={() => day?.start()}>Watch it from the start</button>
            </FinalPlate>
          )}
          {day !== undefined && !ended && <Controls day={day} now={now} last={now.n === plays.length - 1} />}
          {page !== null && (
            <aside className="pages">
              <GameBook view={view} teller={teller} told={told} page={page} onPage={read} onPlay={(n) => { if (window.matchMedia(NARROW).matches) setPage(null); day?.go(n); }} onClose={() => read(null)} />
            </aside>
          )}
          <Gates game={game} come={come} open={day !== undefined} />
          <header className="day-top">
            <p><b>{gameTitle(game)}</b><span>{gameWeek(game)}</span></p>
            {day !== undefined && <button type="button" aria-expanded={page !== null} onClick={() => read(page === null ? "PLAYS" : null)}>{over ? "The whole game" : "The game so far"}</button>}
            <button type="button" onClick={leave}>{told === 0 && now.phase === "OPENING" ? "Skip to the final score" : "Leave"}</button>
          </header>
        </>
      ) : (
        <OnPage view={view} word={word} teller={teller} told={told} page={page ?? (seen ? "BOX" : "PLAYS")} note={lost} onPage={setPage}
          {...(field === "NO" || lost ? {} : { onField: () => { setPage(null); setOnField(true); } })} {...paper} onLeave={leave} />
      )}
      {asks !== null && <Ask onStay={stay} onSkip={skip} />}
      {/* Always on the page: a screen reader reads out what is put into a live region, not one that arrives full. */}
      <p className="aloud" role="status">{said}</p>
    </section>
  );
}

/** Before the first picture is there: who plays, and how much of it has come. */
function Gates({ game, come, open }: { game: LeagueGame; come: number; open: boolean }) {
  return (
    <div className={`gates ${open ? "open" : ""}`} aria-hidden={open}>
      <div><TeamMark team={game.away} size={176} title={game.away.name} /><span>{game.neutral ? "and" : "at"}</span><TeamMark team={game.home} size={176} title={game.home.name} /></div>
      <span className="day-bar"><i style={{ transform: `scaleX(${come})` }} /></span>
      <p>Opening the gates</p>
    </div>
  );
}

/** Nothing else can be pressed until it is answered. */
function Ask({ onStay, onSkip }: { onStay: () => void; onSkip: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const asks = box.current!;
    asks.showModal();
    return () => asks.close();   // which gives the keyboard back
  }, []);
  return (
    <dialog ref={box} className="ask" role="alertdialog" aria-labelledby="ask-title" onCancel={(e) => { e.preventDefault(); onStay(); }}>
      <h2 id="ask-title">The game is still on</h2>
      <div>
        <button type="button" className="main" onClick={onStay}>Stay</button>
        <button type="button" onClick={onSkip}>Skip to the final score</button>
      </div>
    </dialog>
  );
}

/** The game play by play, without the field. */
function OnPage({ view, word, teller, told, page, note, onPage, onField, next, nextDrive, onLeave }: {
  view: GameView;
  word: string;
  teller: Teller;
  told: number;
  page: BookPage;
  /** The field could not be drawn. */
  note: boolean;
  onPage: (page: BookPage) => void;
  onField?: () => void;
  next: () => void;
  nextDrive: () => void;
  onLeave: () => void;
}) {
  const { game, plays } = view;
  const over = told >= plays.length;
  const score: GameScore = plays[told - 1]?.end.score ?? { away: 0, home: 0 };
  return (
    <>
      <header className="page-top">
        <div><h1>{gameTitle(game)}</h1><p>{gameWeek(game)}{over ? word !== "" && `. ${word}` : note && ". The field can't be drawn here, so this is the game play by play."}</p></div>
        <Strip game={game} play={plays[Math.min(told, plays.length - 1)]} score={score} seconds={plays[told]?.start.clockSeconds ?? 0} over={over} />
      </header>
      <GameBook view={view} teller={teller} told={told} page={page} onPage={onPage} />
      <nav className="page-foot" aria-label="The game">
        {over ? <button type="button" className="main" onClick={onLeave}>Leave the Stadium</button> : (
          <><button type="button" className="main" onClick={next}>Next play</button><button type="button" onClick={nextDrive}>Next drive</button></>
        )}
        {onField !== undefined && <button type="button" onClick={onField}>Watch it on the field</button>}
        {!over && <button type="button" className="last" onClick={onLeave}>{told === 0 ? "Skip to the final score" : "Leave"}</button>}
      </nav>
    </>
  );
}

const NOBODY: DayNow = {
  n: 0, back: false, told: 0, phase: "OPENING", score: { away: 0, home: 0 }, seconds: 900, playing: true, slow: false, close: false, big: false, names: true, held: false, waiting: true, line: undefined,
};
const deaf = (): (() => void) => () => {};
/** The game on the field: opened when it is wanted, from the play it stands at, and let go when it is not. */
function useGameDay(box: RefObject<HTMLDivElement>, view: GameView, { on, small, from, onLost }: { on: boolean; small: boolean; from: number; onLost: () => void }): { day: GameDay | undefined; now: DayNow; come: number } {
  const [day, setDay] = useState<GameDay>();
  const [come, setCome] = useState(0);
  const start = useRef(from);
  start.current = from;
  useEffect(() => {
    if (!on) return;
    let live = true;
    let had = 0;
    const made = new GameDay(box.current!, STADIUM_FILES, { small });
    const fail = (why: unknown): void => {
      if (!live) return;
      console.warn("The field can't be drawn, so the game goes on without it.", why);
      onLost();
    };
    made.onLost = () => fail("the graphics context was lost");
    made.open((bytes) => { had += bytes; if (live) setCome(Math.min(1, had / FIRST_BYTES[small ? "small" : "full"])); })
      .then(() => made.begin(view, start.current))
      .then(() => {
        if (!live) return;
        if (start.current >= view.plays.length) made.finish();   // skipped while the first play was being made
        made.run(true);
        setDay(made);
      })
      .catch(fail);
    return () => {
      live = false;
      made.free();
      setDay(undefined);
      setCome(0);
    };
  }, [box, view, on, small, onLost]);
  const at = (): DayNow => day?.now ?? NOBODY;
  const now = useSyncExternalStore(day?.listen ?? deaf, at, at);
  return { day, now, come };
}

const LookHint = () => <p className="look-hint">Drag to look around, {window.matchMedia("(hover: none)").matches ? "pinch" : "scroll"} to zoom</p>;
/** Whether somebody has moved the camera himself on this machine: he need not be told again that he can. */
function useLooked(held: boolean): boolean {
  const [looked, setLooked] = useState(() => { try { return localStorage.getItem(LOOKED) !== null; } catch { return false; } });
  useEffect(() => {
    if (!held) return;
    setLooked(true);
    try { localStorage.setItem(LOOKED, "yes"); } catch { /* without storage it is told again next time */ }
  }, [held]);
  return looked;
}

/** Whether the buttons show: for a while after every touch, and as long as the mouse or the keyboard is on one of them. */
function useAwake(root: RefObject<HTMLElement>): { awake: boolean; wake: (ms: number) => void; sleep: () => void } {
  const [awake, setAwake] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const sleep = useCallback(() => { clearTimeout(timer.current); setAwake(false); }, []);
  const wake = useCallback((ms: number) => {
    const rest = (): void => {
      const on = window.matchMedia("(hover: hover)").matches ? ":is(.day-top, .day-controls):hover, " : "";   // a finger leaves its mark on what it touched
      if (root.current?.querySelector(`${on}:is(.day-top, .day-controls) :focus-visible`)) timer.current = setTimeout(rest, 800);
      else setAwake(false);
    };
    setAwake(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(rest, ms);
  }, [root]);
  useEffect(() => {
    const key = (): void => wake(AWAKE.mouse);
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("keydown", key); clearTimeout(timer.current); };
  }, [wake]);
  return { awake, wake, sleep };
}

/** What a button or the line does with these keys itself. */
const OWN = { button: [" ", "enter"], line: ["arrowleft", "arrowright", "arrowup", "arrowdown", "home", "end"] };
function useKeys(does: Readonly<Record<string, () => void>>): void {
  const now = useRef(does);
  now.current = does;
  useEffect(() => {
    const press = (e: KeyboardEvent): void => {
      const key = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey || e.altKey) return;   // the browser's own shortcuts stay the browser's
      if (e.target instanceof HTMLButtonElement ? OWN.button.includes(key) : e.target instanceof HTMLInputElement && OWN.line.includes(key)) return;
      const act = now.current[key];
      if (act === undefined) return;
      e.preventDefault();
      act();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);
}
