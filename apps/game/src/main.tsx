/** apps/game — the game viewer. Zero game logic lives here: it lays out what a saved game file says. */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.js";
import "./style.css";
import "./scenes/scenes.css";
import "./shell/league.css";
import "./shell/stadium.css";
import "./shell/rooms/rooms.css";
import "./shell/city/city.css";
import "./shell/you.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
