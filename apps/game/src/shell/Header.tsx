/** Along the top of every place: your club, the places' names, and the week ahead. */
import type { HubView } from "@ff/contracts";
import { PLACE_NAMES, type PlaceId } from "./place.js";
import { TeamMark } from "./TeamMark.js";

/** A place's name. "The" is not shown where the row is short of room, but is still read out. */
function Name({ name }: { name: string }) {
  return name.startsWith("The ") ? <><span className="the">The </span>{name.slice(4)}</> : <>{name}</>;
}

export function Header({ hub, record, ahead, place, playing, onPlace, onStadium }: {
  hub: HubView;
  record: string;
  ahead: string;
  place: PlaceId;
  playing: boolean;
  onPlace: (place: PlaceId) => void;
  /** Goes to the Stadium, where your last game is; absent while there is none to see. */
  onStadium?: (() => void) | undefined;
}) {
  const names = PLACE_NAMES.map(([id, name]) => (
    <button key={id} aria-current={id === place ? "page" : undefined} disabled={playing} onClick={() => onPlace(id)}><Name name={name} /></button>
  ));
  return (
    <header className="room-top">
      <div className="club" data-keep-clear>
        <TeamMark team={hub.you.team} size={52} />
        <div><b>{hub.you.team.name}</b><span>{record}</span></div>
      </div>
      <nav className="places" aria-label="Places" data-keep-clear>
        {names.slice(0, -1)}
        {onStadium !== undefined && <button disabled={playing} onClick={onStadium}><Name name="The Stadium" /></button>}
        {names.at(-1)}
      </nav>
      <div className="week-ahead" data-keep-clear><b>{ahead}</b><span>{hub.calendar.season} season</span></div>
    </header>
  );
}
