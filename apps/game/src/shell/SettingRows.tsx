/** The rows of this computer's settings, for the Settings screen and for the light switch in your dressing room. */
import type { Settings } from "./settings.js";

export function Toggle({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} /> {label}
    </label>
  );
}

export function Choice<T extends string>({ label, value, options, set }: { label: string; value: T; options: [T, string][]; set: (v: T) => void }) {
  return (
    <label className="choice">
      {label}
      <select value={value} onChange={(e) => set(e.target.value as T)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

interface Row {
  settings: Settings;
  onChange: (s: Settings) => void;
}

export const TextSizeRow = ({ settings, onChange }: Row) => (
  <Choice label="Text size" value={settings.textSize} options={[["SMALL", "Small"], ["NORMAL", "Normal"], ["LARGE", "Large"]]} set={(textSize) => onChange({ ...settings, textSize })} />
);
export const LookRow = ({ settings, onChange }: Row) => (
  <Choice label="Look" value={settings.theme} options={[["SYSTEM", "Match my computer"], ["LIGHT", "Light"], ["DARK", "Dark"]]} set={(theme) => onChange({ ...settings, theme })} />
);
export const PicturesRow = ({ settings, onChange }: Row) => (
  <Choice label="Pictures" value={settings.pictures} options={[["FULL", "Full: rooms with moving pictures"], ["LIGHT", "Light: the same, with smaller films"], ["STILL", "Still: nothing moves"], ["OFF", "Off: plain paper"]]} set={(pictures) => onChange({ ...settings, pictures })} />
);
export const ReplaysRow = ({ settings, onChange }: Row) => (
  <Toggle label="Replays after big plays" on={settings.replays} set={(replays) => onChange({ ...settings, replays })} />
);
export const MotionRow = ({ settings, onChange }: Row) => (
  <Toggle label="Reduce motion" on={settings.reducedMotion} set={(reducedMotion) => onChange({ ...settings, reducedMotion })} />
);
