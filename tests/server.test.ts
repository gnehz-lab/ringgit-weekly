import { afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("selects fixture, public and pro modes", async () => {
  const { dataMode, gecko } = await import("../lib/coingecko");
  vi.stubEnv("RINGGIT_DATA_MODE", "");
  vi.stubEnv("COINGECKO_API_KEY", "");
  expect(dataMode()).toBe("live-public");
  vi.stubEnv("COINGECKO_API_KEY", "synthetic-test-value");
  expect(dataMode()).toBe("live-pro");
  vi.stubEnv("RINGGIT_DATA_MODE", "fixture");
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  expect(dataMode()).toBe("fixture");
  expect((await gecko("/global", "global"))?.mode).toBe("fixture");
  expect(fetcher).not.toHaveBeenCalled();
});

it("retries Demo authentication, coalesces fetches and falls back after throttling without exposing the key", async () => {
  const { gecko } = await import("../lib/coingecko");
  const key = "synthetic-test-value";
  vi.stubEnv("RINGGIT_DATA_MODE", "");
  vi.stubEnv("COINGECKO_API_KEY", key);
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 403 }))
    .mockResolvedValueOnce(new Response(key, { status: 429 }));
  vi.stubGlobal("fetch", fetcher);
  const first = gecko("/global", "global");
  expect(first).toBe(gecko("/global", "global"));
  expect(await first).toMatchObject({ mode: "fixture" });
  expect(JSON.stringify(await first)).not.toContain(key);
  expect(fetcher.mock.calls[0]).toEqual([
    "https://pro-api.coingecko.com/api/v3/global",
    expect.objectContaining({ headers: { "x-cg-pro-api-key": key } }),
  ]);
  expect(fetcher.mock.calls[1]).toEqual([
    "https://api.coingecko.com/api/v3/global",
    expect.objectContaining({ headers: { "x-cg-demo-api-key": key } }),
  ]);
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it("uses a public request without credentials and sanitizes upstream errors", async () => {
  const { gecko } = await import("../lib/coingecko");
  vi.stubEnv("COINGECKO_API_KEY", "");
  vi.stubEnv("RINGGIT_DATA_MODE", "");
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ ok: true }))
    .mockRejectedValueOnce(new Error("synthetic-test-value"));
  vi.stubGlobal("fetch", fetcher);
  expect(await gecko("/global")).toMatchObject({
    mode: "live-public",
    data: { ok: true },
  });
  expect(fetcher.mock.calls[0][1].headers).toBeUndefined();
  vi.stubEnv("COINGECKO_API_KEY", "synthetic-test-value");
  expect(await gecko("/unavailable")).toBeNull();
});

it("requests USD charts only for the five movers and uses chart fixtures on fallback", async () => {
  vi.stubEnv("RINGGIT_DATA_MODE", "");
  vi.stubEnv("COINGECKO_API_KEY", "");
  const fetcher = vi.fn(async (url: string) => {
    void url;
    return new Response(null, { status: 503 });
  });
  vi.stubGlobal("fetch", fetcher);
  const { getMarket, movers } = await import("../lib/market");
  const report = await getMarket("wrapped-solana");
  const top = movers(report.coins);
  expect(top).toHaveLength(5);
  expect(report.cards).toHaveLength(6);
  expect(report.status.mode).toBe("fixture");
  expect(
    fetcher.mock.calls
      .map(([url]) => new URL(url))
      .filter((url) => url.searchParams.get("vs_currency") === "usd")
      .map((url) => url.pathname + url.search)
      .sort(),
  ).toEqual(
    top
      .map((coin) => `/api/v3/coins/${coin.id}/market_chart?vs_currency=usd&days=7`)
      .sort(),
  );
  for (const { coin, reasons, sources } of report.cards.slice(0, 5)) {
    const endpoints = [
      `/coins/${coin.id}/market_chart (MYR)`,
      `/coins/${coin.id}/market_chart (USD)`,
    ];
    expect(reasons.find((reason) => reason.rule === "Currency effect")?.endpoints)
      .toEqual(endpoints);
    for (const endpoint of endpoints) {
      expect(sources).toContainEqual({ endpoint, time: expect.any(String) });
    }
  }
});

it("serves Action metadata, preflight, mapping, and transaction-free wallet link", async () => {
  vi.stubEnv("RINGGIT_DATA_MODE", "fixture");
  const action = await import("../app/api/actions/weekly/route");
  const mapping = await import("../app/actions.json/route");
  const { exampleWallet } = await import("../lib/wallet");
  const url = "http://localhost:3000/api/actions/weekly";
  const req = new Request(url);
  const response = await action.GET(req);
  expect(await response.json()).toMatchObject({
    type: "action",
    icon: "http://localhost:3000/ringgit-icon.png",
    title: "Ringgit Weekly",
    description: expect.any(String),
    label: expect.any(String),
    links: {
      actions: [
        {
          href: "/api/actions/weekly?address={address}",
          parameters: [{ name: "address", required: true }],
        },
      ],
    },
  });
  const address = await exampleWallet();
  const specific = new Request(url + "?address=" + address);
  const summary = await action.GET(specific);
  expect((await summary.json()).description).toContain("RM ");
  const post = action.POST(specific);
  expect(await post.json()).toEqual({
    type: "external-link",
    externalLink: "http://localhost:3000/wallet?address=" + address,
  });
  const rules = mapping.GET();
  expect(await rules.json()).toMatchObject({
    rules: [
      { pathPattern: "/wallet", apiPath: "/api/actions/weekly" },
      { pathPattern: "/api/actions/**", apiPath: "/api/actions/**" },
    ],
  });
  const invalid = await action.GET(new Request(url + "?address=wrong"));
  expect(invalid.status).toBe(400);
  for (const item of [
    response,
    summary,
    post,
    rules,
    invalid,
    action.OPTIONS(),
    mapping.OPTIONS(),
  ]) {
    expect(item.headers.get("access-control-allow-origin")).toBe("*");
    expect(item.headers.get("access-control-allow-methods")).toContain(
      "OPTIONS",
    );
    expect(item.headers.get("access-control-allow-headers")).toContain(
      "X-Accept-Blockchain-Ids",
    );
    expect(item.headers.get("access-control-expose-headers")).toContain(
      "X-Action-Version",
    );
    expect(item.headers.get("x-action-version")).toMatch(/^2\./);
    expect(item.headers.get("x-blockchain-ids")).toBe(
      "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
    );
  }
});

it("pages export keeps a fast public response and does not retry", async () => {
  vi.stubEnv("RINGGIT_PAGES", "1");
  vi.stubEnv("RINGGIT_DATA_MODE", "");
  vi.stubEnv("COINGECKO_API_KEY", "");
  const fetcher = vi.fn(async () => Response.json({ ok: true }));
  vi.stubGlobal("fetch", fetcher);
  const { gecko } = await import("../lib/coingecko");
  expect(await gecko("/global", "global")).toMatchObject({
    mode: "live-public",
    data: { ok: true },
  });
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it("pages export aborts a hung request once and uses the snapshot", async () => {
  vi.stubEnv("RINGGIT_PAGES", "1");
  vi.stubEnv("RINGGIT_DATA_MODE", "");
  vi.stubEnv("COINGECKO_API_KEY", "");
  const fetcher = vi.fn(() => new Promise<Response>(() => {}));
  vi.stubGlobal("fetch", fetcher);
  const { gecko } = await import("../lib/coingecko");
  const started = Date.now();
  expect(await gecko("/global", "global")).toMatchObject({ mode: "fixture" });
  expect(Date.now() - started).toBeLessThan(12_000);
  expect(fetcher).toHaveBeenCalledTimes(1);
}, 15_000);

it("pages market falls back when every request hangs", async () => {
  vi.stubEnv("RINGGIT_PAGES", "1");
  vi.stubEnv("RINGGIT_DATA_MODE", "");
  vi.stubEnv("COINGECKO_API_KEY", "");
  vi.stubGlobal("fetch", () => new Promise<Response>(() => {}));
  const { getMarket } = await import("../lib/market");
  const started = Date.now();
  const report = await getMarket();
  expect(report.status.mode).toBe("fixture");
  expect(report.coins.length).toBeGreaterThan(0);
  expect(report.cards.length).toBeGreaterThan(0);
  expect(Date.now() - started).toBeLessThan(12_000);
}, 15_000);

it("pages wallet uses the bundled snapshot and does not touch the network", async () => {
  vi.stubEnv("RINGGIT_PAGES", "1");
  vi.stubEnv("RINGGIT_DATA_MODE", "");
  vi.stubEnv("COINGECKO_API_KEY", "");
  const fetcher = vi.fn(() => new Promise<Response>(() => {}));
  vi.stubGlobal("fetch", fetcher);
  const { exampleWallet, getWallet } = await import("../lib/wallet");
  const address = await exampleWallet();
  const started = Date.now();
  const wallet = await getWallet(address);
  expect(fetcher).not.toHaveBeenCalled();
  expect(wallet.isExample).toBe(true);
  expect(wallet.positions.some((row) => row.price !== null)).toBe(true);
  expect(wallet.status.mode).toBe("fixture");
  expect(Date.now() - started).toBeLessThan(2_000);
});
