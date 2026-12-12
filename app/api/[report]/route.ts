import { getMarket, movers } from "../../../lib/market";
import { getWallet } from "../../../lib/wallet";
import { validAddress } from "../../../lib/address";

export async function GET(
  request: Request,
  context: { params: Promise<{ report: string }> },
) {
  const { report } = await context.params;
  const query = new URL(request.url).searchParams;
  const address = query.get("address")?.trim();
  if (report === "wallet" || (report === "card" && address)) {
    if (!address || !validAddress(address))
      return Response.json(
        { message: "Enter a valid public Solana address." },
        { status: 400 },
      );
  }
  if (report === "wallet") {
    try {
      return Response.json(await getWallet(address!));
    } catch {
      return Response.json(
        {
          message:
            "Solana balances are temporarily unavailable. Try again shortly.",
        },
        { status: 503 },
      );
    }
  }
  if (!["markets", "trending", "why-moved", "card"].includes(report))
    return Response.json({ message: "Report not found." }, { status: 404 });
  const coin = query.get("coin");
  const market = await getMarket(
    coin && /^[a-z0-9-]{1,90}$/.test(coin) && report === "why-moved"
      ? coin
      : undefined,
  );
  const { status, myr, global, trending, categories, cards, coins } = market;
  if (report === "markets")
    return Response.json({ status, myr, global, categories });
  if (report === "trending") return Response.json({ status, trending });
  if (report === "why-moved") return Response.json({ status, cards });
  try {
    const wallet = address ? await getWallet(address) : null;
    return Response.json({ status, movers: movers(coins), wallet });
  } catch {
    return Response.json({
      status,
      movers: movers(coins),
      wallet: null,
      message: "Solana balances are temporarily unavailable.",
    });
  }
}
