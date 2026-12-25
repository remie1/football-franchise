/**
 * Where the browser keeps franchise saves: IndexedDB, because a save is a few megabytes, more than
 * the browser's small key-value storage holds. The desktop build (ADR-098 §3) will keep them as files.
 * The screens never read a save's contents: a slot holds the host's text plus the hub line it showed.
 */
import type { HubView } from "@ff/contracts";

export interface SavedSlot {
  slot: string;
  saveText: string;
  /** What the start screen shows for it: the hub as it stood when saved. */
  hub: HubView;
  /** When it was saved, by this computer's clock (shown, never read by the game). */
  savedAt: string;
}

export const AUTOSAVE = "autosave";
const DB = "ff-saves";
const STORE = "slots";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "slot" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const req = act(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => reject(req.error);
  });
}

/** The slot, or undefined when there is none or the browser keeps no storage (a private window). */
export async function readSlot(slot: string): Promise<SavedSlot | undefined> {
  try { return await run<SavedSlot | undefined>("readonly", (s) => s.get(slot)); } catch { return undefined; }
}

/** True when it was kept. */
export async function writeSlot(entry: SavedSlot): Promise<boolean> {
  try { await run("readwrite", (s) => s.put(entry)); return true; } catch { return false; }
}

/** Offer the save as a file to keep anywhere (and to carry to another computer). */
export function downloadSave(saveText: string, name: string): void {
  const url = URL.createObjectURL(new Blob([saveText], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
