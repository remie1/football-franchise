/**
 * Your dressing room under the stands (ADR-111): you in front of the mirrors, and the things around you. The
 * drawing is YouStage's; here are the names in the picture and the sheets of paper. Without its pictures
 * (`stage` null) the same things are a list on a sheet. How you look changes nothing in the game.
 */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import type { HostCommand111 as HostCommand, HubView, You111 } from "@ff/contracts";   // TRIAL (pending111.d.ts)
import { SPOTS, colorsOf, faceOf, lookOf, outfitOf, spotOf, type Look, type SpotId } from "../scenes/you.js";
import type { YouStage } from "../scenes/YouStage.js";
import { doorSays, shutWords } from "./Building.js";
import { pause, type Place, type Sky } from "./place.js";
import type { Settings } from "./settings.js";
import { Sheet, type Frame } from "./Sheet.js";
import { Spots } from "./Spots.js";
import { HeadsetsPaper, LightsPaper, LookPaper, SHUT_WORDS, SUBS, WardrobePaper, callsSay } from "./you/papers.js";

export type YouChoice = Extract<HostCommand, { kind: "SET" }>["choice"];

export interface YouProps {
  stage: YouStage | null;
  hub: HubView;
  /** One of the things in the room, by its name. */
  open: string | null;
  onOpen: (id: string | null) => void;
  still: boolean;
  playing: boolean;
  settings: Settings;
  onSettings: (settings: Settings) => void;
  sky: Sky;
  onSky: (sky: Sky) => void;
  /** Sends one of your choices; true when the host took it. */
  onSet?: (choice: YouChoice) => Promise<boolean>;
  /** To your last game; absent while there is none to see. */
  onStadium: (() => void) | undefined;
  onOffice: () => void;
  /** What fans and writers say about you. */
  said?: ReactNode;
}

export const You = forwardRef<Place, YouProps>(function You(props, ref) {
  const { stage, still } = props;
  useImperativeHandle(ref, () => ({
    kickoff: () => pause(still || stage === null ? 0 : 1400),
    whistle: () => Promise.resolve(),
    home: () => {},
  }), [stage, still]);
  const coach = useCoach(props);
  return stage === null ? <OnPaper {...props} coach={coach} /> : <InPictures {...props} stage={stage} coach={coach} />;
});

interface Coach {
  look: Look;
  pick: (look: Look) => void;
  refused: boolean;
}

/** The command a pick sends. */
export const lookChoice = (look: Look): YouChoice => ({ kind: "LOOK", look: { face: look.face, outfit: look.outfit } });

/** How you look: as the host has it, or as you have just picked it, which shows at once. */
function useCoach({ stage, hub, open, onSet }: YouProps): Coach {
  const saved = lookOf((hub.you as You111).look);
  const [picked, setPicked] = useState<Look | null>(null);
  const [refused, setRefused] = useState(false);
  const look = picked ?? saved;
  const asked = useRef(0);
  if (open === null && refused) setRefused(false);
  // What the host has now is what counts from here on.
  useEffect(() => setPicked(null), [saved.face, saved.outfit]);
  useEffect(() => void stage?.dress(look), [stage, look.face, look.outfit]);
  useEffect(() => stage?.wear(hub.you.team), [stage, hub.you.team]);
  const pick = (next: Look): void => {
    if (next.face === look.face && next.outfit === look.outfit) return;
    const mine = ++asked.current;
    setRefused(false);
    setPicked(next);
    void onSet?.(lookChoice(next)).then((taken) => {
      if (taken || mine !== asked.current) return;
      setPicked(null);
      setRefused(true);
    });
  };
  return { look, pick, refused };
}

const isSpot = (id: string): id is SpotId => SPOTS.some((s) => s.id === id);

/** What stands under a thing's name. */
export function spotSays(id: SpotId, hub: HubView, look: Look, film: boolean): string {
  switch (id) {
    case "wardrobe": return outfitOf(look).name;
    case "look": return faceOf(look).name;
    case "headsets": return callsSay(hub);
    case "lights": return "Pictures, motion, night and rain";
    case "tunnel": return doorSays({ id: "stadium", at: spotOf(id).at, zoom: spotOf(id).zoom }, { hub, views: {} }, film);
    default: return "Not open yet";
  }
}

/** What is on the paper of one thing. */
export function YouPaper({ id, hub, coach, settings, onSettings, sky, onSky, said }: Pick<YouProps, "hub" | "settings" | "onSettings" | "sky" | "onSky" | "said"> & {
  id: SpotId;
  coach: Coach;
}) {
  const dressing = { look: coach.look, onLook: coach.pick, colors: colorsOf(hub.you.team), refused: coach.refused };
  switch (id) {
    case "wardrobe": return <WardrobePaper {...dressing} />;
    case "look": return <LookPaper {...dressing} hub={hub} said={said} />;
    case "headsets": return <HeadsetsPaper hub={hub} />;
    case "lights": return <LightsPaper settings={settings} onSettings={onSettings} sky={sky} onSky={onSky} />;
    case "tunnel": return <p>{shutWords("stadium", hub)}</p>;
    default: return <p>{SHUT_WORDS[id]}</p>;
  }
}

/** The tunnel leads out, when there is a game to see; everything else is picked up. */
const press = (id: string, onStadium: YouProps["onStadium"], onOpen: YouProps["onOpen"]): void => {
  if (id === "tunnel" && onStadium !== undefined) onStadium();
  else onOpen(id);
};

function InPictures(props: YouProps & { stage: YouStage; coach: Coach }) {
  const { stage, hub, coach, open, onOpen, playing, onStadium } = props;
  const names = useRef<HTMLDivElement>(null);
  const film = onStadium !== undefined;
  const spots = SPOTS.map((s) => ({ id: s.id, at: s.at, on: s.on, left: s.left, name: s.name, says: spotSays(s.id, hub, coach.look, film), shut: s.shut }));
  const picked = open !== null && isSpot(open) ? spotOf(open) : null;
  const close = (): void => onOpen(null);
  return (
    <>
      <Spots box={names} scene={stage.scene} spots={spots} placed={open === null} onPress={(id) => press(id, onStadium, onOpen)} />
      <div className="step-out" hidden={picked === null || playing} onClick={close} />
      {picked !== null && (
        <Sheet key={picked.id} title={picked.name} sub={SUBS[picked.id]} left={picked.at[0] > 0.62} back="Back to the room" onClose={close}
          go={(to: Frame | null) => (to === null ? stage.goTo(null) : stage.goTo(picked.id, to))}>
          <YouPaper {...props} id={picked.id} />
        </Sheet>
      )}
    </>
  );
}

/** Without the pictures: the things as a list, and each one's paper. */
function OnPaper(props: YouProps & { coach: Coach }) {
  const { hub, coach, open, onOpen, onStadium, onOffice } = props;
  if (open !== null && isSpot(open)) {
    return (
      <Sheet key={open} title={spotOf(open).name} sub={SUBS[open]} back="Back to the room" go={() => {}} onClose={() => onOpen(null)}>
        <YouPaper {...props} id={open} />
      </Sheet>
    );
  }
  return (
    <Sheet key="list" title="Your Dressing Room" back="Back to the office" go={() => {}} onClose={onOffice}>
      <ul className="room-list">
        {SPOTS.map((s) => (
          <li key={s.id}>
            <button type="button" data-spot={s.id} className={s.shut === true ? "shut" : ""} onClick={() => press(s.id, onStadium, onOpen)}>
              <b>{s.name}</b><span>{spotSays(s.id, hub, coach.look, onStadium !== undefined)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
