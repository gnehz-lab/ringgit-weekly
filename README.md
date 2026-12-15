# Ringgit Weekly · 令吉周报

A plain-English weekly crypto briefing priced in Malaysian ringgit: market moves in MYR, sourced “Why It Moved” cards, and a read-only Solana wallet digest with a shareable weekly card.

Built during the Long Tail hackathon (Dec 2026) for **Consumer Apps**. The target audience is Malaysian crypto newcomers and casual holders who want to understand their week in ringgit. AI-assisted coding was used to build and review the project.

## Run locally

Use Node.js 20.9+ and npm.

```sh
npm install && cp .env.example .env.local && npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Select **Solana wallet → Try the example address** to see the wallet digest. Use **Preview share card → Download PNG** to export. Online demo: [https://gnehz-lab.github.io/ringgit-weekly/](https://gnehz-lab.github.io/ringgit-weekly/).

The hosted demo is a static GitHub Pages build of this site (`npm run pages`). It calls CoinGecko's public API with no key while the pages are built, and uses the bundled snapshots whenever that API is unavailable. The sample wallet digest is included on the wallet page. Solana Actions still run from the local server. A repository admin must set Settings → Pages → Build and deployment → Source to GitHub Actions once, then re-run the Deploy GitHub Pages workflow. That setting is what publishes the URL.

[.env.example](.env.example) contains empty placeholders for `COINGECKO_API_KEY`, `SOLANA_RPC_URL`, and `RINGGIT_DATA_MODE`. For a repeatable demo, run `RINGGIT_DATA_MODE=fixture npm run dev`. Optionally use `RINGGIT_COIN_IDS` for a comma-separated live watchlist. Bitcoin remains available as the market benchmark and snapshots use the default watchlist.

## How CoinGecko API is used

| Endpoint | Purpose |
| --- | --- |
| `/global` | Global MYR market value, 24-hour USD change and Bitcoin share |
| `/coins/markets` | MYR prices, market values, volumes, sparklines, and returns |
| `/search/trending` | CoinGecko search interest and trending list |
| `/coins/categories` | Compare sector market value changes with the global 24-hour change |
| `/coins/{id}` | Find a mover’s sector memberships |
| `/coins/solana/contract/{mint}` | Resolve public Solana mints to CoinGecko IDs |
| `/simple/price` | Batched MYR wallet valuations when a chart quote is unavailable |
| `/coins/{id}/market_chart` | Compare first and latest seven-day MYR prices for wallet PnL. For top movers, use both MYR and USD charts and report the difference in seven-day returns as the currency effect |
| `/news` | Optional CoinGecko headlines linked from mover explanations when authenticated and available |

Server-rendered reports and the same-origin APIs share a three-minute, in-memory request cache with coalescing. The PNG credits CoinGecko and prints its URL. The site links credits next to the data. [Data provided by CoinGecko](https://www.coingecko.com/)

## Data modes

- **live-public** uses the public API with no key. A successful Demo-key retry also reports this mode.
- **live-pro** uses the server-only `COINGECKO_API_KEY` on the Pro host. On a 401 or 403 it retries the public host with the Demo header.
- **Fixture** uses checked-in API snapshots when forced or as data becomes unavailable. The badge displays the oldest snapshot timestamp in use. Some blocks can stay live during a partial fallback. The example can also use its saved Solana balances. Other addresses require a working RPC.

The public RPC and CoinGecko API can throttle requests. Quotes and balance snapshots have separate timestamps. Snapshot metadata records the source and capture time.

## How Solana is used

The default public mainnet RPC serves `getBalance` and `getTokenAccountsByOwner` for both Token and Token-2022 with `jsonParsed`. Users enter a public address. The digest is read-only and uses no signing, transactions, or wallet adapters. Zero and dust balances below 0.000001 units are ignored. Up to 25 token mints per wallet are looked up by displayed quantity. Unpriced holdings are shown separately. The PnL calculation uses current quantities and first-to-last chart prices and omits holdings without usable price history.

`GET /actions.json` discovers `GET /api/actions/weekly?address=<pubkey>`. The Action shows a weekly summary and supports address entry. `POST /api/actions/weekly?address=<pubkey>` serves a read-only `external-link` response to the wallet page. The endpoints include browser preflight and mainnet headers. A Blink client must support informational external-link responses. [Solana Actions specification](https://github.com/solana-developers/solana-actions)

## Screenshots

Run `node scripts/screenshots.mjs` with a fixture-mode server running. Set `BASE_URL` to override localhost. The script uses system Chrome and writes these paths.

![Market prices](docs/screenshots/01-market.png)
![Why It Moved](docs/screenshots/02-why-it-moved.png)
![Example wallet](docs/screenshots/03-wallet.png)
![Share card](docs/screenshots/04-share-card.png)

## Checks

```sh
npm test
npm run lint
npm run typecheck
npm run build
```
