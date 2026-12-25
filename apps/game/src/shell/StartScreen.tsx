/** The start screen (proposal doc): continue, a new franchise, load, settings, and the game viewer. */
import { recordWord, whenWord } from "./words.js";
import type { SavedSlot } from "./saves.js";

export function StartScreen(props: {
  autosave: SavedSlot | undefined;
  onContinue: () => void;
  onNew: () => void;
  onLoadFile: (text: string) => void;
  onSettings: () => void;
  onViewer: () => void;
}) {
  const a = props.autosave;
  return (
    <main className="start">
      <h1 className="wordmark">Football Franchise</h1>
      <p className="tagline">Run a team. Call the plays. Live with it.</p>
      <nav className="start-menu" aria-label="Main menu">
        {a && (
          <button className="primary" onClick={props.onContinue}>
            Continue
            <span className="sub">
              {a.hub.you.team.name}, {recordWord(a.hub.record)} · {whenWord(a.hub.calendar)}
            </span>
          </button>
        )}
        <button className={a ? "" : "primary"} onClick={props.onNew}>New franchise</button>
        <label className="button file">
          Load a save file
          <input type="file" accept=".json,application/json" onChange={(e) => void e.target.files?.[0]?.text().then(props.onLoadFile)} />
        </label>
        <button onClick={props.onSettings}>Settings</button>
        <button className="quiet" onClick={props.onViewer}>Game viewer and news</button>
      </nav>
    </main>
  );
}
