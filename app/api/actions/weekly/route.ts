import { validAddress } from "../../../../lib/address";
import { actionJson, OPTIONS } from "../../../../lib/actions";
import { getWallet } from "../../../../lib/wallet";
import { myrAmount } from "../../../../lib/format";
export { OPTIONS };

export async function GET(request: Request) {
  const url = new URL(request.url);
  const address = url.searchParams.get("address")?.trim();
  if (address && !validAddress(address))
    return actionJson({ message: "Enter a valid public Solana address." }, 400);
  let description =
    "View a public Solana wallet’s MYR holdings and seven-day estimate.";
  if (address) {
    try {
      const wallet = await getWallet(address);
      description = `${wallet.status.mode === "fixture" ? "Demo snapshot. " : ""}Priced holdings: ${myrAmount(wallet.value)}. Seven-day estimate: ${myrAmount(wallet.pnl)}. Data provided by CoinGecko.`;
    } catch {
      description =
        "Wallet values are temporarily unavailable. Open the digest to retry.";
    }
  }
  return actionJson({
    type: "action",
    icon: new URL("/ringgit-icon.png", url).href,
    title: "Ringgit Weekly",
    description,
    label: "View weekly digest",
    links: {
      actions: [
        {
          type: "post",
          label: "View weekly digest",
          href: address
            ? "/api/actions/weekly?address=" + address
            : "/api/actions/weekly?address={address}",
          ...(address
            ? {}
            : {
                parameters: [
                  {
                    name: "address",
                    label: "Public Solana address",
                    required: true,
                  },
                ],
              }),
        },
      ],
    },
  });
}
export function POST(request: Request) {
  const url = new URL(request.url);
  const address = url.searchParams.get("address")?.trim();
  if (address && !validAddress(address))
    return actionJson({ message: "Enter a valid public Solana address." }, 400);
  const target = new URL("/wallet", url);
  if (address) target.searchParams.set("address", address);
  return actionJson({ type: "external-link", externalLink: target.href });
}
export function PUT() {
  return actionJson(
    { message: "Use GET for the digest or POST to open the wallet page." },
    405,
  );
}
