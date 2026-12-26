/**
 * The screens' side of the game host (ADR-098 §4): send a command, get its reply. It pairs each reply
 * with its command by number, so two screens asking at once never get each other's answers. It knows
 * nothing of the host itself, only the messages (contracts H1).
 */
import type { HostCommand111 as HostCommand, HostReply } from "@ff/contracts";   // TRIAL (pending111.d.ts)

/** What the client needs of a worker: a real `Worker`, or a stand-in in tests. */
export interface MessagePort {
  postMessage(message: { id: number; command: HostCommand }): void;
  onmessage: ((e: { data: { id: number; reply: HostReply } }) => void) | null;
}

export interface HostClient {
  send(command: HostCommand): Promise<HostReply>;
  /** Commands sent and not yet answered (the screens show "playing…" while one is out). */
  pending(): number;
}

export function createHostClient(port: MessagePort): HostClient {
  let next = 1;
  const waiting = new Map<number, (reply: HostReply) => void>();
  port.onmessage = (e) => {
    const done = waiting.get(e.data.id);
    if (done === undefined) return;
    waiting.delete(e.data.id);
    done(e.data.reply);
  };
  return {
    send(command) {
      const id = next++;
      return new Promise<HostReply>((resolve) => {
        waiting.set(id, resolve);
        port.postMessage({ id, command });
      });
    },
    pending: () => waiting.size,
  };
}

/** The real thing: the host's worker, started from `worker/hostWorker.ts`. */
export function startHost(): HostClient {
  const worker = new Worker(new URL("../../worker/hostWorker.ts", import.meta.url), { type: "module" });
  return createHostClient(worker as unknown as MessagePort);
}
