/**
 * The Building, your team's practice facility (ADR-109): the great hall, the five rooms that open off it, the doors that
 * stay shut, and the grounds seen from above. The drawing is BuildingStage's and what a room says is the room's own
 * (rooms/); here are the names in the picture, the walking, and the sheets of paper. Without its pictures (`stage` null)
 * the same rooms are a list on a sheet.
 */
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import type { HostChoice, HubView, TeamLabel } from "@ff/contracts";
import { DOORS, NAMES, type Door, type Inside, type Where } from "../scenes/building.js";
import type { BuildingStage } from "../scenes/BuildingStage.js";
import { DOORS as YARD_DOORS, NAMES as YARD_NAMES } from "../scenes/grounds.js";
import { Labels } from "../scenes/labels.js";
import { pause, type Place, type Views } from "./place.js";
import { ROOM_IDS, ROOMS } from "./rooms/index.js";
import type { Look, RoomNews } from "./rooms/room.js";
import { Sheet, type Frame } from "./Sheet.js";
import { TeamFolder, TeamTitle } from "./TeamFolder.js";
import { useView, type Send } from "./useView.js";
import { WallPresses } from "./WallPresses.js";
import { Walls } from "./Walls.js";
import { noGameLeft } from "./words.js";

/** Where you stand when nothing is picked up. */
type Stands = Extract<Where, "hall" | "above">;

const PLACES: Readonly<Record<Stands, { doors: readonly Door[]; names: Readonly<Record<string, string>>; back: string }>> = {
  hall: { doors: DOORS, names: NAMES, back: "Back to the hall" },
  above: { doors: YARD_DOORS, names: YARD_NAMES, back: "Back to the grounds" },
};
const nameOf = (id: string): string => NAMES[id] ?? YARD_NAMES[id] ?? "";
const isRoom = (id: string): id is Inside => Object.hasOwn(ROOMS, id);
/** "the Film Room", for the middle of a sentence. */
const within = (name: string): string => name.replace(/^The /, "the ");

const WAITS: Readonly<Record<string, string>> = {
  draft: "The draft board, the scouts and your picks. It opens with the offseason, in a later build.",
  gm: "Contracts, trades and the salary cap. The door opens when those are in the game, in a later build.",
  owner: "What the owner thinks of your season, and of you. It opens in a later build.",
  weight: "Who is getting stronger, and who has to. It opens with practice plans, in a later build.",
  indoor: "What the team works on during the week. Practice plans come in a later build.",
  practice: "What the team works on during the week. Practice plans come in a later build.",
  dining: "Where the team sits together, and where you hear how it feels. It opens in a later build.",
  equipment: "Helmets, jerseys and pads. It opens in a later build.",
  buses: "They leave for every away game. There is nothing to do here yet.",
  gate: "Fans and reporters wait here. It opens with the news, in a later build.",
  city: "The city around your team is the next place to open.",
};

/** What is said at a door that stays shut; at the Stadium, while there is no game of yours to see. */
export function shutWords(id: string, hub: HubView): string {
  if (id !== "stadium") return WAITS[id] ?? "";
  return noGameLeft(hub) ? "Your season's games are over." : "Your games are played here. Press Advance to play the next one.";
}

/** What stands under a door's name. */
export function doorSays(door: Door, news: RoomNews, film: boolean): string {
  if (isRoom(door.id)) return ROOMS[door.id].says(news);
  if (door.into === "hall") return "Back inside";
  if (door.id === "stadium") return film ? "Watch your last game" : "Your games are played here";
  return "Not open yet";
}
/** Drawn fainter. */
export const isShut = (door: Door): boolean => door.into === undefined && door.id !== "stadium";

export interface BuildingProps extends RoomNews {
  stage: BuildingStage | null;
  /** A room or a shut door, by its name. */
  open: string | null;
  onOpen: (id: string | null) => void;
  above: boolean;
  onAbove: (above: boolean) => void;
  send: Send;
  still: boolean;
  playing: boolean;
  films: ReadonlySet<string>;
  onWatch: (film: string) => void;
  /** Sends one of your choices; true when the host took it. */
  onSet?: (choice: HostChoice) => Promise<boolean>;
  /** To your last game; absent while there is none to see. */
  onStadium: (() => void) | undefined;
  onOffice: () => void;
}

export const Building = forwardRef<Place, BuildingProps>(function Building(props, ref) {
  const { stage, still } = props;
  useImperativeHandle(ref, () => ({
    kickoff: () => pause(still || stage === null ? 0 : 1400),
    whistle: () => Promise.resolve(),
    home: () => {},
  }), [stage, still]);
  return stage === null ? <OnPaper {...props} /> : <InPictures {...props} stage={stage} />;
});

const NOTHING: Look = {};
/** What is looked at on the open paper; nothing again once it is put down. */
function useLooked(open: string | null): [Look, (look: Look) => void] {
  const [look, setLook] = useState<Look>(NOTHING);
  if (open === null && look !== NOTHING) setLook(NOTHING);
  return [look, setLook];
}

/** The walk back waiting for each stage, after its screen was left. */
const goingBack = new WeakMap<BuildingStage, ReturnType<typeof setTimeout>>();

/** Once another place has faded in over this one, stand where you stood: nobody sees it, and it is so on your return. */
function useStepBack(stage: BuildingStage, where: Stands): void {
  const to = useRef(where);
  to.current = where;
  useEffect(() => {
    clearTimeout(goingBack.get(stage));
    return () => void goingBack.set(stage, setTimeout(() => void stage.go(to.current), 1000));
  }, [stage]);
}

/**
 * Walks to where you stand whenever nothing is picked up, and says where the names may go: only once the picture shows
 * that place, and nowhere while something is open.
 */
function useStanding(stage: BuildingStage, open: string | null, where: Stands, onAbove: (above: boolean) => void): Stands | null {
  const [placed, setPlaced] = useState<Stands | null>(null);
  useEffect(() => {
    if (open !== null) { setPlaced(null); return; }
    let live = true;
    if (stage.where !== where) setPlaced(null);
    void stage.go(where).then((there) => {
      if (!live) return;
      if (there) setPlaced(where);
      // The way there can't be shown: stay where the picture is.
      else if (stage.where === "hall" || stage.where === "above") onAbove(stage.where === "above");
    });
    return () => { live = false; };
  }, [stage, open, where, onAbove]);
  return open === null && placed === where ? placed : null;
}

function InPictures({ stage, hub, views, open, onOpen, above, onAbove, send, still, playing, films, onWatch, onSet, onStadium }: BuildingProps & { stage: BuildingStage }) {
  const where: Stands = above ? "above" : "hall";
  const [look, onLook] = useLooked(open);
  useStepBack(stage, where);
  const placed = useStanding(stage, open, where, onAbove);
  const names = useRef<HTMLDivElement>(null);
  const { back } = PLACES[where];
  const close = (): void => onOpen(null);

  const pick = (door: Door): void => {
    stage.point(null);
    if (door.into === "hall") {
      onAbove(false);
      names.current?.closest(".desk-room")?.querySelector<HTMLElement>(".from-above")?.focus();
    } else if (door.id === "stadium" && onStadium !== undefined) onStadium();
    else onOpen(door.id);
  };
  const room = open !== null && isRoom(open) ? open : null;
  // The room the camera has walked into: what lies on its wall can be laid there.
  const [stood, setStood] = useState<Inside | null>(null);
  if (room === null && stood !== null) setStood(null);
  return (
    <>
      <Walls stage={stage} hub={hub} views={views} look={look} still={still} />
      <Doors box={names} stage={stage} where={where} placed={placed !== null} news={{ hub, views }} film={onStadium !== undefined} onPick={pick} />
      <div className="step-out" hidden={open === null || playing} onClick={close} />
      {room !== null && stood === room && !playing && <WallPresses id={room} stage={stage} hub={hub} views={views} onLook={onLook} />}
      {room !== null && (
        <Sheet key={room} title={ROOMS[room].name} sub={ROOMS[room].sub({ hub, views })} back={back} onClose={close}
          go={(to) => {
            if (to === null) return undefined;
            const walk = stage.go(room, to);
            void walk.then((there) => { if (there) setStood(room); });
            return walk;
          }}>
          <RoomPage id={room} hub={hub} views={views} send={send} look={look} onLook={onLook} films={films} onWatch={onWatch} {...(onSet === undefined ? {} : { onSet })} />
        </Sheet>
      )}
      {open !== null && room === null && (
        <Sheet key={open} title={nameOf(open)} back={back} onClose={close} go={(to: Frame | null) => { if (to !== null) stage.goTo(open, to); }}>
          <p>{shutWords(open, hub)}</p>
        </Sheet>
      )}
    </>
  );
}

/** The names in the picture. Their buttons are there at once, for the keyboard; they show once they are on their things. */
function Doors({ box, stage, where, placed, news, film, onPick }: {
  box: React.RefObject<HTMLDivElement>;
  stage: BuildingStage;
  where: Stands;
  placed: boolean;
  news: RoomNews;
  /** There is a game of yours to see. */
  film: boolean;
  onPick: (door: Door) => void;
}) {
  const { doors, names } = PLACES[where];
  useLayoutEffect(() => {
    if (!placed) return;
    const labels = new Labels(stage.scene, () => Array.from(document.querySelectorAll("[data-keep-clear]")), { waits: true });
    const buttons = Array.from(box.current!.children) as HTMLElement[];
    labels.set(doors.map((d, i) => ({ el: buttons[i]!, at: d.at, left: d.left ?? false })));
    return () => labels.free();
  }, [stage, box, doors, placed]);
  const point = (id: string | null): void => { if (where === "above") stage.point(id); };
  return (
    <div ref={box} key={where} className={`spots doors ${placed ? "" : "unplaced"}`} data-drags-room>
      {doors.map((d) => (
        <button key={d.id} data-spot={d.id} className={`spot ${isShut(d) ? "shut" : ""}`} onClick={() => onPick(d)}
          onPointerEnter={() => point(d.id)} onPointerLeave={() => point(null)} onBlur={() => point(null)}
          onFocus={(e) => {
            point(d.id);
            if (placed && e.currentTarget.classList.contains("off")) stage.scene.face(d.at);
          }}>
          <i /><span><b>{names[d.id]}</b><em>{doorSays(d, news, film)}</em></span>
        </button>
      ))}
    </div>
  );
}

/** Without the pictures: the rooms as a list, and each room's paper. */
function OnPaper({ hub, views, open, onOpen, send, films, onWatch, onSet, onOffice }: BuildingProps) {
  const [look, onLook] = useLooked(open);
  const room = open !== null && isRoom(open) ? open : null;
  if (room !== null) {
    return (
      <Sheet key={room} title={ROOMS[room].name} sub={ROOMS[room].sub({ hub, views })} back="Back to the Building" go={() => {}} onClose={() => onOpen(null)}>
        <RoomPage id={room} hub={hub} views={views} send={send} look={look} onLook={onLook} films={films} onWatch={onWatch} {...(onSet === undefined ? {} : { onSet })} />
      </Sheet>
    );
  }
  return (
    <Sheet key="list" title="The Building" back="Back to the office" go={() => {}} onClose={onOffice}>
      <RoomList news={{ hub, views }} onPick={onOpen} />
    </Sheet>
  );
}

export function RoomList({ news, onPick }: { news: RoomNews; onPick: (id: Inside) => void }) {
  return (
    <ul className="room-list">
      {ROOM_IDS.map((id) => {
        const says = ROOMS[id].says(news);
        return (
          <li key={id}>
            <button type="button" data-spot={id} onClick={() => onPick(id)}>
              <b>{ROOMS[id].name}</b>{says !== "" && <span>{says}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * A room's paper. A team's name on it opens that team's folder in its place; the paper stays behind the folder, so it is
 * as it was on the way back.
 */
export function RoomPage({ id, hub, views, send, look, onLook, films, onWatch, onSet }: RoomNews & {
  id: Inside;
  send: Send;
  look: Look;
  onLook: (look: Look) => void;
  films: ReadonlySet<string>;
  onWatch: (film: string) => void;
  onSet?: (choice: HostChoice) => Promise<boolean>;
}) {
  const { Paper, name } = ROOMS[id];
  const [team, setTeam] = useState<TeamLabel | null>(null);
  const page = useRef<HTMLDivElement>(null);
  /** The team's name the folder was opened from, and how far down the sheet was then. */
  const from = useRef<{ link: HTMLElement | null; top: number }>({ link: null, top: 0 });
  const openTeam = (t: TeamLabel): void => {
    from.current = { link: document.activeElement as HTMLElement | null, top: page.current?.closest(".paper")?.scrollTop ?? 0 };
    setTeam(t);
  };
  const leaveTeam = (): void => {
    setTeam(null);
    // After the paper is shown again.
    requestAnimationFrame(() => {
      const sheet = page.current?.closest(".paper");
      if (sheet) sheet.scrollTop = from.current.top;
      if (from.current.link?.isConnected) from.current.link.focus({ preventScroll: true });
    });
  };
  return (
    <div ref={page}>
      {team !== null && <Folder key={String(team.team)} team={team} back={`Back to ${within(name)}`} hub={hub} send={send} onBack={leaveTeam} />}
      <div hidden={team !== null}>
        <Paper hub={hub} views={views} send={send} look={look} onLook={onLook} films={films} onWatch={onWatch} onTeam={openTeam} {...(onSet === undefined ? {} : { onSet })} />
      </div>
    </div>
  );
}

/** A team's folder where something else was, with the way back over it. */
export function Folder({ team, back, hub, send, onBack }: { team: TeamLabel; back: string; hub: HubView; send: Send; onBack: () => void }) {
  const standings = useView(send, "STANDINGS", hub);
  return (
    <>
      <button type="button" className="folder-back" autoFocus onClick={onBack}>{back}</button>
      <TeamTitle team={team} standings={standings ?? null} />
      <TeamFolder team={team} yours={team.team === hub.you.team.team} hub={hub} send={send} />
    </>
  );
}

/** What the rooms are about, asked for on the spot: for a screen that does not keep the news itself. */
export function useRoomViews(send: Send, hub: HubView): Views {
  const got = {
    SCHEDULE: useView(send, "SCHEDULE", hub), STANDINGS: useView(send, "STANDINGS", hub), ROSTER: useView(send, "ROSTER", hub),
    DEPTH_CHART: useView(send, "DEPTH_CHART", hub), STAFF: useView(send, "STAFF", hub), TEAM_LOG: useView(send, "TEAM_LOG", hub),
  };
  return Object.fromEntries(Object.entries(got).filter(([, view]) => view !== undefined));
}
