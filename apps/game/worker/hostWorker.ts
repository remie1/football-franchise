/**
 * The game host's worker (ADR-098 §3, §5): the one place the game imports `@ff/host`. It runs the
 * host off the page's main thread, so the screens never freeze while a week plays, and passes
 * messages only: a numbered `HostCommand` in, the same number and the `HostReply` out. The screens
 * (`src/`) import nothing but `@ff/contracts`.
 */
import type { HostCommand } from "@ff/contracts";
import { createHost } from "@ff/host";

const host = createHost();

self.onmessage = (e: MessageEvent<{ id: number; command: HostCommand }>) => {
  const { id, command } = e.data;
  self.postMessage({ id, reply: host.handle(command) });
};
