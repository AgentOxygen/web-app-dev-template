import { describe, expect, test } from "vitest";
import { command, dispatch, logHead, logSince } from "./bus";

describe("bus", () => {
  test("a command runs its handler and logs the result with its source", () => {
    // Failing here means scripts can no longer tell which handler ran, or who asked for it.
    command("test.double", (c) => (c.n as number) * 2);
    const before = logHead();
    expect(dispatch({ cmd: "test.double", n: 21 }, "api")).toEqual({ ok: true, value: 42 });
    expect(logSince(before)).toEqual([
      { n: before + 1, kind: "command", cmd: "test.double", source: "api", result: { ok: true, value: 42 } },
    ]);
  });

  test("an unknown command or a throwing handler is a logged failure, not an exception", () => {
    // Failing here means one bad command can break the page instead of reporting itself.
    command("test.throws", () => {
      throw new Error("nope");
    });
    expect(dispatch({ cmd: "test.missing" })).toEqual({ ok: false, error: 'unknown command "test.missing"' });
    expect(dispatch({ cmd: "test.throws" })).toEqual({ ok: false, error: "Error: nope" });
    expect(logSince(logHead() - 2).map((e) => e.result)).toEqual([
      { ok: false, error: 'unknown command "test.missing"' },
      { ok: false, error: "Error: nope" },
    ]);
  });
});
