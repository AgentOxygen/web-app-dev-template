// Runs a JSON playtest against the page with REAL mouse and keyboard input, at the coordinates
// the page publishes through window.app.query(), then reads window.app.log() back to prove the
// input reached a handler. The page side is webapp/src/dev/hooks.ts; the contract and the step
// reference are in docs/llm/webapp.md.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { openPage } from './lib.mjs';

const VAR = /\{\{(\w+)\}\}/g;

/** Replace {{name}} in every string; an unknown name is an error, not an empty string. */
function substitute(value, vars) {
  if (typeof value === 'string')
    return value.replace(VAR, (_, name) => {
      if (!(name in vars)) throw new Error(`no variable {{${name}}} (set it with --var or a "save" step)`);
      return vars[name];
    });
  if (Array.isArray(value)) return value.map((v) => substitute(v, vars));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, substitute(v, vars)]));
  return value;
}

/** True if every key in `want` matches `entry` (recursively for objects). */
function partial(entry, want) {
  return Object.entries(want).every(([k, v]) =>
    v && typeof v === 'object' && entry?.[k] && typeof entry[k] === 'object' ? partial(entry[k], v) : JSON.stringify(entry?.[k]) === JSON.stringify(v),
  );
}

const round = (n) => Math.round(n * 10) / 10;

class Session {
  constructor(s, outDir, prefix) {
    Object.assign(this, { s, page: s.page, outDir, prefix, cursor: 0, window: [], all: [], shots: [] });
  }

  async drain() {
    let head;
    for (let attempt = 0; ; attempt++) {
      try {
        head = await this.page.evaluate(() => window.app.head());
        break;
      } catch (err) {
        // A step may reload the page: wait for the new one to boot.
        if (attempt === 3) throw err;
        await this.page.waitForFunction(() => window.app?.ready, null, { timeout: 30000 });
      }
    }
    if (head < this.cursor) this.cursor = 0; // reloaded: the log numbering restarted
    const fresh = await this.page.evaluate((n) => window.app.log(n), this.cursor);
    if (fresh.length) this.cursor = fresh.at(-1).n;
    this.all.push(...fresh);
    this.window.push(...fresh);
  }

  async entity(id) {
    const found = await this.page.evaluate((id) => window.app.query({ id }), id);
    if (found.length !== 1) throw new Error(`no entity "${id}" on the page (window.app.query({type}) lists them)`);
    if (!found[0].visibleBounds) throw new Error(`"${id}" is not visible (hidden, off-screen or behind something); scroll or open it first`);
    return found[0];
  }

  async point(id, at = {}) {
    const b = (await this.entity(id)).visibleBounds;
    return [b.x + b.w * (at.fx ?? 0.5), b.y + b.h * (at.fy ?? 0.5)];
  }

  /** After input: wait for the page to report idle (animations done, loads landed), then a beat more. */
  async settle(ms = 150) {
    await this.page.waitForFunction(() => window.app.idle, null, { timeout: 15000 }).catch(() => {});
    await this.page.waitForTimeout(ms);
  }

  async run(step) {
    const fn = this[`do_${step.do}`];
    if (!fn) throw new Error(`unknown step "${step.do}"`);
    if (step.do !== 'expect') this.window = []; // `expect log` looks at what the last action caused
    return (await fn.call(this, step)) ?? {};
  }

  async do_wait(s) {
    if ('ms' in s) return void (await this.page.waitForTimeout(s.ms));
    try {
      await this.page.waitForFunction(s.for, null, { timeout: s.timeout ?? 30000 });
    } catch (err) {
      if (err.name !== 'TimeoutError') throw err;
      // Say where the page is, so a stall can be diagnosed from the report alone.
      const where = await this.page.evaluate(() => window.app.state()).catch(() => 'state unavailable');
      throw new Error(`stalled waiting for: ${s.for}  (state: ${JSON.stringify(where)})`);
    }
  }

  async do_click(s) {
    const [x, y] = await this.point(s.target, s.at);
    await this.page.mouse.move(x, y);
    await this.page.mouse.click(x, y, { button: s.button ?? 'left', clickCount: s.count ?? 1 });
    await this.settle(s.settle);
    return { at: { x: round(x), y: round(y) } };
  }

  async do_move(s) {
    const [x, y] = await this.point(s.target, s.at);
    await this.page.mouse.move(x, y, { steps: s.steps ?? 1 });
    await this.settle(s.settle ?? 100);
    return { at: { x: round(x), y: round(y) } };
  }

  async do_drag(s) {
    const [x0, y0] = await this.point(s.from, s.at);
    let [x1, y1] = s.to ? await this.point(s.to) : [x0 + s.by.dx, y0 + s.by.dy];
    if (s.toBy) [x1, y1] = [x1 + (s.toBy.dx ?? 0), y1 + (s.toBy.dy ?? 0)];
    for (const key of s.hold ?? []) await this.page.keyboard.down(key);
    await this.page.mouse.move(x0, y0);
    await this.page.mouse.down();
    await this.page.mouse.move(x1, y1, { steps: s.steps ?? 8 });
    await this.page.mouse.up();
    for (const key of [...(s.hold ?? [])].reverse()) await this.page.keyboard.up(key);
    await this.settle(s.settle);
    return { from: { x: round(x0), y: round(y0) }, to: { x: round(x1), y: round(y1) } };
  }

  async do_type(s) {
    if (s.target) await this.do_click({ target: s.target });
    if (s.clear) {
      await this.page.keyboard.press('ControlOrMeta+A');
      await this.page.keyboard.press('Backspace');
    }
    await this.page.keyboard.type(s.text, { delay: s.delay ?? 20 });
    await this.settle(s.settle);
  }

  async do_press(s) {
    await this.page.keyboard.press(s.key);
    await this.settle(s.settle ?? 100);
  }

  async do_wheel(s) {
    const [x, y] = await this.point(s.target, s.at);
    await this.page.mouse.move(x, y);
    await this.page.mouse.wheel(s.dx ?? 0, s.dy ?? 0);
    await this.settle(s.settle);
  }

  async do_dispatch(s) {
    const result = await this.page.evaluate((c) => window.app.dispatch(c), s.cmd);
    await this.settle(s.settle ?? 100);
    if (!result?.ok && !s.mayFail) throw new Error(`dispatch failed: ${JSON.stringify(result)}`);
    return { result };
  }

  async do_query(s) {
    return { entities: await this.page.evaluate((q) => window.app.query(q), s.q ?? {}) };
  }

  async do_eval(s) {
    return { value: await this.page.evaluate(s.js) };
  }

  async do_expect(s) {
    if (s.log) {
      await this.drain();
      // Only entries since the last action step by default, so an old entry cannot satisfy it.
      const pool = s.since === 'start' ? this.all : this.window;
      const hit = pool.findLast((e) => partial(e, s.log));
      if (!hit) throw new Error(`no log entry matching ${JSON.stringify(s.log)} (saw ${JSON.stringify(pool.map((e) => e.cmd ?? e.kind))})`);
      return { matched: hit };
    }
    if (s.js) {
      const value = await this.page.evaluate(s.js);
      if (!value) throw new Error(`expression was falsy: ${s.js} -> ${JSON.stringify(value)}`);
      return { value };
    }
    if (s.count) {
      const found = await this.page.evaluate((q) => window.app.query(q), s.count.q ?? {});
      if (found.length !== s.count.n) throw new Error(`expected ${s.count.n} entities matching ${JSON.stringify(s.count.q)}, found ${found.length}`);
      return { count: found.length };
    }
    throw new Error('expect needs one of log, js, count');
  }

  async do_screenshot(s) {
    const file = path.resolve(this.outDir, path.dirname(s.out), this.prefix + path.basename(s.out));
    mkdirSync(path.dirname(file), { recursive: true });
    let clip = s.clip && { x: s.clip.x, y: s.clip.y, width: s.clip.w, height: s.clip.h };
    if (s.target) {
      const b = (await this.entity(s.target)).visibleBounds;
      const pad = s.pad ?? 24;
      clip = { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: b.w + 2 * pad, height: b.h + 2 * pad };
    }
    await this.page.screenshot({ path: file, clip });
    this.shots.push(file);
    return { path: file };
  }
}

/** Runs one script in its own browser contexts (one per session) of `browser` and returns the report. */
export async function runScript(browser, script, { url, outDir, vars: cliVars = {} }) {
  const [w, h] = (script.size ?? '1280x800').split('x').map(Number);
  const names = !script.sessions ? ['main'] : Array.isArray(script.sessions) ? script.sessions : Object.keys(script.sessions);
  const multi = Boolean(script.sessions);
  const vars = { ...cliVars };
  const report = { ok: true, steps: [], errors: [], failed_requests: [], screenshots: [] };
  const sessions = {};

  for (const name of names) {
    const target = substitute(url ?? script.sessions?.[name]?.url ?? script.url, vars);
    const t0 = Date.now();
    const s = await openPage(browser, target, { size: [w, h], scale: script.scale ?? 1, ignore: script.ignore ?? [] });
    sessions[name] = new Session(s, outDir, multi ? `${name}-` : '');
    try {
      await s.page.waitForFunction(() => window.app?.ready, null, { timeout: 30000 });
      (report.load_ms ??= {})[name] = Date.now() - t0;
      await sessions[name].drain();
    } catch (err) {
      const r = s.report();
      report.ok = false;
      report.steps.push({ i: -1, do: 'load', as: name, ok: false, error: r.nav_error ?? `window.app never became ready (${err.message.split('\n')[0]})`, errors: r.errors });
    }
  }

  if (report.ok) {
    for (const [i, raw] of script.steps.entries()) {
      const who = raw.as ?? names[0];
      const entry = { i, do: raw.do, ...(multi && { as: who }) };
      const t0 = Date.now();
      const session = sessions[who];
      try {
        if (!session) throw new Error(`no session "${who}" (have ${names.join(', ')})`);
        const step = substitute(raw, vars);
        Object.assign(entry, await session.run(step));
        if (step.save) {
          const got = entry.value ?? entry.result;
          vars[step.save] = typeof got === 'string' ? got : JSON.stringify(got);
        }
        entry.ok = true;
      } catch (err) {
        Object.assign(entry, { ok: false, error: err.message.split('\n')[0] });
        report.ok = false;
      }
      if (session && raw.do !== 'expect') {
        await session.drain().catch(() => {});
        const caused = session.window.filter((e) => e.kind === 'command').map(({ n, cmd, source, result }) => ({ n, cmd, source, result }));
        if (caused.length) entry.caused = caused;
      }
      entry.ms = Date.now() - t0;
      report.steps.push(entry);
      if (!entry.ok && !raw.continue) break;
    }
  }

  // Console errors and failed requests fail the run too: a page that "works" while logging errors is not clean.
  for (const [name, session] of Object.entries(sessions)) {
    const r = session.s.report();
    const tag = (x) => (multi ? { ...x, as: name } : x);
    report.errors.push(...r.errors.map(tag));
    report.failed_requests.push(...r.failed_requests.map(tag));
    report.screenshots.push(...session.shots);
    await session.s.context.close();
  }
  if (report.errors.length || report.failed_requests.length) report.ok = false;
  report.log = multi ? Object.fromEntries(Object.entries(sessions).map(([n, s]) => [n, s.all])) : sessions[names[0]].all;
  return report;
}
