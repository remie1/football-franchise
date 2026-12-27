/** A make-believe page: elements that keep what they are told, for what has no need of a browser to be tried. */
import { vi } from "vitest";

export interface Made {
  tag: string;
  hidden: boolean;
  src: string;
  className: string;
  children: Made[];
  style: Record<string, string> & { setProperty(name: string, value: string): void };
}

export function element(tag: string): Made {
  const style = { setProperty(this: Record<string, unknown>, name: string, value: string) { this[name] = value; } } as unknown as Made["style"];
  const made = {
    tag, hidden: false, src: "", className: "", textContent: "", width: 1600, height: 900, clientWidth: 1600, clientHeight: 900, children: [] as Made[], style,
    append(...more: Made[]) { made.children.push(...more); },
    remove: () => {},
    setAttribute: () => {},
    getAttribute: () => null,
    addEventListener: () => {},
    decode: () => Promise.resolve(),
  };
  return made;
}

/** Stands in for the page until the globals are given back. */
export function page(): void {
  vi.stubGlobal("document", { createElement: element, createElementNS: (_: string, tag: string) => element(tag) });
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
  vi.stubGlobal("cancelAnimationFrame", () => {});
}
