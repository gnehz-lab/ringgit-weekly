import type { Category, Chart, Coin, Trending } from "./types";
import { percent } from "./format";

export type Reason = {
  rule: string;
  text: string;
  endpoints: string[];
  link?: string;
};
const change = (coin?: Coin) => coin?.price_change_percentage_7d_in_currency;
const numeric = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n);
const ratio = (coin: Coin) =>
  numeric(coin.total_volume) && numeric(coin.market_cap) && coin.market_cap > 0
    ? (coin.total_volume / coin.market_cap) * 100
    : null;
const points = (n: number) => Math.abs(n).toFixed(2) + " percentage points";
const chartChange = (chart?: Chart) => {
  const prices = chart?.prices;
  if (!prices || prices.length < 2) return null;
  const first = prices[0]?.[1];
  const last = prices.at(-1)?.[1];
  return numeric(first) && first > 0 && numeric(last) && last > 0
    ? (last / first - 1) * 100
    : null;
};

export function whyMoved(input: {
  coin: Coin;
  chartSource?: string;
  btc?: Coin;
  myrChart?: Chart;
  usdChart?: Chart;
  market: Coin[];
  trending?: Trending;
  categories?: Category[];
  membership?: string[];
  globalChange?: number;
  news?: { title: string; url: string };
}) {
  const {
    coin,
    chartSource,
    btc,
    myrChart,
    usdChart,
    market,
    categories,
    membership,
    trending,
    globalChange,
    news,
  } = input;
  const reasons: Reason[] = [];
  const own = change(coin);
  const benchmark = change(btc);
  const myrChange = chartChange(myrChart);
  const usdChange = chartChange(usdChart);
  if (coin.id !== "bitcoin" && numeric(own) && numeric(benchmark)) {
    const gap = own - benchmark;
    reasons.push({
      rule: "Against Bitcoin",
      text:
        gap === 0
          ? "Data shows the same 7-day MYR return as Bitcoin."
          : `Data shows a 7-day MYR return ${points(gap)} ${gap > 0 ? "above" : "below"} Bitcoin.`,
      endpoints: [
        "/coins/markets (MYR)",
        ...(chartSource ? [chartSource] : []),
      ],
    });
  }
  if (numeric(myrChange) && numeric(usdChange)) {
    const gap = myrChange - usdChange;
    reasons.push({
      rule: "Currency effect",
      text: `Seven-day prices changed ${percent(myrChange)} in MYR and ${percent(usdChange)} in USD. The USD/MYR effect was ${gap > 0 ? "+" : gap < 0 ? "−" : ""}${points(gap)}.`,
      endpoints: [
        `/coins/${coin.id}/market_chart (MYR)`,
        `/coins/${coin.id}/market_chart (USD)`,
      ],
    });
  }
  const sector = categories
    ?.filter(
      (row) =>
        membership?.includes(row.name) && numeric(row.market_cap_change_24h),
    )
    .sort((a, b) => (b.market_cap ?? 0) - (a.market_cap ?? 0))[0];
  if (sector && numeric(globalChange))
    reasons.push({
      rule: "Sector comparison",
      text: `Data shows ${sector.name} at ${percent(sector.market_cap_change_24h)} versus ${percent(globalChange)} for global market value over 24 hours in USD.`,
      endpoints: [
        `/coins/${coin.id} (categories)`,
        "/coins/categories",
        "/global",
      ],
    });
  if (trending)
    reasons.push({
      rule: "Search interest",
      text: trending.coins.some(({ item }) => item.id === coin.id)
        ? "Data shows this coin appeared in CoinGecko’s trending searches."
        : "This coin was absent from the CoinGecko trending search list.",
      endpoints: ["/search/trending"],
    });
  const rates = market
    .map(ratio)
    .filter(numeric)
    .sort((a, b) => a - b);
  const midpoint = Math.floor(rates.length / 2);
  const median =
    rates.length % 2
      ? rates[midpoint]
      : (rates[midpoint - 1] + rates[midpoint]) / 2;
  const turnover = ratio(coin);
  if (turnover !== null && numeric(median))
    reasons.push({
      rule: "Trading activity",
      text: `Data shows 24-hour volume equal to ${turnover.toFixed(2)}% of market value, against a ${median.toFixed(2)}% median for the tracked coins.`,
      endpoints: ["/coins/markets (MYR)"],
    });
  if (news)
    reasons.push({
      rule: "CoinGecko news",
      text: news.title,
      link: news.url,
      endpoints: ["/news"],
    });
  return reasons;
}
