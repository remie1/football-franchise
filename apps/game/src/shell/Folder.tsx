/** A team's folder where something else was, with the way back to it. */
import { useRef, useState, type ReactNode } from "react";
import type { HubView, TeamLabel } from "@ff/contracts";
import { TeamFolder, TeamTitle } from "./TeamFolder.js";
import { useView, type Send } from "./useView.js";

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

/** "the Film Room", for the middle of a sentence. */
const within = (name: string): string => name.replace(/^The /, "the ");

/**
 * A paper on which a team's name opens that team's folder in its place; the paper stays behind the folder, so it is as it
 * was on the way back. `name` is the paper's own, for the button.
 */
export function Foldered({ name, hub, send, children }: { name: string; hub: HubView; send: Send; children: (onTeam: (team: TeamLabel) => void) => ReactNode }) {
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
      <div hidden={team !== null}>{children(openTeam)}</div>
    </div>
  );
}
