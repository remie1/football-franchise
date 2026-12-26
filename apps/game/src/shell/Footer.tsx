/** Along the bottom of every place: the hour, the weather, the menu, and Advance, the one bold button. */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Sky } from "./place.js";

export function Footer({ sky, onSky, view, shut, error, playing, over, what, onAdvance, onSave, onSettings, onMainMenu }: {
  sky: Sky;
  onSky: (sky: Sky) => void;
  /** In the Building: whether you see it from above, and the way there and back. */
  view?: { above: boolean; onFlip: () => void } | undefined;
  /** Something was picked up or a week is being played: the menu is put away. */
  shut: boolean;
  error: string | null;
  playing: boolean;
  /** The season is over. */
  over: boolean;
  /** What Advance plays. */
  what: string;
  onAdvance: () => void;
  onSave: () => void;
  onSettings: () => void;
  onMainMenu: () => void;
}) {
  const [menu, setMenu] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  /** Shut the menu; if the keyboard was in it, it goes back to the button that opened it. */
  const putAway = useCallback(() => {
    if (button.current?.parentElement?.contains(document.activeElement)) button.current.focus();
    setMenu(false);
  }, []);
  useEffect(() => { if (shut) putAway(); }, [shut, putAway]);
  useEffect(() => {
    if (!menu) return;
    // A press anywhere else puts the menu away, and still does what it was meant for.
    const away = (e: PointerEvent): void => {
      if (!button.current?.parentElement?.contains(e.target as Node)) putAway();
    };
    const key = (e: KeyboardEvent): void => { if (e.key === "Escape") putAway(); };
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("pointerdown", away); window.removeEventListener("keydown", key); };
  }, [menu, putAway]);
  const { night, rain } = sky;
  return (
    <footer className="room-foot">
      <div className="quiet-row" data-keep-clear>
        <button onClick={() => onSky({ night: !night, rain })} aria-label={night ? "See it by day" : "See it at night"}>{night ? "Day" : "Night"}</button>
        <button onClick={() => onSky({ night, rain: !rain })} aria-label={rain ? "Clear the sky" : "Make it rain"}>{rain ? "Clear" : "Rain"}</button>
        {view !== undefined && <button className="from-above" data-keep-clear onClick={view.onFlip}>{view.above ? "Back inside" : "See it from above"}</button>}
        <span className="menu-box">
          <button ref={button} aria-expanded={menu} onClick={() => setMenu(!menu)}>Menu</button>
          {menu && (
            <span className="menu" role="group" aria-label="Menu">
              <button onClick={() => { putAway(); onSave(); }}>Save to a file</button>
              <button onClick={onSettings}>Settings</button>
              <button onClick={onMainMenu}>Main menu</button>
            </span>
          )}
        </span>
      </div>
      {error !== null && <p className="room-error" role="alert">{error}</p>}
      <button className="go" data-keep-clear aria-disabled={playing || over} onClick={onAdvance}>
        {over ? "Season over" : playing ? "Playing the week" : "Advance"}
        <small>{over ? "The offseason comes in a later build" : what}</small>
      </button>
    </footer>
  );
}
