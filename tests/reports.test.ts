import { describe, expect, it } from "vitest";
import { whyMoved } from "../lib/whyMoved";
import { totals, positionPnl } from "../lib/pnl";
import { validAddress } from "../lib/address";
import { parseWallet, type WalletSnapshot } from "../lib/solana";
import { readFixture } from "../lib/fixtures";
import { myr, myrAmount } from "../lib/format";
import type { Chart, Coin } from "../lib/types";

const row: Coin = {
  id: "solana",
  name: "Solana",
  symbol: "sol",
  current_price: 100,
  market_cap: 1000,
  total_volume: 100,
  price_change_percentage_24h_in_currency: 1,
  price_change_percentage_7d_in_currency: 15,
  last_updated: null,
};
const btc = {
  ...row,
  id: "bitcoin",
  total_volume: 200,
  price_change_percentage_7d_in_currency: 5,
};

describe("Why It Moved", () => {
  const base = {
    coin: row,
    btc,
    myrChart: { prices: [[1, 400], [2, 500], [3, 480]] } satisfies Chart,
    usdChart: { prices: [[1, 100], [2, 90], [3, 110]] } satisfies Chart,
    market: [row, btc],
    trending: {
      coins: [{ item: { id: "solana", name: "Solana", symbol: "sol" } }],
    },
    membership: ["Sector"],
    categories: [
      {
        id: "sector",
        name: "Sector",
        market_cap: 100,
        market_cap_change_24h: 3,
        updated_at: null,
      },
    ],
    globalChange: 1,
    news: { title: "Solana headline", url: "https://www.coingecko.com/" },
  };
  it("calculates all rules and lists each source", () => {
    const rules = whyMoved(base);
    expect(rules.map((rule) => rule.endpoints)).toEqual([
      ["/coins/markets (MYR)"],
      ["/coins/solana/market_chart (MYR)", "/coins/solana/market_chart (USD)"],
      ["/coins/solana (categories)", "/coins/categories", "/global"],
      ["/search/trending"],
      ["/coins/markets (MYR)"],
      ["/news"],
    ]);
    for (const [index, text] of [
      "10.00 percentage points above",
      "+20.00% in MYR and +10.00% in USD. The USD/MYR effect was +10.00 percentage points.",
      "+3.00% versus +1.00%",
      "appeared",
      "15.00% median",
      "Solana headline",
    ].entries()) {
      expect(rules[index].text).toContain(text);
    }
    expect(rules[5].link).toBe(base.news.url);
  });
  it("omits each rule when its input is missing", () => {
    expect(
      whyMoved({
        coin: {
          ...row,
          total_volume: null,
          price_change_percentage_7d_in_currency: null,
        },
        market: [],
      }),
    ).toEqual([]);
    expect(
      whyMoved({ ...base, membership: undefined }).some(
        (rule) => rule.rule === "Sector comparison",
      ),
    ).toBe(false);
    expect(
      whyMoved({ ...base, usdChart: undefined }).some(
        (rule) => rule.rule === "Currency effect",
      ),
    ).toBe(false);
    expect(
      whyMoved({ ...base, myrChart: undefined }).some(
        (rule) => rule.rule === "Currency effect",
      ),
    ).toBe(false);
    expect(
      whyMoved({ ...base, myrChart: { prices: [[1, 400]] } }).some(
        (rule) => rule.rule === "Currency effect",
      ),
    ).toBe(false);
    expect(
      whyMoved({ ...base, btc: undefined }).some(
        (rule) => rule.rule === "Against Bitcoin",
      ),
    ).toBe(false);
    expect(
      whyMoved({ ...base, trending: undefined }).some(
        (rule) => rule.rule === "Search interest",
      ),
    ).toBe(false);
    expect(
      whyMoved({ ...base, news: undefined }).some(
        (rule) => rule.rule === "CoinGecko news",
      ),
    ).toBe(false);
    expect(
      whyMoved({ ...base, market: [] }).some(
        (rule) => rule.rule === "Trading activity",
      ),
    ).toBe(false);
  });
});

it.each([
  [0.00000783, "RM 0.00000783"],
  [0.000034123, "RM 0.00003412"],
  [-0.000000052789, "−RM 0.00000005279"],
  [0.25, "RM 0.25"],
  [1, "RM 1.00"],
  [0, "RM 0.00"],
  [null, "—"],
] as const)("formats MYR unit price %s as %s", (value, formatted) => {
  expect(myr(value)).toBe(formatted);
});

it.each([
  [-0.02328, "−RM 0.02"],
  [44057.5449, "RM 44,057.54"],
  [0, "RM 0.00"],
  [null, "—"],
] as const)("formats MYR amount %s as %s", (value, formatted) => {
  expect(myrAmount(value)).toBe(formatted);
});

it("estimates PnL, excludes unpriced rows and handles missing history", () => {
  const priced = { qty: 3, price: 7, past: 4 };
  expect(positionPnl(priced)).toBe(9);
  expect(
    totals([
      priced,
      { qty: 4, price: 2, past: 3 },
      { qty: 900, price: null, past: 2 },
      { qty: 2, price: 3, past: null },
    ]),
  ).toEqual({ pnl: 5, value: 35, covered: 2, top: priced });
  expect(totals([]).pnl).toBeNull();
});

it("validates base58 and exact 32-byte length", () => {
  expect(validAddress("1".repeat(32))).toBe(true);
  expect(validAddress("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v")).toBe(
    true,
  );
  for (const bad of [
    "0".repeat(32),
    "1".repeat(33),
    "z".repeat(44),
    " abc",
    "A".repeat(30),
  ])
    expect(validAddress(bad)).toBe(false);
});

it("parses the actual mainnet snapshot and both token programs", async () => {
  const fixture = await readFixture<WalletSnapshot>("wallet");
  expect(fixture).not.toBeNull();
  const { address, balance, tokens } = fixture!.data;
  const positions = parseWallet(balance, tokens);
  expect(validAddress(address)).toBe(true);
  expect(positions.find((position) => position.mint === "SOL")?.qty).toBe(
    balance.result!.value / 1e9,
  );
  expect(
    positions.filter((position) => position.mint !== "SOL").length,
  ).toBeGreaterThan(1);
  expect(() => parseWallet(balance, [tokens[0], {}])).toThrow(
    "temporarily unavailable",
  );
});
