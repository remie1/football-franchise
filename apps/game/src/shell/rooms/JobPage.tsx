/** A job of the lineup on the paper: who is in line for it, what your coordinator says, and your order for it (ADR-110). */
import { useLayoutEffect, useRef, useState } from "react";
import type { ManInLine, PlayerId, Position, PositionOrder, RosterRow } from "@ff/contracts";
import type { Views } from "../place.js";
import { coachSays, doesWord, missing, moved, orderAt, putIn, stepIns, without, yourJob } from "./lineup.js";
import { Range } from "./Range.js";
import { namer, NOT_TOLD, ROLE_WORDS, stepWord, untoldAt } from "./staff.js";
import type { OnOrder } from "./useOrders.js";
import { capital, positionWord } from "./words.js";

/** How many of the others are shown before you ask for everybody. */
const BEST = 8;

const Chevron = ({ up }: { up: boolean }) => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
    <path d={up ? "M3 10l5-5 5 5" : "M3 6l5 5 5-5"} fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

interface Ready {
  order: PositionOrder;
  roster: ReadonlyMap<PlayerId, RosterRow>;
  name: (man: PlayerId) => string;
}

function InLine({ ready, position, views, onMove, onBack }: {
  ready: Ready;
  position: Position;
  views: Views;
  onMove: (man: PlayerId, by: -1 | 1) => void;
  onBack: (man: PlayerId, from: Position) => void;
}) {
  const { order, roster, name } = ready;
  const depth = views.DEPTH_CHART!;
  const spots = depth.lineup.filter((l) => l.spot === position);
  const starting = new Set(spots.flatMap((l) => (l.man === undefined ? [] : [l.man.player])));
  // Where several start, a line under the last of them.
  const edge = spots.length > 1 ? order.men.reduce((at, m, i) => (starting.has(m.player) ? i : at), -1) : -1;
  return (
    <ol className="in-line">
      {order.men.map((m, i) => {
        const man = roster.get(m.player);
        const job = yourJob(depth, m.player);
        const elsewhere = job !== undefined && job !== position ? job : undefined;
        // On both sides of the ball.
        const too = elsewhere !== undefined && starting.has(m.player);
        const does = elsewhere === undefined || too ? doesWord(depth, man, m.player, position) : "";
        const who = name(m.player);
        return (
          <li key={String(m.player)} className={i === edge && i < order.men.length - 1 ? "edge" : ""}>
            <span className="number">{man?.number}</span>
            <div className="who">
              <b>{man?.name ?? who}</b>
              {does !== "" && <span className={missing(man) || man?.injury !== undefined ? "does hurt" : "does"}>{does}</span>}
              {order.coach !== undefined && <Range low={m.says.low} high={m.says.high} />}
              {order.coach !== undefined && <p>{coachSays(m.says)}</p>}
              {elsewhere !== undefined && (
                <p className="away">
                  Starts at {positionWord(elsewhere)}{too ? " too" : ""}, where you put him.
                  <button type="button" aria-label={`Bring ${who} back`} onClick={() => onBack(m.player, elsewhere)}>Bring him back</button>
                </p>
              )}
            </div>
            <span className="movers">
              {i > 0 ? <button type="button" data-move={`${String(m.player)} up`} aria-label={`Move ${who} up`} onClick={() => onMove(m.player, -1)}><Chevron up /></button> : <i />}
              {i < order.men.length - 1
                ? <button type="button" data-move={`${String(m.player)} down`} aria-label={`Move ${who} down`} onClick={() => onMove(m.player, 1)}><Chevron up={false} /></button>
                : <i />}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Others({ ready, needed, views, onPut }: {
  ready: Ready;
  /** Nobody in line can play. */
  needed: boolean;
  views: Views;
  onPut: (man: ManInLine) => void;
}) {
  const [all, setAll] = useState(false);
  const { order, roster, name } = ready;
  const best = (men: readonly ManInLine[]) => men.filter((m) => !missing(roster.get(m.player))).slice(0, BEST);
  // The coach has a word for each man he could see here; of the rest only that they are far off.
  const near = order.others.filter((m) => m.says.gap !== "WELL_BEHIND");
  const far = order.others.filter((m) => m.says.gap === "WELL_BEHIND");
  const close = all ? near : best(near);
  const rest = all ? far : needed && close.length === 0 ? best(far) : [];
  const line = (m: ManInLine, says: boolean) => {
    const man = roster.get(m.player);
    const listed = man === undefined ? "" : capital(positionWord(man.position));
    const does = man === undefined ? "" : doesWord(views.DEPTH_CHART!, man, m.player, man.position);
    return (
      <li key={String(m.player)}>
        <span className="number">{man?.number}</span>
        <div className="who">
          <b>{man?.name ?? name(m.player)}</b>
          <span className={man?.injury === undefined ? "does" : "does hurt"}>{[listed, does].filter((w) => w !== "").join(" · ")}</span>
          {says && order.coach !== undefined && <Range low={m.says.low} high={m.says.high} />}
          {says && order.coach !== undefined && <p>{coachSays(m.says, order.men.length > 0)}</p>}
        </div>
        <button type="button" className="put" aria-label={`Put ${name(m.player)} here`} onClick={() => onPut(m)}>Put him here</button>
      </li>
    );
  };
  return (
    <>
      {close.length > 0 && <ul className="in-line others">{close.map((m) => line(m, true))}</ul>}
      {far.length > 0 && (all || close.length === 0) && (
        <p className="meta far">{close.length === 0 ? "Nobody else comes close to the men in line." : "The others are a long way behind."}</p>
      )}
      {rest.length > 0 && <ul className="in-line others">{rest.map((m) => line(m, false))}</ul>}
      {!all && order.others.length > close.length + rest.length && <button type="button" className="job-more" onClick={() => setAll(true)}>Show everybody</button>}
    </>
  );
}

export function JobPage({ position, views, onOrder, onBack }: {
  position: Position;
  /** With your order as you are making it. */
  views: Views;
  onOrder: OnOrder;
  onBack: () => void;
}) {
  const depth = views.DEPTH_CHART!;
  const order = orderAt(depth, position)!;
  const roster = new Map((views.ROSTER?.players ?? []).map((m) => [m.player, m]));
  const short = namer(views);
  const name = (player: PlayerId): string => {
    const man = roster.get(player);
    return man === undefined ? "him" : short(man);
  };
  const line = order.men.map((m) => m.player);
  const healthy = (player: PlayerId): boolean => !missing(roster.get(player));
  const nobody = !line.some(healthy);
  const [asked, setAsked] = useState<boolean>();
  const open = nobody || asked === true;
  const eleven = depth.lineup.some((l) => l.spot === position);
  const told = untoldAt(views, position);
  const ready: Ready = { order, roster, name };

  const page = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    back.current!.closest(".paper")?.scrollTo(0, 0);
    back.current!.focus({ preventScroll: true });
  }, []);
  /** Where the keyboard is to be once the line is drawn again: a man's button, the other one at an end. */
  const next = useRef<{ man: PlayerId; way: "up" | "down" }>();
  useLayoutEffect(() => {
    const want = next.current;
    if (want === undefined) return;
    next.current = undefined;
    const button = (way: string): HTMLElement | null => page.current!.querySelector(`[data-move="${String(want.man)} ${way}"]`);
    const at = button(want.way) ?? button(want.way === "up" ? "down" : "up");
    at?.focus({ preventScroll: true });
    at?.scrollIntoView({ block: "nearest" });
  });

  const move = (man: PlayerId, by: -1 | 1): void => {
    next.current = { man, way: by < 0 ? "up" : "down" };
    onOrder(position, moved(line, man, by));
  };
  const put = ({ player }: ManInLine): void => {
    const starting = new Set(depth.lineup.flatMap((l) => (l.spot === position && l.man !== undefined ? [l.man.player] : [])));
    next.current = { man: player, way: "up" };
    setAsked(false);
    onOrder(position, putIn(line, player, starting, healthy));
  };
  const bringBack = (man: PlayerId, from: Position): void => {
    next.current = { man, way: "up" };
    onOrder(from, without(orderAt(depth, from)!.men.map((m) => m.player), man));
  };

  return (
    <div ref={page} className="job-page">
      <button ref={back} type="button" className="quiet" onClick={onBack}>The whole lineup</button>
      <header>
        <h2>{capital(positionWord(position))}</h2>
        <span className={`stamp ${order.yours ? "you" : "staff"}`}>{order.yours ? "YOU" : "STAFF"}</span>
      </header>
      {!eleven && <p>Not on the field in your usual eleven.</p>}
      <p>{order.yours ? "You set this job. It stays this way until you give it back." : "Your staff sets this job after every game. Move a man, and it is yours."}</p>
      {stepIns(depth).filter((s) => s.position === position).map((s) => <p key={String(s.man.player)}>{stepWord(s, short)}</p>)}
      {told.length > 0 && (
        <div className="told" role="status">
          {told.map((say) => <p key={say}>{say}</p>)}
          <p className="meta">{NOT_TOLD}</p>
        </div>
      )}
      <h3>In line</h3>
      {order.coach !== undefined && <p className="meta whose-word">How {order.coach.name}, your {ROLE_WORDS[order.coach.role].toLowerCase()}, rates them</p>}
      <InLine ready={ready} position={position} views={views} onMove={move} onBack={bringBack} />
      {nobody ? <h3>Nobody healthy is left here.</h3> : (
        <button type="button" className="job-more" aria-expanded={open} onClick={() => setAsked(!open)}>Somebody else</button>
      )}
      {open && <Others ready={ready} needed={nobody} views={views} onPut={put} />}
      {order.yours && (
        <div className="give-back">
          <button type="button" className="job-more" onClick={() => { back.current!.focus(); onOrder(position, []); }}>Give it back to your staff</button>
          <p className="meta">They decide again after the next game.</p>
        </div>
      )}
    </div>
  );
}
