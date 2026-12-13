# Submission checklist — Long Tail Hackathon (Analytics, Data & Media)

Listing: https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data/
Deadline: **2026-12-15 23:59 UTC = 2026-12-16 07:59 CST**. Winners announced 22 Dec.
Prizes (this track): 1st $3,000 USDC + 1-yr CoinGecko Lite plan · 2nd $2,000 + Lite · 3rd $1,250 + Lite · 4th/5th 1-yr Analyst plan (no USDC).

Rules that shape this checklist (from the official listing):
- Working build required — slides/mock-ups/concept video alone don't count.
- CoinGecko API data must be core; Solana must be used meaningfully (here: read-only mainnet RPC).
- Built during the hackathon (from 1 Dec); README states this.
- Never commit API keys; fabricated results disqualify. (Our fallback data is labelled SAMPLE everywhere — keep it that way.)
- One project, one track. Static site calling the API with caching is explicitly fine.
- Final submission is done by **wu personally** on Superteam Earn (human-entrant platform); Muse only prepares.

## Done (local MVP)

- [x] Static web app in `app/` (no build step): CoinGecko `/coins/markets?category=solana-ecosystem` + `/coins/categories`, keyless, 5-min browser cache, 429/network fallback to labelled sample data, `?sample=1` demo mode.
- [x] Analytics: breadth, median vs cap-weighted move, top-10 concentration/HHI, volume intensity, narrative baskets with breadth-discounted momentum, transparent health score, rule-based insights + copyable daily recap.
- [x] Solana read-only RPC: epoch/slot/block height, total + non-vote TPS, health. No wallet, no transactions.
- [x] CoinGecko attribution in footer + category chips.
- [x] README.md (setup, How CoinGecko API is used, How Solana is used, built-during-hackathon note) and `.env.example` (no real keys).
- [x] Tests: `node tests/analytics.test.mjs` and `node tests/dom-smoke.mjs` pass; local `python3 -m http.server` smoke OK.

## Still needed before submitting (wu / main agent, in order)

1. [ ] **Live-data sanity check in a real browser** (needs the live browser): open the app, confirm the badge says LIVE and real coins load. Verify the `solana-ecosystem` category id returns data on the keyless tier; if CoinGecko rejects it, adjust the category/params in `app/app.js` (`loadCoinGecko`). Also confirm Solana RPC batch call succeeds from the deployed origin (CORS).
2. [ ] **Public GitHub repo**: create repo (wu's account DOG-53), push this folder as repo root. Confirm no keys/secrets in history; `.gitignore` covers `.env`. Decide repo name, e.g. `solana-long-tail-pulse`.
3. [ ] **Live demo deploy**: GitHub Pages (serve `app/`) or Vercel/Netlify free tier. Put the URL in README "Live demo" and in the submission form. Re-check LIVE badge on the deployed URL (rate limits differ per visitor IP — that's fine, fallback is labelled).
4. [ ] **Screenshots (2–4)**: capture from the live demo (or `?sample=1`, but prefer live): (a) insight card + stats, (b) narrative rotation, (c) movers + Solana network card, (d) coin table. Save under `screenshots/`, uncomment the image lines in README, push.
5. [ ] **Demo video ≤ 3 minutes** (YouTube/Loom/X, anyone-with-link): record per script below; put link in submission form (and optionally README).
6. [ ] **Optional build-in-public post** on X tagging @coingecko_api and @superteam (listing suggests it; not required). Wu posts personally.
7. [ ] **Wu personally submits** on the listing page before 2026-12-16 07:59 CST with the fields drafted below. Screenshot the confirmation.

## Draft submission fields

- **Project name:** Solana Long-Tail Pulse
- **Track:** Analytics, Data & Media
- **Live demo:** _TODO (step 3)_
- **GitHub repo:** _TODO (step 2)_
- **Demo video:** _TODO (step 5)_
- **How CoinGecko API is used:** CoinGecko is the core data source. `/coins/markets?category=solana-ecosystem` (price, market cap, volume, 24h/7d change, 7d sparkline for the top-100 Solana-ecosystem coins) feeds every derived analytic: market breadth, median vs cap-weighted move, top-10 concentration/HHI, volume intensity, narrative-basket momentum (DeFi, DePIN, AI, memecoins, LST…), movers and a transparent health score, which a rule-based insight layer turns into a copyable daily recap. `/coins/categories` adds Solana category aggregates. Keyless public API with 5-minute browser caching; on rate-limit the UI falls back to clearly-labelled sample data instead of faking live numbers.
- **How Solana is used:** Read-only Solana mainnet JSON-RPC (`getEpochInfo`, `getRecentPerformanceSamples`, `getHealth`) shows epoch/slot progress, block height and total + non-vote TPS next to the market data, so readers see the chain state behind the moves. No wallet connection or transactions — deliberately read-only for an analytics/media tool.
- **Team / X handles:** _wu to fill (X: @johnyukf)_

## Demo video script (≤3:00, target ~2:30)

- **0:00–0:20 Hook.** "Solana dashboards show prices. Pulse tells you what they mean: is the long tail actually risk-on, and which narrative is rotating?" Show the insight card headline.
- **0:20–0:55 The read.** Walk the headline + bullets: breadth %, median coin, strongest/weakest narrative, concentration. "Every sentence is computed from CoinGecko data on this page — no invented causes." Click **Copy daily recap**, paste into a doc/X draft to show the media workflow.
- **0:55–1:35 Narrative rotation.** Scroll baskets: momentum bars, breadth inside each basket, member coins listed. Click **Memecoins** (or strongest) to filter the table. Mention CoinGecko category chips.
- **1:35–2:05 Solana network.** Epoch, slot, non-vote TPS from live mainnet RPC. "Read-only — no wallet needed to read the market."
- **2:05–2:30 Honesty + method.** Show LIVE badge, health-score legs, method notes; briefly show `?sample=1` labelled sample mode: "If CoinGecko rate-limits, we say so instead of faking live data."
- **2:30–2:45 Close.** "Built during the Long Tail Hackathon. Repo + live demo in the submission. Data by CoinGecko API." End on dashboard.

Recording tips: 1080p, browser zoom ~110%, preload the page so data is live before recording, keep mouse movements slow, no wallet/key on screen.

## Risks / watch-outs

- **No Analyst key** (claim deadline 12 Dec 23:59 UTC passed): keyless tier only — lower rate limits, no onchain megafilter. Mitigated by caching + labelled fallback; don't promise keyed endpoints in the submission.
- **Category id / keyless behaviour unverified from this environment** — step 1 above is mandatory before deploy; if `category=solana-ecosystem` fails keyless, fallback options: fetch top coins and filter by a curated id list, or use `/coins/list` + ids param. Keep the SAMPLE labelling intact either way.
- **Judging bar:** "insight original and accurate, would people share it" — the recap-copy flow and divergence/concentration reads are the differentiators; lead with them in video and form text.
- Do not enter the same project in AI Agents or another track (one project, one track).
