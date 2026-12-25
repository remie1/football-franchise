/**
 * The game's screens and how you move between them (proposal doc, "Screens and how you move between
 * them"; ADR-098 step S2): the start screen, settings, the new-franchise steps, the building (your
 * desk and its windows, in the office or on plain paper) and the game viewer as a side door. Every number shown comes from the host.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import type { HostCommand, HostReply, HubView } from "@ff/contracts";
import { RoomBackdrop } from "../scenes/RoomBackdrop.js";
import type { OfficeStage } from "../scenes/OfficeStage.js";
import { ViewerApp } from "../ViewerApp.js";
import { Building } from "./Building.js";
import { NewFranchiseFlow } from "./NewFranchiseFlow.js";
import { Office } from "./Office.js";
import { roomColor } from "./roomColor.js";
import { SettingsScreen } from "./SettingsScreen.js";
import { StartScreen } from "./StartScreen.js";
import { startHost, type HostClient } from "./hostClient.js";
import { AUTOSAVE, readSlot, writeSlot, type SavedSlot } from "./saves.js";
import { loadSettings, storeSettings, type Settings } from "./settings.js";
import type { ListedTeam } from "./teams.js";

type Screen = "start" | "settings" | "new" | "game" | "viewer";

export function Shell() {
  const host = useMemo<HostClient>(() => startHost(), []);
  const [screen, setScreen] = useState<Screen>("start");
  const [back, setBack] = useState<Screen>("start");
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [hub, setHub] = useState<HubView | null>(null);
  const [autosave, setAutosave] = useState<SavedSlot | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  // The team picked in the new-franchise steps.
  const [picked, setPicked] = useState<ListedTeam | undefined>(undefined);
  // The office behind the screens: undefined while it opens, null when there is none to show.
  const [stage, setStage] = useState<OfficeStage | null | undefined>(undefined);
  const pictures = settings.pictures;
  const still = settings.reducedMotion || pictures === "STILL" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const staged = useCallback((s: OfficeStage | null | undefined) => setStage(s), []);
  const plain = pictures === "OFF" || stage === null;

  useEffect(() => { void readSlot(AUTOSAVE).then(setAutosave); }, []);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.textSize = settings.textSize.toLowerCase();
    root.dataset.theme = settings.theme === "SYSTEM" ? "" : settings.theme.toLowerCase();
    root.dataset.reducedMotion = settings.reducedMotion ? "true" : "";
  }, [settings]);

  const changeSettings = (s: Settings) => {
    if (s.pictures !== settings.pictures || s.reducedMotion !== settings.reducedMotion) setStage(undefined);   // the room opens again as it now should be
    setSettings(s);
    storeSettings(s);
  };
  const openSettings = () => { setBack(screen); setScreen("settings"); };

  /** Send a command; an OK reply brings the desk up to date. Errors show in plain words. */
  async function send(command: HostCommand): Promise<HostReply> {
    const reply = await host.send(command);
    if (reply.kind === "OK") { setHub(reply.hub); setError(null); }
    if (reply.kind === "ERROR") setError(reply.message);
    return reply;
  }

  /** Keep the franchise in the autosave slot (after each week, when the setting is on). */
  async function keep(h: HubView) {
    const r = await host.send({ kind: "SAVE" });
    if (r.kind !== "SAVED") return;
    const entry: SavedSlot = { slot: AUTOSAVE, saveText: r.saveText, hub: h, savedAt: new Date().toISOString() };
    if (await writeSlot(entry)) setAutosave(entry);
  }

  async function load(saveText: string) {
    const r = await send({ kind: "LOAD", saveText });
    if (r.kind === "OK") setScreen("game");
  }

  const inGame = {
    send, error,
    onWeekPlayed: (h: HubView) => { if (settings.autosave) void keep(h); },
    onSettings: openSettings,
    onMainMenu: () => setScreen("start"),
  };
  return (
    <>
    {pictures !== "OFF" && stage !== null && <RoomBackdrop pictures={pictures} still={still} color={roomColor(screen === "settings" ? back : screen, hub, picked, autosave)} hidden={screen === "viewer"} onStage={staged} />}
    {screen === "viewer" && <ViewerApp onExit={() => setScreen("start")} />}
    <div className={`office ${plain ? "" : "over-room"}`} hidden={screen === "viewer" || (!plain && stage === undefined && screen !== "settings")}>
      {error !== null && screen !== "game" && <p className="error" role="alert">{error}</p>}
      {screen === "start" && (
        <StartScreen
          autosave={autosave}
          onContinue={() => autosave && void load(autosave.saveText)}
          onNew={() => { setError(null); setScreen("new"); }}
          onLoadFile={(text) => void load(text)}
          onSettings={openSettings}
          onViewer={() => setScreen("viewer")}
        />
      )}
      {screen === "settings" && <SettingsScreen settings={settings} onChange={changeSettings} onDone={() => setScreen(back)} />}
      {screen === "new" && (
        <NewFranchiseFlow
          send={send}
          onCancel={() => setScreen("start")}
          onTeam={setPicked}
          onStarted={(h) => { setScreen("game"); if (settings.autosave) void keep(h); }}
        />
      )}
      {screen === "game" && hub !== null && (plain || !stage
        ? <Building hub={hub} {...inGame} />
        : <Office stage={stage} hub={hub} still={still} {...inGame} />)}
    </div>
    </>
  );
}
