/** Asking the host for what a window shows. */
import { useEffect, useState } from "react";
import type { GameId, HostCommand109 as HostCommand, HostReply, HostView109 as HostView, HubView, SeasonWeek, TeamId } from "@ff/contracts";   // TRIAL (pending109.d.ts)

/** TRIAL (pending109.d.ts): contracts' own once ADR-109's edits are in. */
export type HostWindow = HostView["window"];
export type Send = (command: HostCommand) => Promise<HostReply>;
type Views = { [V in HostView as V["window"]]: V["view"] };
export type ViewOf<W extends HostWindow> = Views[W];
/** Whose, when or which, for the windows that can show any team, any week or any game. Without them: yours, the week that comes next, your last game. */
export interface Asked {
  team?: TeamId | undefined;
  week?: SeasonWeek | undefined;
  game?: GameId | undefined;
}

/** What one window shows; undefined when the host could not answer (`send` has said why). */
export async function ask<W extends HostWindow>(send: Send, window: W, { team, week, game }: Asked = {}): Promise<ViewOf<W> | undefined> {
  const reply = await send({ kind: "VIEW", window, ...(team === undefined ? {} : { team }), ...(week === undefined ? {} : { week }), ...(game === undefined ? {} : { game }) } as HostCommand);
  return reply.kind === "VIEW" && (reply.view as HostView).window === window ? (reply.view.view as ViewOf<W>) : undefined;
}

/**
 * What a window shows now: asked for when it opens, when something else is asked for, and when the league has moved
 * on (`hub` is another one). The last answer stays until the next is there; undefined before the first.
 */
export function useView<W extends HostWindow>(send: Send, window: W, hub: HubView, { team, week }: Asked = {}): ViewOf<W> | undefined {
  const [got, setGot] = useState<{ window: W; view: ViewOf<W> }>();
  useEffect(() => {
    let live = true;
    void ask(send, window, { team, week }).then((view) => { if (live && view !== undefined) setGot({ window, view }); });
    return () => { live = false; };
    // `send` is another function each time the shell draws; the week goes by what it says.
  }, [window, hub, team, week?.kind, week?.week]);
  return got?.window === window ? got.view : undefined;
}
