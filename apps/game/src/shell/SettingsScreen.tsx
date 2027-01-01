/**
 * Settings (proposal doc's Settings table). This computer's settings only; gameplay switches that
 * belong to a franchise (who does which job, whether you can be fired) come with the host's SET.
 */
import { LookRow, MotionRow, PicturesRow, ReplaysRow, TextSizeRow, Toggle } from "./SettingRows.js";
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
        <TextSizeRow settings={settings} onChange={onChange} />
        <LookRow settings={settings} onChange={onChange} />
        <PicturesRow settings={settings} onChange={onChange} />
        <MotionRow settings={settings} onChange={onChange} />
        <ReplaysRow settings={settings} onChange={onChange} />
      </section>
      <details className="pad">
        <summary>Advanced</summary>
        <Toggle label="Show each play's dice (the developers' view)" on={settings.debugView} set={(v) => set("debugView", v)} />
      </details>
      <button className="primary" onClick={onDone}>Done</button>
    </main>
  );
}
