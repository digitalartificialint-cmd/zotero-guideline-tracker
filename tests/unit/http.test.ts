import { test } from "node:test";
import assert from "node:assert/strict";
import {
  HttpClient,
  HttpError,
  defaultHttpOptions,
  parseRetryAfter,
} from "../../src/net/http.ts";
import type {
  HttpRequest,
  HttpResponse,
  HttpTransport,
} from "../../src/net/http.ts";

type Step =
  { status: number; text?: string; headers?: Record<string, string> } | Error;

function fakeClock() {
  let t = 1_000_000;
  const sleeps: number[] = [];
  return {
    now: () => t,
    sleep: async (ms: number) => {
      sleeps.push(ms);
      t += ms;
    },
    sleeps,
  };
}

function scripted(steps: Step[]) {
  const calls: HttpRequest[] = [];
  const transport: HttpTransport = {
    async request(req) {
      calls.push(req);
      const s = steps.shift();
      if (!s) throw new Error("no more steps");
      if (s instanceof Error) throw s;
      const res: HttpResponse = {
        status: s.status,
        text: s.text ?? "",
        header: (n) => s.headers?.[n] ?? null,
      };
      return res;
    },
  };
  return { transport, calls };
}

function client(steps: Step[], over = {}) {
  const clock = fakeClock();
  const { transport, calls } = scripted(steps);
  const c = new HttpClient(
    transport,
    defaultHttpOptions({
      minIntervalMs: 100,
      baseBackoffMs: 1000,
      now: clock.now,
      sleep: clock.sleep,
      ...over,
    }),
  );
  return { c, calls, clock };
}

test("parseRetryAfter handles seconds and HTTP dates", () => {
  assert.equal(parseRetryAfter("5", 0), 5000);
  assert.equal(parseRetryAfter(null, 0), undefined);
  const now = Date.parse("2026-11-30T10:00:00Z");
  assert.equal(parseRetryAfter("Mon, 30 Nov 2026 10:00:30 GMT", now), 30000);
  assert.equal(parseRetryAfter("garbage", now), undefined);
});

test("retries 5xx with exponential backoff, then succeeds", async () => {
  const { c, calls, clock } = client([
    { status: 503 },
    Error("reset"),
    { status: 200, text: "ok" },
  ]);
  const r = await c.fetchText({ method: "GET", url: "https://x/a" });
  assert.equal(r.text, "ok");
  assert.equal(calls.length, 3);
  assert.ok(clock.sleeps.includes(1000) && clock.sleeps.includes(2000));
  assert.equal(calls[0].timeoutMs, 30000);
});

test("gives up after maxRetries", async () => {
  const { c, calls } = client([
    { status: 500 },
    { status: 500 },
    { status: 500 },
    { status: 500 },
  ]);
  await assert.rejects(
    c.fetchText({ method: "GET", url: "https://x/a" }),
    (e: HttpError) => e.status === 500,
  );
  assert.equal(calls.length, 4);
});

test("does not retry other 4xx", async () => {
  const { c, calls } = client([{ status: 400 }]);
  await assert.rejects(
    c.fetchText({ method: "GET", url: "https://x/a" }),
    (e: HttpError) => e.kind === "status" && e.status === 400,
  );
  assert.equal(calls.length, 1);
});

test("429 waits for Retry-After", async () => {
  const { c, clock } = client([
    { status: 429, headers: { "Retry-After": "7" } },
    { status: 200, text: "ok" },
  ]);
  await c.fetchText({ method: "GET", url: "https://x/a" });
  assert.ok(clock.sleeps.includes(7000));
});

test("429 with a too-long Retry-After fails without waiting", async () => {
  const { c, calls, clock } = client([
    { status: 429, headers: { "Retry-After": "3600" } },
  ]);
  await assert.rejects(
    c.fetchText({ method: "GET", url: "https://x/a" }),
    (e: HttpError) => e.kind === "rate-limited",
  );
  assert.equal(calls.length, 1);
  assert.ok(!clock.sleeps.some((s) => s >= 3600_000));
});

test("acceptStatuses returns 404 without error", async () => {
  const { c } = client([{ status: 404, text: "nf" }]);
  assert.deepEqual(
    await c.fetchText(
      { method: "GET", url: "https://x/a" },
      { acceptStatuses: [404] },
    ),
    { status: 404, text: "nf" },
  );
});

test("caches successful responses", async () => {
  const { c, calls } = client([{ status: 200, text: "one" }]);
  await c.fetchText({ method: "GET", url: "https://x/a" });
  const again = await c.fetchText({ method: "GET", url: "https://x/a" });
  assert.equal(again.text, "one");
  assert.equal(calls.length, 1);
});

test("rate limit spaces request starts", async () => {
  const { c, clock } = client(
    [{ status: 200 }, { status: 200 }, { status: 200 }],
    { minIntervalMs: 400 },
  );
  await Promise.all([
    c.fetchText({ method: "GET", url: "https://x/1" }),
    c.fetchText({ method: "GET", url: "https://x/2" }),
    c.fetchText({ method: "GET", url: "https://x/3" }),
  ]);
  assert.deepEqual(clock.sleeps, [400, 400]);
});

test("cancelled signal stops before the request", async () => {
  const { c, calls } = client([{ status: 200 }]);
  await assert.rejects(
    c.fetchText(
      { method: "GET", url: "https://x/a" },
      { signal: { cancelled: true } },
    ),
    (e: HttpError) => e.kind === "cancelled",
  );
  assert.equal(calls.length, 0);
});
