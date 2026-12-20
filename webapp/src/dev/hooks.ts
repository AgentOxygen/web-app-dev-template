// window.app: what tools/browser needs from the page (contract in docs/llm/webapp.md).
// Entities are things a click can hit: DOM elements carrying data-app="<type>:<name>", plus
// anything registered here (canvas and 3D objects publish their projected screen bounds).

import { commands, dispatch, logHead, logSince, type Cmd } from "../bus";

export type Bounds = { x: number; y: number; w: number; h: number };
type Entity = { id: string; bounds: () => Bounds | null };

const entities = new Map<string, Entity>();
const idleChecks: (() => boolean)[] = [];
let stateFn: () => unknown = () => ({});
let ready = false;

/** `bounds` returns CSS pixels relative to the viewport, or null while hidden. */
export function register(id: string, bounds: () => Bounds | null) {
  entities.set(id, { id, bounds });
}

export function unregister(id: string) {
  entities.delete(id);
}

/** The page is idle when every check passes (no animation running, no load in flight). */
export function addIdleCheck(fn: () => boolean) {
  idleChecks.push(fn);
}

export function setStateFn(fn: () => unknown) {
  stateFn = fn;
}

export function markReady() {
  ready = true;
}

function clip(b: Bounds | null): Bounds | null {
  if (!b) return null;
  const x = Math.max(0, b.x);
  const y = Math.max(0, b.y);
  const w = Math.min(innerWidth, b.x + b.w) - x;
  const h = Math.min(innerHeight, b.y + b.h) - y;
  return w > 0 && h > 0 ? { x, y, w, h } : null;
}

function all(): Entity[] {
  const dom = [...document.querySelectorAll<HTMLElement>("[data-app]")].map((el) => ({
    id: el.dataset.app!,
    bounds: () => {
      if (!el.checkVisibility()) return null;
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height };
    },
  }));
  return [...dom, ...entities.values()];
}

function query(q: { id?: string; type?: string } = {}) {
  return all()
    .filter((e) => (q.id === undefined || e.id === q.id) && (q.type === undefined || e.id.split(":")[0] === q.type))
    .map((e) => {
      const bounds = e.bounds();
      return { id: e.id, type: e.id.split(":")[0], bounds, visibleBounds: clip(bounds) };
    });
}

export function installHooks() {
  (window as unknown as { app: unknown }).app = {
    get ready() {
      return ready;
    },
    get idle() {
      return idleChecks.every((fn) => fn());
    },
    head: logHead,
    log: logSince,
    query,
    dispatch: (c: Cmd) => dispatch(c, "api"),
    state: () => stateFn(),
    help: commands,
  };
}
