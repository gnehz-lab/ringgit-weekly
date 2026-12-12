import "server-only";
import { dataMode, gecko, reportMode } from "./coingecko";
import { defaultIds } from "./config";
import type { Category, Chart, Coin, Global, News, Trending } from "./types";
import { whyMoved } from "./whyMoved";

export const movers = (coins: Coin[]) =>
  coins
    .filter((coin) =>
      Number.isFinite(coin.price_change_percentage_7d_in_currency),
    )
    .sort(
      (a, b) =>
        Math.abs(b.price_change_percentage_7d_in_currency!) -
        Math.abs(a.price_change_percentage_7d_in_currency!),
    )
    .slice(0, 5);
export async function getMarket(related?: string) {
  const ids = process.env.RINGGIT_COIN_IDS?.split(",")
    .map((id) => id.trim())
    .filter((id) => /^[a-z0-9-]+$/.test(id))
    .slice(0, 50);
  const tracked = [
    ...new Set([
      ...(ids?.length ? ids : defaultIds),
      "bitcoin",
      ...(related ? [related] : []),
    ]),
  ];
  const [myr, usd, global, trending, categories, news] = await Promise.all([
    gecko<Coin[]>(
      `/coins/markets?vs_currency=myr&ids=${tracked.join(",")}&sparkline=true&price_change_percentage=24h,7d`,
      "markets-myr",
    ),
    gecko<Coin[]>(
      `/coins/markets?vs_currency=usd&ids=${tracked.join(",")}&sparkline=true&price_change_percentage=24h,7d`,
      "markets-usd",
    ),
    gecko<Global>("/global", "global"),
    gecko<Trending>("/search/trending", "trending"),
    gecko<Category[]>("/coins/categories", "categories"),
    dataMode() === "live-pro" ? gecko<News>("/news") : null,
  ]);
  const coins = myr?.data ?? [];
  let relatedChart = null;
  let selected = coins.find((coin) => coin.id === related);
  if (related && !selected) {
    relatedChart = await gecko<Chart>(
      `/coins/${related}/market_chart?vs_currency=myr&days=7`,
      "chart-" + related,
    );
    const points = relatedChart?.data.prices;
    const now = points?.at(-1);
    const past = points?.[0]?.[1];
    if (now && past)
      selected = {
        id: related,
        name: related.replaceAll("-", " "),
        symbol: related,
        current_price: now[1],
        market_cap: null,
        total_volume: null,
        price_change_percentage_24h_in_currency: null,
        price_change_percentage_7d_in_currency: (now[1] / past - 1) * 100,
        last_updated: new Date(now[0]).toISOString(),
      };
  }
  const top = movers(coins);
  if (selected && !top.includes(selected)) top.push(selected);
  const cards = await Promise.all(
    top.map(async (coin) => {
      const detail = await gecko<{ categories: string[] }>(
        `/coins/${coin.id}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false&sparkline=false`,
        "coin-" + coin.id,
      );
      const article = (
        Array.isArray(news?.data?.data) ? news.data.data : []
      ).find(
        (item) =>
          item.title?.toLowerCase().includes(coin.name.toLowerCase()) &&
          /^https?:\/\//.test(item.url ?? ""),
      );
      const chart = selected === coin ? relatedChart : null;
      const reasons = whyMoved({
        coin,
        chartSource: chart ? `/coins/${coin.id}/market_chart (MYR)` : undefined,
        btc: coins.find((row) => row.id === "bitcoin"),
        usd: usd?.data.find((row) => row.id === coin.id),
        market: coins,
        trending: trending?.data,
        categories: categories?.data,
        membership: detail?.data.categories,
        globalChange: global?.data.data.market_cap_change_percentage_24h_usd,
        news:
          article?.title && article.url
            ? { title: article.title, url: article.url }
            : undefined,
      });
      const sources = [
        ...new Set(reasons.flatMap((reason) => reason.endpoints)),
      ].map((endpoint) => {
        const sample = endpoint.includes("market_chart")
          ? chart
          : endpoint.includes("(USD)")
            ? usd
            : endpoint.startsWith("/coins/markets")
              ? myr
              : endpoint === "/coins/categories"
                ? categories
                : endpoint === "/global"
                  ? global
                  : endpoint === "/search/trending"
                    ? trending
                    : endpoint === "/news"
                      ? news
                      : detail;
        const time =
          sample === myr
            ? coin.last_updated
            : sample === usd
              ? usd?.data.find((row) => row.id === coin.id)?.last_updated
              : sample === global && global
                ? new Date(global.data.data.updated_at * 1000).toISOString()
                : sample === categories
                  ? categories?.data
                      .filter(
                        (row) =>
                          detail?.data.categories?.includes(row.name) &&
                          row.market_cap_change_24h != null,
                      )
                      .sort(
                        (a, b) => (b.market_cap ?? 0) - (a.market_cap ?? 0),
                      )[0]?.updated_at
                  : sample === chart
                    ? coin.last_updated
                    : undefined;
        return { endpoint, time: time ?? sample?.fetchedAt ?? null };
      });
      return { coin, reasons, sources, detail };
    }),
  );
  return {
    coins,
    myr,
    global,
    trending,
    categories,
    cards,
    status: reportMode([
      myr,
      usd,
      global,
      trending,
      categories,
      relatedChart,
      ...cards.map((card) => card.detail),
    ]),
  };
}
