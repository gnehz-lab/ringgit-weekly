import "server-only";
import { validAddress } from "./address";
import { dataMode, gecko, reportMode } from "./coingecko";
import { readFixture } from "./fixtures";
import { fetchWallet, parseWallet, type WalletSnapshot } from "./solana";
import { totals } from "./pnl";
import type { Chart, Coin, Sample } from "./types";

export const estimate =
  "Estimate: based on current holdings looked back 7 days, excludes trades during the period";
export async function exampleWallet() {
  return (await readFixture<WalletSnapshot>("wallet"))?.data.address ?? "";
}
export async function getWallet(address: string) {
  if (!validAddress(address))
    throw new Error("Enter a valid public Solana address.");
  const saved = await readFixture<WalletSnapshot>("wallet");
  const mode = dataMode();
  const pages = process.env.RINGGIT_PAGES === "1";
  const isExample = saved?.data.address === address;
  let holdings;
  let rpcSample: Sample<WalletSnapshot> | null = null;
  let balanceTime = new Date().toISOString();
  if (pages) {
    if (!saved || !isExample)
      throw new Error(
        "Solana balances are temporarily unavailable. Try again shortly or try the example address.",
      );
    holdings = parseWallet(saved.data.balance, saved.data.tokens);
    rpcSample = { ...saved, mode: "fixture" };
    balanceTime = saved.fetchedAt;
  } else {
    try {
      if (mode === "fixture" && isExample) throw new Error();
      holdings = await fetchWallet(address);
    } catch {
      if (!saved || !isExample)
        throw new Error(
          "Solana balances are temporarily unavailable. Try again shortly or try the example address.",
        );
      holdings = parseWallet(saved.data.balance, saved.data.tokens);
      rpcSample = { ...saved, mode: "fixture" };
      balanceTime = saved.fetchedAt;
    }
  }
  const quoteMode = pages ? "fixture" : undefined;
  holdings.sort((a, b) => b.qty - a.qty);
  const lookup = holdings.filter((row) => row.mint !== "SOL").slice(0, 25);
  const contracts: (Sample<{ id: string }> | null)[] = [];
  for (let index = 0; index < lookup.length; index += 5) {
    const batch = lookup.slice(index, index + 5);
    contracts.push(
      ...(await Promise.all(
        batch.map((row) =>
          gecko<{ id: string }>(
            `/coins/solana/contract/${row.mint}`,
            "mint-" + row.mint,
            quoteMode,
          ),
        ),
      )),
    );
  }
  const map = new Map(
    lookup.map((row, i) => [row.mint, contracts[i]?.data.id]),
  );
  map.set("SOL", "solana");
  const ids = [
    ...new Set(holdings.flatMap((row) => map.get(row.mint) ?? [])),
  ].sort();
  const [prices, markets, ...charts] = ids.length
    ? await Promise.all([
        gecko<Record<string, { myr: number; last_updated_at: number }>>(
          `/simple/price?ids=${ids.join(",")}&vs_currencies=myr&include_last_updated_at=true`,
          "prices",
          quoteMode,
        ),
        gecko<Coin[]>(
          `/coins/markets?vs_currency=myr&ids=${ids.join(",")}&price_change_percentage=24h,7d`,
          "markets-myr",
          quoteMode,
        ),
        ...ids.map((id) =>
          gecko<Chart>(
            `/coins/${id}/market_chart?vs_currency=myr&days=7`,
            "chart-" + id,
            quoteMode,
          ),
        ),
      ])
    : ([null, null] as const);
  const positions = holdings.map((row) => {
    const id = map.get(row.mint);
    const chart = id ? charts[ids.indexOf(id)] : null;
    const points = chart?.data.prices;
    const coin = markets?.data.find((item) => item.id === id);
    const quoted = id ? prices?.data[id] : undefined;
    const past = points?.[0]?.[1] ?? null;
    const price =
      points?.at(-1)?.[1] ?? quoted?.myr ?? coin?.current_price ?? null;
    return {
      ...row,
      id,
      name: coin?.name ?? (id ? id.replaceAll("-", " ") : row.mint),
      price,
      past,
      change:
        price !== null && past && past > 0
          ? (price / past - 1) * 100
          : (coin?.price_change_percentage_7d_in_currency ?? null),
      time:
        points?.at(-1)?.[0] ??
        (quoted?.last_updated_at
          ? quoted.last_updated_at * 1000
          : (coin?.last_updated ?? null)),
    };
  });
  // Show priced holdings first, largest RM value first; unpriced tokens follow.
  positions.sort((a, b) => {
    const va = a.price !== null ? a.qty * a.price : -1;
    const vb = b.price !== null ? b.qty * b.price : -1;
    return vb - va;
  });
  return {
    address,
    isExample,
    positions,
    balanceTime,
    ...totals(positions),
    status: reportMode([rpcSample, ...contracts, prices, markets, ...charts]),
  };
}
