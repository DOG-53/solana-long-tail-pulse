# Solana Long-Tail Pulse

**Narrative rotation, breadth and concentration across the Solana long tail — what the numbers mean, not just the numbers.**

Most Solana dashboards show prices. Pulse answers the questions a reader, writer or researcher actually asks each morning:

- Is the long tail broadly risk-on, or are two giant coins carrying the headline?
- Which narrative (DeFi, DePIN, AI agents, memecoins, liquid staking…) is genuinely rotating in — and is the move broad inside that narrative, or one coin?
- How concentrated is value outside the top 10, and is volume thick enough to trust the moves?
- What was the Solana network itself doing while this happened (epoch, slot, TPS)?

It then writes the answer as a short, rule-based daily read you can copy as a recap for a newsletter, thread or team chat. Every sentence is traceable to a number on the page; the insight layer describes what moved and never invents causes.

Built during the **Superteam × CoinGecko "Long Tail" Hackathon** (Analytics, Data & Media track), December 2026. This is a new project built entirely inside the hackathon window (from 1 Dec 2026).

<!-- Screenshots: add 2-4 images/GIFs here before submitting, e.g.
![Dashboard](screenshots/dashboard.png)
![Narrative rotation](screenshots/narratives.png)
-->

## Live demo

**https://dog-53.github.io/solana-long-tail-pulse/** (GitHub Pages, served from this repo)

Repository: https://github.com/DOG-53/solana-long-tail-pulse

Tip for reviewers: append `?sample=1` to the demo URL to see the fully-labelled sample-data mode used for screenshots and offline review.

## Run it locally (30 seconds, no build step, no key)

```bash
cd app
python3 -m http.server 8000
# open http://localhost:8000
```

That's it — plain HTML/CSS/JS, no dependencies, no bundler. Tests (Node ≥ 18, no install):

```bash
node tests/analytics.test.mjs   # pure analytics: breadth, baskets, insights, TPS
node tests/dom-smoke.mjs        # renders sample / mocked-live / rate-limit-fallback modes
```

## How CoinGecko API is used

CoinGecko data is the core of the product — every market number on the page comes from it:

| Endpoint | What it drives |
|---|---|
| `GET /api/v3/coins/markets?category=solana-ecosystem&sparkline=true&price_change_percentage=24h,7d` | The tracked universe (top 100 Solana-ecosystem coins by market cap): price, market cap, 24h volume, 24h/7d change and 7d sparkline for every coin. All derived analytics — breadth, median move, top-10 concentration / HHI, volume intensity, narrative baskets, movers, health score, generated insights — are computed from this response. |
| `GET api.geckoterminal.com/api/v2/networks/solana/trending_pools` | CoinGecko onchain (GeckoTerminal) trending Solana DEX pools: reserve/liquidity, 24h volume, pool age, unique traders, buy/sell counts. Feeds the **pool survival radar** — an explainable 0–100 score (liquidity 30 + turnover 25, decaying when volume ≫ liquidity so wash volume can't buy a score + age 20 + trader breadth 15 + buy/sell balance 10) with risk flags for thin liquidity, wash-trading risk, brand-new pools and sell pressure. Live-only: on rate-limit the section says so instead of inventing pools. |
| `GET /api/v3/coins/categories` | Solana category aggregates (e.g. Solana Ecosystem, Solana Meme Coins) shown as context chips: category market cap and 24h change. |

Design choices for a keyless public tier:

- **No API key required.** The app uses CoinGecko's public API from the browser, so judges can run it from this README with zero setup. (An optional key can be added later behind a small proxy — see `.env.example`; never commit a real key, and never ship one in client-side code.)
- **Rate-limit friendly:** the two calls are made sequentially, the response is cached in `localStorage` for 5 minutes, and a manual Refresh is the only way to force a new pull.
- **Honest degradation:** on HTTP 429 or any network failure, the page falls back to clearly-labelled **sample data** (banner + badge + recap text all say so). Sample numbers are never presented as live.
- **Attribution:** "Data by CoinGecko API" is credited in the footer and wherever category data is shown, per CoinGecko's attribution guide.

### The analytics layer (`app/analytics.js`)

Pure, DOM-free functions (unit-tested in Node, reused verbatim in the browser):

- **Breadth** — share of tracked coins rising in 24h; **median** 24h move (the typical coin, not the giants); cap-weighted move, and the divergence between the two.
- **Concentration** — top-5/top-10 market-cap share, long-tail share outside the top 10, and HHI.
- **Narrative baskets** — curated symbol baskets (DeFi & DEX, Liquid Staking, DePIN, AI Agents, Memecoins, Gaming, Payments & RWA) matched against whatever universe CoinGecko returned; a basket only appears with ≥2 matched coins and always lists its members. Momentum = cap-weighted 24h move discounted by in-basket breadth, so one pumping coin can't fake a rotation.
- **Health score (0–100)** — transparent composite: breadth 35 + median move 25 + volume intensity 20 + value outside top 10 (20). Each leg is printed on the page.
- **Insight generator** — rule-based headline, bullets and risk flags (concentration, thin volume, breadth extremes). No fabricated causes, no financial advice.

## How Solana is used

Read-only Solana mainnet integration, shown next to the market data so readers see the chain state behind the moves:

- `getEpochInfo` — current epoch, slot progress through the epoch, absolute slot, block height, lifetime transaction count.
- `getRecentPerformanceSamples` — total TPS and **non-vote TPS** (real user activity, excluding validator votes), averaged over recent samples.
- `getHealth` — RPC health status.

Calls go directly from the browser to Solana mainnet JSON-RPC (`https://api.mainnet-beta.solana.com`) as one batched request. **No wallet connection, no signing, no transactions** — Pulse is an analytics/media tool, so it deliberately stays read-only; if the RPC is unreachable, the market dashboard keeps working and the network card says so.

## Project structure

```
app/
  index.html      page structure
  styles.css      styling (dark, responsive)
  app.js          CoinGecko + Solana RPC data layer, caching, rendering
  analytics.js    pure analytics + insight generation (tested)
  sample-data.js  clearly-labelled illustrative fallback data
tests/
  analytics.test.mjs
  dom-smoke.mjs
.env.example      optional configuration (no real keys, ever)
```

## Limitations & roadmap

- Keyless CoinGecko tier is rate-limited; a production version would cache server-side and use an Analyst/Lite key for deeper onchain data (megafilter, OHLCV) on top of the pool survival radar.
- Narrative baskets are curated by symbol; with a keyed plan they'd be driven by CoinGecko category membership instead.
- Historical rotation (week-over-week share change) needs stored snapshots; the recap text is the first step toward an automated daily note.

Not financial advice. Market data by CoinGecko API; network data via Solana mainnet RPC.
