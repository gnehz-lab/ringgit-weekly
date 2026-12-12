export type Mode = "live-pro" | "live-public" | "fixture";
export type Sample<T> = {
  data: T;
  fetchedAt: string;
  source: string;
  mode: Mode;
};
export type Coin = {
  id: string;
  name: string;
  symbol: string;
  current_price: number | null;
  market_cap: number | null;
  total_volume: number | null;
  price_change_percentage_24h_in_currency: number | null;
  price_change_percentage_7d_in_currency: number | null;
  sparkline_in_7d?: { price: number[] };
  last_updated: string | null;
};
export type Category = {
  name: string;
  id: string;
  market_cap: number | null;
  market_cap_change_24h: number | null;
  updated_at: string | null;
};
export type Trending = {
  coins: { item: { id: string; name: string; symbol: string } }[];
};
export type Global = {
  data: {
    total_market_cap: { myr: number };
    market_cap_change_percentage_24h_usd: number;
    market_cap_percentage: { btc: number };
    updated_at: number;
  };
};
export type Chart = { prices: [number, number][] };
export type News = { data?: { title?: string; url?: string }[] };
