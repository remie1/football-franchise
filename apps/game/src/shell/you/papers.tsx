/** What the papers in your dressing room say. They lay out what the host sent and the settings of this computer. */
import type { ReactNode } from "react";
import type { HubView } from "@ff/contracts";
import { outfitOf, type Colors, type Look, type SpotId } from "../../scenes/you.js";
import { aboutYou } from "../city/opinions.js";
import { whenOf, type CityNews } from "../city/room.js";
import type { Sky } from "../place.js";
import { LookRow, MotionRow, PicturesRow, ReplaysRow, TextSizeRow, Toggle } from "../SettingRows.js";
import type { Settings } from "../settings.js";
import { Duties } from "../windows.js";
import { Faces, Outfits } from "./LookPicker.js";

/** The line under a paper's title. */
export const SUBS: Partial<Record<SpotId, string>> = {
  wardrobe: "What you wear on Sunday is on television.",
  look: "Who you are, and what they say about you.",
  headsets: "What you do yourself, and what your staff does.",
  lights: "How the game looks and moves.",
};

/** What is said of the things that are not open yet. */
export const SHUT_WORDS: Partial<Record<SpotId, string>> = {
  contract: "Your years, your money and what your owner wants for it. It opens with the owner, in a later build.",
  tree: "Who taught you and who worked for you. It fills up when coaches move between teams, in a later build.",
  phone: "Who calls you, and whom you call back. It rings in a later build.",
};

/** Who calls the plays, for the line under the headsets. */
export function callsSay(hub: HubView): string {
  const holder = hub.duties.find((d) => d.duty === "PLAY_CALLING")?.holder;
  if (holder === "YOU") return "You call the plays";
  return holder === "ASK" ? "Your staff calls, and asks you when it matters" : "Your staff calls the plays";
}

export function jobWord(hub: HubView): string {
  if (hub.you.mode !== "HEAD_COACH") return "Assistant coach";
  return hub.you.seats.includes("GM") ? "Head coach and general manager" : "Head coach";
}

interface Dressing {
  look: Look;
  onLook: (look: Look) => void;
  colors: Colors | undefined;
  /** The host did not take your last pick. */
  refused: boolean;
}

const Refused = ({ on }: { on: boolean }) => (
  <p className="refused" role="status">{on ? "The game did not save that. You are back in what you had." : ""}</p>
);

export function WardrobePaper({ look, onLook, colors, refused }: Dressing) {
  return (
    <>
      <Refused on={refused} />
      <Outfits value={look} onChange={onLook} colors={colors} />
      <p>{outfitOf(look).says}</p>
    </>
  );
}

export function LookPaper({ hub, look, onLook, colors, refused, said }: Dressing & { hub: HubView; said?: ReactNode }) {
  return (
    <>
      <p className="coach-name"><strong>{hub.you.coachName}</strong><span>{jobWord(hub)}, {hub.you.team.name}</span></p>
      <Refused on={refused} />
      <Faces value={look} onChange={onLook} colors={colors} />
      {said}
    </>
  );
}

/** What the town says of you, by the mirror. */
export function SaidOfYou({ news }: { news: CityNews }) {
  const lines = aboutYou(news.views.PUBLIC, whenOf(news));
  return lines.length === 0 ? null : <ul className="said-of-you">{lines.map(({ who, says }) => <li key={who}><b>{who}</b><span>{says}.</span></li>)}</ul>;
}

export const HeadsetsPaper = ({ hub }: { hub: HubView }) => <Duties hub={hub} />;

export function LightsPaper({ settings, onSettings, sky, onSky }: {
  settings: Settings;
  onSettings: (s: Settings) => void;
  sky: Sky;
  onSky: (sky: Sky) => void;
}) {
  return (
    <div className="switches">
      <PicturesRow settings={settings} onChange={onSettings} />
      <MotionRow settings={settings} onChange={onSettings} />
      <ReplaysRow settings={settings} onChange={onSettings} />
      <TextSizeRow settings={settings} onChange={onSettings} />
      <LookRow settings={settings} onChange={onSettings} />
      <Toggle label="After dark" on={sky.night} set={(night) => onSky({ ...sky, night })} />
      <Toggle label="Rain" on={sky.rain} set={(rain) => onSky({ ...sky, rain })} />
      <p className="meta">Saving, tips and the rest are under Settings.</p>
    </div>
  );
}
