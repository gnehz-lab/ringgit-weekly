import "server-only";
import { readFixture } from "./fixtures";
import type { Mode, Sample } from "./types";

const publicBase = "https://api.coingecko.com/api/v3";
const proBase = "https://pro-api.coingecko.com/api/v3";
const ttl = 180_000;
const cache = new Map<
  string,
  { until: number; result: Promise<Sample<unknown> | null> }
>();
let circuitUntil = 0;
const pagesTimeout = 8_000;

function pagesExport() {
  return process.env.RINGGIT_PAGES === "1";
}

function networkFetch(input: string, init: RequestInit) {
  if (!pagesExport()) return fetch(input, init);
  const patched = fetch as typeof fetch & { _nextOriginalFetch?: typeof fetch };
  return (patched._nextOriginalFetch ?? fetch)(input, init);
}

export function dataMode(): Mode {
  if (process.env.RINGGIT_DATA_MODE === "fixture") return "fixture";
  return process.env.COINGECKO_API_KEY ? "live-pro" : "live-public";
}

async function request<T>(
  path: string,
  mode: Mode,
  fixture?: string,
): Promise<Sample<T> | null> {
  const pages = pagesExport();
  if (mode !== "fixture" && Date.now() >= circuitUntil) {
    const controller = pages ? new AbortController() : null;
    const timer = pages
      ? setTimeout(() => controller?.abort(), pagesTimeout)
      : null;
    try {
      const key = process.env.COINGECKO_API_KEY;
      let base = mode === "live-pro" ? proBase : publicBase;
      let effective = mode;
      const fetchAt = (header?: string) => {
        const signal = pages ? controller!.signal : AbortSignal.timeout(4500);
        const attempt = networkFetch(base + path, {
          headers: header && key ? { [header]: key } : undefined,
          ...(pages ? {} : { cache: "no-store" as const }),
          signal,
        });
        if (!pages || !controller) return attempt;
        return new Promise<Response>((resolve, reject) => {
          const fail = () =>
            reject(new DOMException("The operation timed out.", "TimeoutError"));
          if (controller.signal.aborted) fail();
          else controller.signal.addEventListener("abort", fail, { once: true });
          attempt.then(resolve, reject);
        });
      };
      let response = await fetchAt(
        mode === "live-pro" ? "x-cg-pro-api-key" : undefined,
      );
      if (mode === "live-pro" && [401, 403].includes(response.status)) {
        base = publicBase;
        effective = "live-public";
        response = await fetchAt("x-cg-demo-api-key");
      }
      if (response.ok)
        return {
          data: await response.json(),
          source: base + path,
          fetchedAt: new Date().toISOString(),
          mode: effective,
        };
      if (response.status === 429 && fixture) circuitUntil = Date.now() + 60_000;
    } catch {
      // A stalled Pages build must not retry. Later calls use snapshots.
      if (pages) circuitUntil = Date.now() + 60_000;
      // Upstream errors may contain credentials. Only return data or an unavailable result.
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  const saved = fixture ? await readFixture<T>(fixture) : null;
  return saved ? { ...saved, mode: "fixture" } : null;
}

export function gecko<T>(
  path: string,
  fixture?: string,
  mode = dataMode(),
): Promise<Sample<T> | null> {
  const key = JSON.stringify([mode, path, fixture]);
  const now = Date.now();
  const entry = cache.get(key);
  if (entry && entry.until > now)
    return entry.result as Promise<Sample<T> | null>;
  if (cache.size >= 512) {
    for (const [id, value] of cache) if (value.until <= now) cache.delete(id);
    if (cache.size >= 512) cache.delete(cache.keys().next().value!);
  }
  const result = request<T>(path, mode, fixture);
  cache.set(key, { until: now + ttl, result });
  return result;
}

export function reportMode(
  samples: (Sample<unknown> | null)[],
  fallback = dataMode(),
) {
  const snapshots = samples
    .filter((sample) => sample?.mode === "fixture")
    .map((sample) => sample!.fetchedAt)
    .sort();
  const mode = snapshots.length
    ? "fixture"
    : samples.some((sample) => sample?.mode === "live-public")
      ? "live-public"
      : fallback;
  return { mode, snapshot: snapshots[0] ?? null };
}
