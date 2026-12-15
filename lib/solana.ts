import { publicRpc, tokenPrograms } from "./config";
import { validAddress } from "./address";

type Rpc<T> = { result?: { value: T } };
type Token = {
  account: {
    data: {
      parsed: {
        info: { mint: string; tokenAmount: { uiAmountString: string } };
      };
    };
  };
};
export type WalletSnapshot = {
  address: string;
  balance: Rpc<number>;
  tokens: Rpc<Token[]>[];
};
export type Holding = { mint: string; qty: number };

export function parseWallet(
  balance: Rpc<number>,
  tokens: Rpc<Token[]>[],
): Holding[] {
  if (
    typeof balance.result?.value !== "number" ||
    tokens.length !== tokenPrograms.length ||
    tokens.some((row) => !Array.isArray(row.result?.value))
  ) {
    throw new Error(
      "Solana balances are temporarily unavailable. Try again shortly.",
    );
  }
  const amounts = new Map<string, number>([
    ["SOL", balance.result.value / 1e9],
  ]);
  for (const group of tokens) {
    for (const row of group.result!.value) {
      const info = row.account?.data?.parsed?.info;
      if (!info || !validAddress(info.mint)) continue;
      const qty = Number(info.tokenAmount?.uiAmountString);
      if (Number.isFinite(qty) && qty > 0)
        amounts.set(info.mint, (amounts.get(info.mint) ?? 0) + qty);
    }
  }
  return [...amounts]
    .filter(([, qty]) => qty >= 0.000001)
    .map(([mint, qty]) => ({ mint, qty }));
}

export async function fetchWallet(address: string) {
  const rpc = process.env.SOLANA_RPC_URL || publicRpc;
  async function call<T>(method: string, params: unknown[]): Promise<Rpc<T>> {
    const pages = process.env.RINGGIT_PAGES === "1";
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), pages ? 8_000 : 7_000);
    try {
      const patched = fetch as typeof fetch & {
        _nextOriginalFetch?: typeof fetch;
      };
      const send = pages ? (patched._nextOriginalFetch ?? fetch) : fetch;
      const attempt = send(rpc, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        ...(pages ? {} : { cache: "no-store" as const }),
        signal: controller.signal,
      });
      const response = pages
        ? await new Promise<Response>((resolve, reject) => {
            const fail = () =>
              reject(new DOMException("The operation timed out.", "TimeoutError"));
            controller.signal.addEventListener("abort", fail, { once: true });
            attempt.then(resolve, reject);
          })
        : await attempt;
      if (!response.ok) throw new Error("RPC unavailable");
      return response.json() as Promise<Rpc<T>>;
    } finally {
      clearTimeout(timer);
    }
  }
  const [balance, ...tokens] = await Promise.all([
    call<number>("getBalance", [address]),
    ...tokenPrograms.map((programId) =>
      call<Token[]>("getTokenAccountsByOwner", [
        address,
        { programId },
        { encoding: "jsonParsed" },
      ]),
    ),
  ]);
  return parseWallet(balance, tokens);
}
