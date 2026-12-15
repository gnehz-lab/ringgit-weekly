import Link from "next/link";
import { exampleWallet, estimate, getWallet } from "../../lib/wallet";
import { getMarket, movers } from "../../lib/market";
import { myrAmount, stamp } from "../../lib/format";
import { Badge, Change, Meta } from "../ui";
import { Share } from "../share";
import { OtherAddressNote } from "./other-address";

export const dynamic = "force-dynamic";
export default async function Wallet({
  searchParams,
}: {
  searchParams: Promise<{ address?: string }>;
}) {
  const pages = process.env.RINGGIT_PAGES === "1";
  const requested = pages
    ? ""
    : await searchParams.then((params) =>
        typeof params.address === "string" ? params.address.trim() : "",
      );
  const exampleAddress = pages ? await exampleWallet() : "";
  const address = pages ? exampleAddress : requested;
  const [example, market, result] = await Promise.all([
    exampleWallet(),
    getMarket(),
    address
      ? getWallet(address)
          .then((wallet) => ({ wallet, error: null }))
          .catch((error: Error) => ({
            wallet: null,
            error: error.message.startsWith("Enter a valid")
              ? error.message
              : "Solana balances are temporarily unavailable. Try again shortly or try the example address.",
          }))
      : null,
  ]);
  const wallet = result?.wallet;
  const priced =
    wallet?.positions
      .filter((row) => row.price !== null)
      .sort((a, b) => b.qty * b.price! - a.qty * a.price!) ?? [];
  const unpriced = wallet?.positions.filter((row) => row.price === null) ?? [];
  const status =
    wallet?.status.mode === "fixture" ? wallet.status : market.status;
  const top = wallet?.top;
  return (
    <>
      <section className="hero walletHero">
        <Badge status={status} />
        <h1>
          Your Solana wallet,
          <br />
          <em>in ringgit.</em>
        </h1>
        <p>
          Look up a public address for current holdings and a seven-day value
          estimate.
        </p>
      </section>
      <section className="panel lookup">
        <form>
          <label htmlFor="address">Public Solana address</label>
          <div>
            <input
              id="address"
              name="address"
              required
              maxLength={44}
              defaultValue={address}
              placeholder="Paste a public address"
              autoComplete="off"
              spellCheck={false}
            />
            <button>View wallet</button>
          </div>
        </form>
        {example && (
          <Link href={"/wallet?address=" + example}>
            Try the example address ↗
          </Link>
        )}
        {result?.error && (
          <p role="alert" className="negative">
            {result.error}
          </p>
        )}
        {pages && exampleAddress ? (
          <OtherAddressNote example={exampleAddress} />
        ) : null}
      </section>
      {wallet && (
        <section className="section" id="wallet-result">
          <h2>{wallet.isExample ? "Example address" : "Wallet overview"}</h2>
          <p className="address">{wallet.address}</p>
          <p className="muted">Solana balances · {stamp(wallet.balanceTime)}</p>
          <div className="metrics">
            <article>
              <span>Total priced value</span>
              <strong>{myrAmount(wallet.value)}</strong>
            </article>
            <article>
              <span>7-day gain / loss estimate</span>
              <strong>{myrAmount(wallet.pnl)}</strong>
            </article>
            <article>
              <span>Priced holdings with 7-day history</span>
              <strong>
                {wallet.covered} / {priced.length}
              </strong>
            </article>
          </div>
          <p className="muted">{estimate}.</p>
          {top?.id && (
            <p>
              Largest contribution ·{" "}
              <Link href={`/?coin=${top.id}#why-${top.id}`}>
                {top.name} in Why It Moved ↗
              </Link>
            </p>
          )}
          <div className="panel section">
            <h2>Priced holdings</h2>
            {priced.length ? (
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Asset</th>
                      <th>Amount</th>
                      <th>MYR value</th>
                      <th>Wallet share</th>
                      <th>7 days</th>
                      <th>Price updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {priced.map((row) => (
                      <tr key={row.mint}>
                        <td>{row.name}</td>
                        <td>
                          {row.qty.toLocaleString("en-MY", {
                            maximumSignificantDigits: 9,
                          })}
                        </td>
                        <td>{myrAmount(row.qty * row.price!)}</td>
                        <td>
                          {wallet.value > 0
                            ? (
                                ((row.qty * row.price!) / wallet.value) *
                                100
                              ).toFixed(2) + "%"
                            : "—"}
                        </td>
                        <td>
                          <Change value={row.change} />
                        </td>
                        <td>{stamp(row.time)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>No priced holdings found.</p>
            )}
            <Meta
              time={
                priced
                  .map((row) =>
                    row.time ? new Date(row.time).toISOString() : "",
                  )
                  .sort()
                  .at(-1) || null
              }
            />
          </div>
          {unpriced.length > 0 && (
            <details className="panel">
              <summary>Unpriced tokens ({unpriced.length})</summary>
              <p>Excluded from the wallet total and estimate.</p>
              <ul className="rows">
                {unpriced.map((row) => (
                  <li key={row.mint}>
                    <span className="address">{row.name}</span>
                    <span>
                      {row.qty.toLocaleString("en-MY", {
                        maximumSignificantDigits: 9,
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}
      <Share
        date={
          status.snapshot ?? market.myr?.fetchedAt ?? new Date().toISOString()
        }
        demo={status.mode === "fixture"}
        movers={movers(market.coins).map((row) => ({
          name: row.name,
          price: row.current_price,
          change: row.price_change_percentage_7d_in_currency,
        }))}
        wallet={
          wallet
            ? { value: wallet.value, pnl: wallet.pnl, count: priced.length }
            : undefined
        }
      />
    </>
  );
}
