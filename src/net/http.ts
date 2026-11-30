/**
 * HTTP client with timeout, per-client rate limiting, bounded retries,
 * 429/Retry-After handling and a small in-memory cache. The transport is
 * injected: Zotero.HTTP in the plugin, a fake in tests.
 */

export interface HttpRequest {
  method: "GET" | "POST";
  url: string;
  body?: string;
  headers?: Record<string, string>;
  timeoutMs: number;
}

export interface HttpResponse {
  status: number;
  text: string;
  header(name: string): string | null;
}

/** Throws on network failure; rejects with `{ timeout: true }`-ish errors on timeout. */
export interface HttpTransport {
  request(req: HttpRequest): Promise<HttpResponse>;
}

export type HttpErrorKind =
  "network" | "status" | "rate-limited" | "cancelled" | "parse";

export class HttpError extends Error {
  readonly kind: HttpErrorKind;
  readonly status?: number;
  constructor(kind: HttpErrorKind, message: string, status?: number) {
    super(message);
    this.name = "HttpError";
    this.kind = kind;
    this.status = status;
  }
}

export interface CancelSignal {
  readonly cancelled: boolean;
}

export interface HttpClientOptions {
  /** Minimum gap between request starts, for this client. */
  minIntervalMs: number;
  timeoutMs: number;
  /** Retries after the first attempt (so total attempts = maxRetries + 1). */
  maxRetries: number;
  baseBackoffMs: number;
  /** A Retry-After longer than this fails the request instead of waiting. */
  maxRetryAfterMs: number;
  cacheTtlMs: number;
  cacheMaxEntries: number;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
}

export const defaultHttpOptions = (
  over: Partial<HttpClientOptions> = {},
): HttpClientOptions => ({
  minIntervalMs: 500,
  timeoutMs: 30000,
  maxRetries: 3,
  baseBackoffMs: 1000,
  maxRetryAfterMs: 60000,
  cacheTtlMs: 6 * 60 * 60 * 1000,
  cacheMaxEntries: 300,
  now: () => Date.now(),
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  ...over,
});

/** Parse Retry-After as delta-seconds or HTTP-date. Returns ms or undefined. */
export function parseRetryAfter(
  value: string | null,
  nowMs: number,
): number | undefined {
  if (!value) return undefined;
  const v = value.trim();
  if (/^\d+$/.test(v)) return Number(v) * 1000;
  const t = Date.parse(v);
  if (Number.isNaN(t)) return undefined;
  return Math.max(0, t - nowMs);
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || (status >= 500 && status <= 599);
}

export class HttpClient {
  private readonly transport: HttpTransport;
  private readonly opts: HttpClientOptions;
  private nextSlot = 0;
  private slotChain: Promise<void> = Promise.resolve();
  private readonly cache = new Map<string, { expires: number; text: string }>();

  constructor(transport: HttpTransport, opts: HttpClientOptions) {
    this.transport = transport;
    this.opts = opts;
  }

  /** Serialize request starts so they are at least minIntervalMs apart. */
  private waitForSlot(): Promise<void> {
    const run = async () => {
      const now = this.opts.now();
      const wait = this.nextSlot - now;
      if (wait > 0) await this.opts.sleep(wait);
      this.nextSlot = Math.max(now, this.nextSlot) + this.opts.minIntervalMs;
    };
    const p = this.slotChain.then(run);
    this.slotChain = p.catch(() => undefined);
    return p;
  }

  private cacheKey(req: HttpRequest): string {
    return `${req.method} ${req.url}\n${req.body ?? ""}`;
  }

  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Perform a request and return the body of a 2xx response.
   * `acceptStatuses` lets callers treat e.g. 404 as a valid answer.
   */
  async fetchText(
    reqIn: Omit<HttpRequest, "timeoutMs"> & { timeoutMs?: number },
    options: {
      signal?: CancelSignal;
      useCache?: boolean;
      acceptStatuses?: number[];
    } = {},
  ): Promise<{ status: number; text: string }> {
    const req: HttpRequest = {
      ...reqIn,
      timeoutMs: reqIn.timeoutMs ?? this.opts.timeoutMs,
    };
    const key = this.cacheKey(req);
    if (options.useCache !== false) {
      const hit = this.cache.get(key);
      if (hit && hit.expires > this.opts.now())
        return { status: 200, text: hit.text };
    }

    let lastError: HttpError | undefined;
    for (let attempt = 0; attempt <= this.opts.maxRetries; attempt++) {
      if (options.signal?.cancelled)
        throw new HttpError("cancelled", "Request cancelled");
      await this.waitForSlot();
      let res: HttpResponse;
      try {
        res = await this.transport.request(req);
      } catch (e) {
        lastError = new HttpError("network", `Network error: ${String(e)}`);
        if (attempt < this.opts.maxRetries)
          await this.opts.sleep(this.backoff(attempt));
        continue;
      }

      if (res.status >= 200 && res.status < 300) {
        if (options.useCache !== false) this.store(key, res.text);
        return { status: res.status, text: res.text };
      }
      if (options.acceptStatuses?.includes(res.status)) {
        return { status: res.status, text: res.text };
      }
      if (!isRetryableStatus(res.status)) {
        throw new HttpError("status", `HTTP ${res.status}`, res.status);
      }

      let wait = this.backoff(attempt);
      if (res.status === 429) {
        const ra = parseRetryAfter(res.header("Retry-After"), this.opts.now());
        if (ra !== undefined) {
          if (ra > this.opts.maxRetryAfterMs) {
            throw new HttpError(
              "rate-limited",
              `Rate limited; Retry-After ${Math.round(ra / 1000)} s exceeds limit`,
              429,
            );
          }
          wait = Math.max(wait, ra);
        }
        lastError = new HttpError("rate-limited", "HTTP 429", 429);
      } else {
        lastError = new HttpError("status", `HTTP ${res.status}`, res.status);
      }
      if (attempt < this.opts.maxRetries) await this.opts.sleep(wait);
    }
    throw lastError ?? new HttpError("network", "Request failed");
  }

  private backoff(attempt: number): number {
    return this.opts.baseBackoffMs * 2 ** attempt;
  }

  private store(key: string, text: string) {
    if (this.cache.size >= this.opts.cacheMaxEntries) {
      const first = this.cache.keys().next().value;
      if (first !== undefined) this.cache.delete(first);
    }
    this.cache.set(key, {
      expires: this.opts.now() + this.opts.cacheTtlMs,
      text,
    });
  }
}
