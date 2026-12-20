// The command bus: every interaction is a named command, so a script can do whatever a mouse
// does (window.app.dispatch) and the log proves which handler ran and who asked.

export type Cmd = { cmd: string; [arg: string]: unknown };
export type Result = { ok: true; value?: unknown } | { ok: false; error: string };
export type Source = "ui" | "keyboard" | "url" | "api";
export type LogEntry = { n: number; kind: string; [field: string]: unknown };

const handlers = new Map<string, (c: Cmd) => unknown>();
const entries: LogEntry[] = [];
const MAX_ENTRIES = 1000;
let head = 0;

export function command(name: string, fn: (c: Cmd) => unknown) {
  handlers.set(name, fn);
}

export function commands(): string[] {
  return [...handlers.keys()].sort();
}

export function log(kind: string, fields: Record<string, unknown> = {}) {
  entries.push({ n: ++head, kind, ...fields });
  if (entries.length > MAX_ENTRIES) entries.shift();
}

/** Never throws: a failure is a logged `{ok: false}`, which is still proof the input reached a handler. */
export function dispatch(c: Cmd, source: Source = "ui"): Result {
  const fn = handlers.get(c.cmd);
  let result: Result;
  if (!fn) result = { ok: false, error: `unknown command "${c.cmd}"` };
  else {
    try {
      result = { ok: true, value: fn(c) };
    } catch (err) {
      result = { ok: false, error: String(err) };
    }
  }
  log("command", { cmd: c.cmd, source, result });
  return result;
}

export function logSince(n: number): LogEntry[] {
  return entries.filter((e) => e.n > n);
}

export function logHead(): number {
  return head;
}
