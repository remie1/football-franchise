/**
 * The City (ADR-111): the street down from your stadium, the four places on it that are open, and the doors that wait. The
 * drawing is CityStage's and what a place says is its own (city/); here are the names in the picture, the walking, and
 * the sheets of paper. Without its pictures (`stage` null) the same places are a list on a sheet.
 */
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type { HubView } from "@ff/contracts";
import type { CityStage } from "../scenes/CityStage.js";
import { cityOf, clubName, radioName } from "../scenes/cities.js";
import { DOORS, type StreetDoor } from "../scenes/street.js";
import { shutWords as buildingWords } from "./Building.js";
import { CITY_IDS, CITY_ROOMS } from "./city/index.js";
import type { CityId, CityLook, CityNews } from "./city/room.js";
import { Foldered } from "./Folder.js";
import { pause, type Place, type Views } from "./place.js";
import { Sheet, type Frame } from "./Sheet.js";
import { Spots } from "./Spots.js";
import { useLooked, useStanding, useStepBack } from "./standing.js";
import { useView, type Send } from "./useView.js";
import { CityWalls } from "./Walls.js";

const isRoom = (id: string): id is CityId => Object.hasOwn(CITY_ROOMS, id);

/** What is said at a door that stays shut. */
const WAITS: Readonly<Record<string, string>> = {
  radio: "The weekly show about your team, with callers. It goes on the air in a later build.",
  agents: "Your players' agents have their offices here. The door opens when contracts are in the game, in a later build.",
  club: "Where your owner has dinner, and hears what the town thinks. It opens in a later build.",
};

/** A door's name in your team's city. */
export function doorName(id: string, hub: HubView): string {
  if (isRoom(id)) return CITY_ROOMS[id].name(hub);
  const city = cityOf(hub.you.team.team);
  return id === "radio" ? radioName(city) : id === "club" ? clubName(city) : id === "agents" ? "Agents' Row" : "The Stadium";
}
/** At the Stadium, while there is no game of yours to see, it is what the way there from the grounds says. */
export const shutWords = (id: string, hub: HubView): string => WAITS[id] ?? buildingWords(id, hub);

/** What stands under a door's name. */
export function doorSays({ id }: Pick<StreetDoor, "id">, news: CityNews, film: boolean): string {
  if (isRoom(id)) return CITY_ROOMS[id].says(news);
  if (id === "stadium") return film ? "Watch your last game" : "Your games are played here";
  return "Not open yet";
}

export interface CityProps extends CityNews {
  stage: CityStage | null;
  /** One of the places or a shut door, by its name. */
  open: string | null;
  onOpen: (id: string | null) => void;
  send: Send;
  still: boolean;
  playing: boolean;
  films: ReadonlySet<string>;
  onWatch: (film: string) => void;
  /** To your last game; absent while there is none to see. */
  onStadium: (() => void) | undefined;
  onOffice: () => void;
}

export const City = forwardRef<Place, CityProps>(function City(props, ref) {
  const { stage, still } = props;
  useImperativeHandle(ref, () => ({
    // Long enough to see the street fill up when you play at home.
    kickoff: (yours) => pause(still || stage === null ? 0 : yours?.home === true ? 2800 : 1400),
    whistle: () => Promise.resolve(),
    home: () => {},
  }), [stage, still]);
  return stage === null ? <OnPaper {...props} /> : <InPictures {...props} stage={stage} />;
});

function InPictures({ stage, hub, views, open, onOpen, send, still, playing, films, onWatch, onStadium }: CityProps & { stage: CityStage }) {
  const [look, onLook] = useLooked<CityLook>(open);
  useStepBack(stage, "street");
  const placed = useStanding(stage, open, "street");
  const names = useRef<HTMLDivElement>(null);
  const news = { hub, views };
  const film = onStadium !== undefined;
  const spots = DOORS.map((d) => ({ id: d.id, at: d.at, left: d.left, name: doorName(d.id, hub), says: doorSays(d, news, film), shut: d.into === undefined && d.goes === undefined }));
  const close = (): void => onOpen(null);

  // Counts what has been pressed, so that a walk up to the gates that was broken off does not end inside.
  const pressed = useRef(0);
  useEffect(() => () => { pressed.current++; }, []);
  /** Up the street to the gates, and in once you are there. */
  const toStadium = async (): Promise<void> => {
    const mine = pressed.current;
    stage.goTo("stadium");
    await stage.scene.arrived(0.94);
    if (mine !== pressed.current) return;
    onStadium?.();
    // Back down the street, once nobody sees it.
    setTimeout(() => { if (mine === pressed.current) stage.goTo(null); }, 1000);
  };
  const press = (id: string): void => {
    pressed.current++;
    if (id === "stadium" && film) void toStadium();
    else onOpen(id);
  };
  const room = open !== null && isRoom(open) ? open : null;
  return (
    <>
      <CityWalls stage={stage} hub={hub} views={views} look={look} still={still} />
      <Spots box={names} scene={stage.scene} spots={spots} placed={placed !== null} onPress={press} />
      <div className="step-out" hidden={open === null || playing} onClick={close} />
      {room !== null && (
        <Sheet key={room} title={doorName(room, hub)} sub={CITY_ROOMS[room].sub(news)} back="Back to the street" onClose={close}
          go={(to: Frame | null) => (to === null ? undefined : stage.go(room, to))}>
          <CityPage id={room} hub={hub} views={views} send={send} look={look} onLook={onLook} films={films} onWatch={onWatch} />
        </Sheet>
      )}
      {open !== null && room === null && (
        <Sheet key={open} title={doorName(open, hub)} back="Back to the street" onClose={close} go={(to: Frame | null) => { if (to !== null) stage.goTo(open, to); }}>
          <p>{shutWords(open, hub)}</p>
        </Sheet>
      )}
    </>
  );
}

/** Without the pictures: the places as a list, and each one's paper. */
function OnPaper({ hub, views, open, onOpen, send, films, onWatch, onOffice }: CityProps) {
  const [look, onLook] = useLooked<CityLook>(open);
  const news = { hub, views };
  if (open !== null && isRoom(open)) {
    return (
      <Sheet key={open} title={doorName(open, hub)} sub={CITY_ROOMS[open].sub(news)} back="Back to the street" go={() => {}} onClose={() => onOpen(null)}>
        <CityPage id={open} hub={hub} views={views} send={send} look={look} onLook={onLook} films={films} onWatch={onWatch} />
      </Sheet>
    );
  }
  return (
    <Sheet key="list" title="The City" back="Back to the office" go={() => {}} onClose={onOffice}>
      <ul className="room-list">
        {CITY_IDS.map((id) => {
          const says = CITY_ROOMS[id].says(news);
          return (
            <li key={id}>
              <button type="button" data-spot={id} onClick={() => onOpen(id)}><b>{doorName(id, hub)}</b>{says !== "" && <span>{says}</span>}</button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

/** A place's paper. A team's name on it opens that team's folder in its place. */
export function CityPage({ id, hub, views, send, look, onLook, films, onWatch }: CityNews & {
  id: CityId;
  send: Send;
  look: CityLook;
  onLook: (look: CityLook) => void;
  films: ReadonlySet<string>;
  onWatch: (film: string) => void;
}) {
  const { Paper } = CITY_ROOMS[id];
  return (
    <Foldered name={doorName(id, hub)} hub={hub} send={send}>
      {(onTeam) => <Paper hub={hub} views={views} send={send} look={look} onLook={onLook} films={films} onWatch={onWatch} onTeam={onTeam} />}
    </Foldered>
  );
}

/** What the places on the street are about, asked for on the spot: for a screen that does not keep the news itself. */
export function useCityViews(send: Send, hub: HubView): Views {
  const got = {
    NEWS: useView(send, "NEWS", hub), PUBLIC: useView(send, "PUBLIC", hub),
    SCHEDULE: useView(send, "SCHEDULE", hub), STANDINGS: useView(send, "STANDINGS", hub),
  };
  return Object.fromEntries(Object.entries(got).filter(([, view]) => view !== undefined));
}
