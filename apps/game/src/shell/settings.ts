/**
 * Settings that belong to this computer, not to a franchise (Spec #8 §8): how the screens look and
 * feel. Kept in the browser's storage, and read back defensively: a missing or broken entry falls back
 * to the default, so the game always starts.
 */
/** How the rooms show: moving pictures, the same with smaller films, pictures that stand still, or plain paper. */
export type Pictures = "FULL" | "LIGHT" | "STILL" | "OFF";

export interface Settings {
  textSize: "SMALL" | "NORMAL" | "LARGE";
  theme: "SYSTEM" | "LIGHT" | "DARK";
  reducedMotion: boolean;
  pictures: Pictures;
  /** Game day shows a big play once more, up close. */
  replays: boolean;
  /** Save to the autosave slot after every week. */
  autosave: boolean;
  /** Short tips on screens the training campaign opens. */
  tips: boolean;
  /** The developer's view of each play's dice (Spec #8 §9 Q3: a hidden switch, owner ruling 2026-12-03). */
  debugView: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  textSize: "NORMAL", theme: "SYSTEM", reducedMotion: false, pictures: "FULL", replays: true, autosave: true, tips: true, debugView: false,
};

const KEY = "ff.settings.v1";

/** Read settings from stored text, keeping only fields that are valid. */
export function parseSettings(text: string | null): Settings {
  if (text === null) return { ...DEFAULT_SETTINGS };
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ...DEFAULT_SETTINGS }; }
  if (typeof raw !== "object" || raw === null) return { ...DEFAULT_SETTINGS };
  const r = raw as Record<string, unknown>;
  const pick = <T>(v: unknown, ok: readonly T[], d: T): T => (ok.includes(v as T) ? (v as T) : d);
  const bool = (v: unknown, d: boolean): boolean => (typeof v === "boolean" ? v : d);
  return {
    textSize: pick(r.textSize, ["SMALL", "NORMAL", "LARGE"] as const, DEFAULT_SETTINGS.textSize),
    theme: pick(r.theme, ["SYSTEM", "LIGHT", "DARK"] as const, DEFAULT_SETTINGS.theme),
    reducedMotion: bool(r.reducedMotion, DEFAULT_SETTINGS.reducedMotion),
    pictures: pick(r.pictures, ["FULL", "LIGHT", "STILL", "OFF"] as const, DEFAULT_SETTINGS.pictures),
    replays: bool(r.replays, DEFAULT_SETTINGS.replays),
    autosave: bool(r.autosave, DEFAULT_SETTINGS.autosave),
    tips: bool(r.tips, DEFAULT_SETTINGS.tips),
    debugView: bool(r.debugView, DEFAULT_SETTINGS.debugView),
  };
}

export function loadSettings(): Settings {
  try { return parseSettings(window.localStorage.getItem(KEY)); } catch { return { ...DEFAULT_SETTINGS }; }
}

export function storeSettings(s: Settings): void {
  try { window.localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private window: settings last this visit only */ }
}
