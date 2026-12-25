/**
 * apps/game — the game's screens. Zero game logic lives here (Charter D7): the game host (ADR-098)
 * plays the league in a background worker and sends ready-made views. A link that opens a saved game
 * or the news (`?game=`, `?page=news`, `?news=`) goes straight to the game viewer, as before.
 */
import { Shell } from "./shell/Shell.js";
import { ViewerApp } from "./ViewerApp.js";

export function App() {
  const q = new URLSearchParams(window.location.search);
  if (q.has("game") || q.has("news") || q.get("page") === "news") return <ViewerApp />;
  return <Shell />;
}
