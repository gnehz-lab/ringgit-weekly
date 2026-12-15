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
let pace: Promise<unknown> = Promise.resolve();

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function networkFetch(input: string, init: RequestInit) {
  if (process.env.RINGGIT_PAGES !== "1") return fetch(input, init);
  const patched = fetch as typeof fetch & { _nextOriginalFetch?: typeof fetch };
  return (patched._nextOriginalFetch ?? fetch)(input, init);
}

function paced<T>(work: () => Promise<T>) {
  if (process.env.RINGGIT_PAGES !== "1") return work();
  const run = pace.then(work, work);
  pace = run.then(
    () => wait(1200),
    () => wait(1200),
  );
  return run;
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
  const pages = process.env.RINGGIT_PAGES === "1";
  if (mode !== "fixture" && Date.now() >= circuitUntil) {
    try {
      const key = process.env.COINGECKO_API_KEY;
      let base = mode === "live-pro" ? proBase : publicBase;
      let effective = mode;
      const fetchAt = (header?: string) =>
        networkFetch(base + path, {
          headers: header && key ? { [header]: key } : undefined,
          ...(pages ? {} : { cache: "no-store" as const }),
          signal: AbortSignal.timeout(pages ? 20000 : 4500),
        });
      const response = await paced(async () => {
        let current = await fetchAt(
          mode === "live-pro" ? "x-cg-pro-api-key" : undefined,
        );
        if (mode === "live-pro" && [401, 403].includes(current.status)) {
          base = publicBase;
          effective = "live-public";
          current = await fetchAt("x-cg-demo-api-key");
        }
        for (
          let attempt = 1;
          pages && current.status === 429 && attempt <= 4;
          attempt++
        ) {
          await wait(1500 * attempt);
          current = await fetchAt(
            effective === "live-pro" ? "x-cg-pro-api-key" : undefined,
          );
        }
        return current;
      });
      if (response.ok)
        return {
          data: await response.json(),
          source: base + path,
          fetchedAt: new Date().toISOString(),
          mode: effective,
        };
      if (response.status === 429 && fixture && !pages)
        circuitUntil = Date.now() + 60_000;
    } catch {
      // Upstream errors may contain credentials. Only return data or an unavailable result.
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
