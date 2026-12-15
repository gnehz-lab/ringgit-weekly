import Link from "next/link";
import { getMarket, movers } from "../lib/market";
import { myr, myrAmount, stamp } from "../lib/format";
import { Badge, Change, Meta, Spark } from "./ui";
import { Share } from "./share";

export const dynamic = "force-dynamic";

const newest = (dates: (string | null)[], fallback: string | null = null) =>
  dates.filter(Boolean).sort().at(-1) ?? fallback;
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ coin?: string }>;
}) {
  const pages = process.env.RINGGIT_PAGES === "1";
  const { coin } = pages ? { coin: undefined } : await searchParams;
  const report = await getMarket(
    typeof coin === "string" && /^[a-z0-9-]{1,90}$/.test(coin)
      ? coin
      : undefined,
  );
  const { global, coins, trending, categories, cards, status } = report;
  const overview = global?.data.data;
  const marketTime = newest(
    coins.map((row) => row.last_updated),
    report.myr?.fetchedAt,
  );
  const top = movers(coins);
  return (
    <>
      <section className="hero">
        <Badge status={status} />
        <h1>
          Your crypto week,
          <br />
          <em>in ringgit.</em>
        </h1>
        <p>
          See what moved, how it compares, and what it means for the Solana
          tokens you hold.
        </p>
        <div className="heroLinks">
          <a className="button" href="#market">
            Explore the market ↓
          </a>
          <Link className="secondary button" href="/wallet">
            Check a Solana wallet ↗
          </Link>
        </div>
      </section>
      <section className="section" aria-labelledby="overview">
        <h2 id="overview">Market at a glance</h2>
        <div className="metrics">
          <article>
            <span>Global market value</span>
            <strong>{myrAmount(overview?.total_market_cap.myr)}</strong>
          </article>
          <article>
            <span>Global 24h change · USD</span>
            <strong>
              <Change value={overview?.market_cap_change_percentage_24h_usd} />
            </strong>
          </article>
          <article>
            <span>Bitcoin market share</span>
            <strong>
              {overview
                ? overview.market_cap_percentage.btc.toFixed(1) + "%"
                : "—"}
            </strong>
          </article>
        </div>
        <Meta time={overview ? overview.updated_at * 1000 : null} />
      </section>
      <section className="section panel" id="market">
        <div className="sectionHead">
          <div>
            <h2>Market prices</h2>
            <p>Major coins and Solana ecosystem tokens</p>
          </div>
          <span className="pill">MYR</span>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Coin</th>
                <th>Price</th>
                <th>24h</th>
                <th>7 days</th>
                <th>Market value</th>
                <th>24h volume</th>
                <th>7-day trend</th>
              </tr>
            </thead>
            <tbody>
              {coins.map((row) => (
                <tr key={row.id}>
                  <th scope="row">
                    <span className="coinIcon">
                      {row.symbol.slice(0, 2).toUpperCase()}
                    </span>
                    <span>
                      {cards.some((card) => card.coin.id === row.id) ? (
                        <a href={"#why-" + row.id}>{row.name}</a>
                      ) : (
                        row.name
                      )}
                      <small>{row.symbol.toUpperCase()}</small>
                    </span>
                  </th>
                  <td>{myr(row.current_price)}</td>
                  <td>
                    <Change
                      value={row.price_change_percentage_24h_in_currency}
                    />
                  </td>
                  <td>
                    <Change
                      value={row.price_change_percentage_7d_in_currency}
                    />
                  </td>
                  <td>{myrAmount(row.market_cap)}</td>
                  <td>{myrAmount(row.total_volume)}</td>
                  <td>
                    <Spark
                      prices={row.sparkline_in_7d?.price}
                      change={row.price_change_percentage_7d_in_currency}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!coins.length && <p>Market prices are temporarily unavailable.</p>}
        <Meta time={marketTime} />
      </section>
      <div className="grid section">
        <section className="panel">
          <h2>Trending searches</h2>
          <ul className="rows">
            {trending?.data.coins.slice(0, 6).map(({ item }) => (
              <li key={item.id}>
                {item.name}
                <span className="muted">{item.symbol.toUpperCase()}</span>
              </li>
            ))}
          </ul>
          {!trending && <p>Trending searches are unavailable.</p>}
          <Meta time={trending?.fetchedAt ?? null} />
        </section>
        <section className="panel">
          <h2>Sector performance</h2>
          <p className="muted">24-hour change in USD market value</p>
          <ul className="rows">
            {categories?.data
              .slice()
              .sort((a, b) => (b.market_cap ?? 0) - (a.market_cap ?? 0))
              .slice(0, 5)
              .map((row) => (
                <li key={row.id}>
                  {row.name}
                  <Change value={row.market_cap_change_24h} />
                </li>
              ))}
          </ul>
          {!categories && <p>Sector data is unavailable.</p>}
          <Meta
            time={newest(
              categories?.data.map((row) => row.updated_at) ?? [],
              categories?.fetchedAt,
            )}
          />
        </section>
      </div>
      <section className="section" id="why-it-moved">
        <h2>Why It Moved</h2>
        <p className="muted">
          The biggest seven-day moves and what the data shows.
        </p>
        {!cards.length && (
          <p>Weekly comparisons are temporarily unavailable.</p>
        )}
        <div className="grid">
          {cards.map(({ coin: row, reasons, sources }) => (
            <article className="panel reason" key={row.id} id={"why-" + row.id}>
              <div className="sectionHead">
                <h3>{row.name}</h3>
                <Change value={row.price_change_percentage_7d_in_currency} />
              </div>
              {reasons.length ? (
                <ul>
                  {reasons.map((reason) => (
                    <li key={reason.rule}>
                      <b>{reason.rule}</b>
                      <span>
                        {reason.link ? (
                          <a href={reason.link}>{reason.text}</a>
                        ) : (
                          reason.text
                        )}
                      </span>
                      <small>{reason.endpoints.join(" · ")}</small>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Comparison data is unavailable.</p>
              )}
              <details>
                <summary>Source update times</summary>
                {sources.map((source) => (
                  <p key={source.endpoint}>
                    {source.endpoint} · {stamp(source.time)}
                  </p>
                ))}
              </details>
              <p className="muted">Not investment advice.</p>
              <Meta time={row.last_updated} />
            </article>
          ))}
        </div>
      </section>
      <Share
        date={status.snapshot ?? marketTime ?? new Date().toISOString()}
        demo={status.mode === "fixture"}
        movers={top.map((row) => ({
          name: row.name,
          price: row.current_price,
          change: row.price_change_percentage_7d_in_currency,
        }))}
      />
    </>
  );
}
