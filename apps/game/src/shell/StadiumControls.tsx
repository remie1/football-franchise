/** The buttons under the picture on game day, and the line that shows where in the play it is (ADR-108 D5). */
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { DayNow, GameDay } from "../gameday/GameDay.js";
import { clamp } from "../gameday/math.js";
import type { Moment, What } from "../gameday/play.js";

const ICONS = {
  play: <path d="M7.5 4.5 19 12 7.5 19.5z" />,
  pause: <path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" />,
  again: <><path d="M12 5a7 7 0 1 1-6.6 4.7" fill="none" stroke="currentColor" strokeWidth="2.2" /><path d="M12.6 1.4v7.2L7.4 5z" /></>,
  slow: <><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2.2" /><path d="M10.9 7h2.2v4.5l3.2 1.9-1.1 1.9-4.3-2.6z" /></>,
  close: <><path d="M3 4h6v2.2H5.2V10H3zM15 4h6v6h-2.2V6.2H15zM3 14h2.2v3.8H9V20H3zM18.8 14H21v6h-6v-2.2h3.8z" /><circle cx="12" cy="12" r="3.4" /></>,
  big: <path d="m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.3L12 17.1l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z" />,
  names: <path d="M3 5h18v10h-7.2L12 18.4 10.2 15H3zm3.4 3v1.8h11.2V8zm0 3.2v1.6h7v-1.6z" fillRule="evenodd" />,
  tv: <path d="M3 7h12v3.2L21 7v10l-6-3.2V17H3z" />,
  next: <path d="M5.5 4.8 15.6 12 5.5 19.2zM16.6 5h2.6v14h-2.6z" />,
  drive: <path d="M2.8 5.6 10.6 12l-7.8 6.4zM10.6 5.6l7.8 6.4-7.8 6.4zM19 5.6h2.4v12.8H19z" />,
} as const;
/** A button with a picture and a word. The word goes where there is no room for it. `keys` is what presses it. */
function Button({ icon, name, keys, pressed, className = "", onClick }: { icon: keyof typeof ICONS; name: string; keys: string; pressed?: boolean; className?: string; onClick: () => void }) {
  return (
    <button type="button" className={className} aria-label={name} title={`${name} (${keys})`} {...(pressed === undefined ? {} : { "aria-pressed": pressed })} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[icon]}</svg><span>{name}</span>
    </button>
  );
}

/** What the keys do while a game is on the field; each button's title names its own. Once it is over there is nothing to stop or to run again. */
export const dayKeys = (day: GameDay): Readonly<Record<string, () => void>> => (day.now.phase === "OVER" ? {} : {
  " ": () => day.run(), r: () => day.again(), s: () => day.slower(), c: () => day.closer(), n: () => day.naming(), b: () => day.bigger(), d: () => day.nextDrive(),
  arrowright: () => day.next(), arrowleft: () => (day.atStart ? day.before() : day.again()),
});

export function Controls({ day, now, last }: { day: GameDay; now: DayNow; /** The play that is on is the last one. */ last: boolean }) {
  const next = now.back ? "Back to the game" : last ? "Final score" : now.big ? "Next big play" : "Next play";
  return (
    // A press of the mouse leaves the keyboard where it was, so that the space bar goes on stopping and starting the play.
    <nav className={["day-controls", ...(now.back ? ["looking-back"] : []), ...(now.held ? ["by-hand"] : [])].join(" ")} aria-label="The play" onMouseDown={(e) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); }}>
      <Button icon={now.playing ? "pause" : "play"} name={now.playing ? "Pause" : "Play"} keys="space" className="bare" onClick={() => day.run()} />
      <Button icon="again" name="Run it again" keys="R" onClick={() => day.again()} />
      <Button icon="slow" name="Slow motion" keys="S" pressed={now.slow} onClick={() => day.slower()} />
      <Button icon="close" name="Close up" keys="C" className="close-up" pressed={now.close} onClick={() => day.closer()} />
      <TimeLine day={day} line={now.line} />
      {now.held && <Button icon="tv" name="TV camera" keys="Esc" onClick={() => day.tv()} />}
      <Button icon="names" name="Names" keys="N" pressed={now.names} onClick={() => day.naming()} />
      <Button icon="big" name="Big plays only" keys="B" pressed={now.big} onClick={() => day.bigger()} />
      <Button icon="next" name={next} keys="right arrow" className="on" onClick={() => day.next()} />
      <Button icon="drive" name="Next drive" keys="D" className="next-drive" onClick={() => day.nextDrive()} />
    </nav>
  );
}

const WORDS: Record<What, string> = {
  SNAP: "Snap", HANDOFF: "Handoff", THROW: "Throw", THROWN_AWAY: "Thrown away", RUNS: "Runs", KICK: "Kick", CATCH: "Catch", DROPPED: "Dropped", BROKEN_UP: "Broken up", INCOMPLETE: "Incomplete",
  PICKED_OFF: "Picked off", SACK: "Sack", TACKLE: "Tackle", TOUCHDOWN: "Touchdown", SAFETY: "Safety", GOOD: "Good", NO_GOOD: "No good", TOUCHBACK: "Touchback", DOWNED: "Downed",
};
/** How long before a moment the play starts again when that is pressed, in seconds. */
const before = (what: What): number => (what === "SNAP" || what === "KICK" ? 1.2 : what === "TACKLE" ? 1.6 : 0.9);
/** About how wide a letter of the words over the line is, and what a word has around it, in pixels. */
const LETTER = 7.6;
const AROUND = 10;

/**
 * Which of the words there is room for on a line `wide` pixels long. How the play ended comes first, then the others from the snap on; a word
 * that would run into one of them is left out, and its mark on the line stays.
 */
export function roomFor(words: readonly { at: number; word: string }[], wide: number): readonly boolean[] {
  const half = ({ word }: { word: string }): number => (word.length * LETTER + AROUND) / 2;
  const shown = words.map(() => false);
  for (const i of [words.length - 1, ...words.keys()]) {
    const mine = words[i];
    if (mine === undefined) continue;
    shown[i] = words.every((other, j) => j === i || !shown[j] || Math.abs(other.at - mine.at) * wide >= half(other) + half(mine));
  }
  return shown;
}

function TimeLine({ day, line }: { day: GameDay; line: DayNow["line"] }) {
  const slide = useRef<HTMLInputElement>(null);
  // It moves with every frame, so it goes round React.
  useEffect(() => {
    day.onTime = (t) => {
      const input = slide.current;
      if (input === null || day.now.line === undefined) return;
      const { from, to } = day.now.line;
      input.value = String(clamp(t, from, to));
      input.style.setProperty("--at", `${(clamp((t - from) / (to - from), 0, 1) * 100).toFixed(2)}%`);
    };
    return () => { day.onTime = undefined; };
  }, [day]);
  const [wide, setWide] = useState(600);
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setWide(entry!.contentRect.width));
    watcher.observe(row.current!);
    return () => watcher.disconnect();
  }, []);
  const { from, to, moments } = line ?? { from: 0, to: 1, moments: [] as readonly Moment[] };
  const words = moments.map(({ t, what }) => ({ at: (t - from) / (to - from), word: WORDS[what] }));
  const shown = roomFor(words, wide);
  const marks: ReactNode[] = moments.map(({ t, what }, i) => (
    <button key={`${what}${t}`} type="button" className={shown[i] ? "" : "quiet"} aria-label={`From just before: ${WORDS[what]}`} title={WORDS[what]}
      style={{ left: `calc(8px + (100% - 16px) * ${words[i]!.at.toFixed(4)})` }} onClick={() => { day.tv(); day.seek(t - before(what), true); }}>{WORDS[what]}</button>
  ));
  return (
    <div className="time-line">
      <input ref={slide} type="range" aria-label="Where in the play" min={from} max={to} step={0.01} defaultValue={from} onInput={(e) => day.seek(Number(e.currentTarget.value))} />
      <div ref={row}>{marks}</div>
    </div>
  );
}
