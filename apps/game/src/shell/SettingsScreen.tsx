/**
 * Settings (proposal doc's Settings table). This computer's settings only; gameplay switches that
 * belong to a franchise (who does which job, whether you can be fired) come with the host's SET.
 */
import type { Settings } from "./settings.js";

export function SettingsScreen({ settings, onChange, onDone }: { settings: Settings; onChange: (s: Settings) => void; onDone: () => void }) {
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => onChange({ ...settings, [k]: v });
  return (
    <main className="page settings">
      <h1>Settings</h1>
      <section className="pad">
        <h2>Gameplay</h2>
        <Toggle label="Save automatically after every week" on={settings.autosave} set={(v) => set("autosave", v)} />
        <Toggle label="Show tips on screens the training campaign opens" on={settings.tips} set={(v) => set("tips", v)} />
      </section>
      <section className="pad">
        <h2>Display</h2>
        <Choice label="Text size" value={settings.textSize} options={[["SMALL", "Small"], ["NORMAL", "Normal"], ["LARGE", "Large"]]} set={(v) => set("textSize", v)} />
        <Choice label="Look" value={settings.theme} options={[["SYSTEM", "Match my computer"], ["LIGHT", "Light"], ["DARK", "Dark"]]} set={(v) => set("theme", v)} />
        <Choice label="Pictures" value={settings.pictures} options={[["FULL", "Full: rooms with moving pictures"], ["LIGHT", "Light: the same, with smaller films"], ["STILL", "Still: nothing in them moves"], ["OFF", "Off: plain paper"]]} set={(v) => set("pictures", v)} />
        <Toggle label="Reduce motion" on={settings.reducedMotion} set={(v) => set("reducedMotion", v)} />
      </section>
      <details className="pad">
        <summary>Advanced</summary>
        <Toggle label="Show each play's dice (the developers' view)" on={settings.debugView} set={(v) => set("debugView", v)} />
      </details>
      <button className="primary" onClick={onDone}>Done</button>
    </main>
  );
}

function Toggle({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} /> {label}
    </label>
  );
}

function Choice<T extends string>({ label, value, options, set }: { label: string; value: T; options: [T, string][]; set: (v: T) => void }) {
  return (
    <label className="choice">
      {label}
      <select value={value} onChange={(e) => set(e.target.value as T)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}
