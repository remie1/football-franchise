/** Along the top of every place: your club, the places' names, and the week ahead. */
import type { HubView } from "@ff/contracts";
import { PLACE_NAMES, type PlaceId } from "./place.js";
import { TeamMark } from "./TeamMark.js";

export function Header({ hub, record, ahead, place, playing, onPlace }: {
  hub: HubView;
  record: string;
  ahead: string;
  place: PlaceId;
  playing: boolean;
  onPlace: (place: PlaceId) => void;
}) {
  return (
    <header className="room-top">
      <div className="club" data-keep-clear>
        <TeamMark team={hub.you.team} size={52} />
        <div><b>{hub.you.team.name}</b><span>{record}</span></div>
      </div>
      <nav className="places" aria-label="Places" data-keep-clear>
        {PLACE_NAMES.map(([id, name]) => (
          <button key={id} aria-current={id === place ? "page" : undefined} disabled={playing} onClick={() => onPlace(id)}>{name}</button>
        ))}
      </nav>
      <div className="week-ahead" data-keep-clear><b>{ahead}</b><span>{hub.calendar.season} season</span></div>
    </header>
  );
}
