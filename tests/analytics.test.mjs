import assert from "node:assert";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const A = require("../app/analytics.js");

// Fixture in CoinGecko /coins/markets shape.
const raw = [
  { id: "solana", symbol: "sol", name: "Solana", current_price: 200, market_cap: 100e9, total_volume: 4e9, price_change_percentage_24h_in_currency: 2, price_change_percentage_7d_in_currency: 5 },
  { id: "jupiter", symbol: "jup", name: "Jupiter", current_price: 1, market_cap: 2e9, total_volume: 2e8, price_change_percentage_24h_in_currency: 6, price_change_percentage_7d_in_currency: 10 },
  { id: "raydium", symbol: "ray", name: "Raydium", current_price: 2, market_cap: 1e9, total_volume: 5e7, price_change_percentage_24h_in_currency: -2, price_change_percentage_7d_in_currency: 1 },
  { id: "bonk", symbol: "bonk", name: "Bonk", current_price: 0.001, market_cap: 2e9, total_volume: 3e8, price_change_percentage_24h_in_currency: 8, price_change_percentage_7d_in_currency: 12 },
  { id: "dogwifhat", symbol: "wif", name: "dogwifhat", current_price: 2, market_cap: 2e9, total_volume: 2e8, price_change_percentage_24h_in_currency: 4, price_change_percentage_7d_in_currency: 6 },
  { id: "broken", symbol: "bad", name: "Broken", current_price: null, market_cap: null, total_volume: null },
  null,
];

const coins = A.normalizeCoins(raw);
assert.equal(coins.length, 5, "invalid rows dropped");
assert.equal(coins[0].symbol, "SOL", "sorted by market cap desc");

const m = A.computeMetrics(coins);
assert.equal(m.advancers, 4);
assert.equal(m.decliners, 1);
assert.ok(Math.abs(m.breadth - 0.8) < 1e-9, "breadth 80%");
assert.equal(m.medianChange24h, 4);
assert.ok(m.top10Share === 1 && m.longTailShare === 0, "5 coins => top10 is everything");
assert.ok(m.hhi > 0.25, "SOL-dominated universe is concentrated");

const health = A.healthScore(m);
assert.ok(health.score >= 0 && health.score <= 100);
assert.equal(health.legs.length, 4);

const baskets = A.narrativeBaskets(coins);
const defi = baskets.find((b) => b.id === "defi");
const meme = baskets.find((b) => b.id === "meme");
assert.ok(defi && defi.memberCount === 2, "DeFi basket matches JUP+RAY");
assert.ok(meme && meme.weightedChange24h === 6, "meme cap-weighted +6%");
assert.ok(baskets[0].momentum >= baskets[baskets.length - 1].momentum, "sorted by momentum");
assert.ok(!baskets.find((b) => b.id === "gaming"), "basket with <2 members omitted");

const insights = A.generateInsights(m, baskets);
assert.match(insights.headline, /risk-on/);
assert.ok(insights.bullets.length >= 2);
assert.ok(insights.risks.some((r) => /concentration/i.test(r)), "concentration risk flagged");
assert.match(A.recapText(m, baskets, insights, "CoinGecko API"), /Not financial advice/);

const { gainers, losers } = A.movers(coins);
assert.equal(gainers[0].symbol, "BONK");
assert.equal(losers[0].symbol, "RAY");

const tps = A.tpsFromSamples([
  { numTransactions: 180000, numNonVoteTransactions: 60000, numSlots: 120, samplePeriodSecs: 60 },
  { numTransactions: 120000, numNonVoteTransactions: 30000, numSlots: 120, samplePeriodSecs: 60 },
]);
assert.equal(tps.tps, 2500);
assert.equal(tps.nonVoteTps, 750);
assert.equal(A.tpsFromSamples([]), null);
assert.equal(A.normalizeCoins("nope").length, 0);
assert.equal(A.computeMetrics([]).count, 0);
assert.equal(A.healthScore(A.computeMetrics([])).score, null);

const now = Date.parse("2026-12-13T00:00:00Z");
const healthyPool = { attributes: { name: "AAA / SOL", reserve_in_usd: "200000", volume_usd: { h24: "300000" }, pool_created_at: "2026-11-13T00:00:00Z", price_change_percentage: { h24: "5" }, fdv_usd: "1000000", transactions: { h24: { buys: 500, sells: 480, unique_traders: 800 } } }, relationships: { dex: { data: { id: "raydium" } } } };
const ghostPool = { attributes: { name: "BBB / SOL", reserve_in_usd: "800", volume_usd: { h24: "60000" }, pool_created_at: "2026-12-12T23:30:00Z", transactions: { h24: { buys: 10, sells: 40, unique_traders: 12 } } } };
const pools = A.normalizePools([ghostPool, healthyPool], now);
assert.equal(pools[0].name, "AAA / SOL", "pools sorted by survival score");
assert.ok(pools[0].score >= 60 && pools[1].score < 45);
assert.ok(pools[1].flags.some((f) => /thin liquidity/.test(f)));
assert.ok(pools[1].flags.some((f) => /wash/.test(f)));
const ps = A.poolSummary(pools);
assert.equal(ps.tracked, 2); assert.equal(ps.alive, 1);

console.log("analytics.test.mjs: all assertions passed");
