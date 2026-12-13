/* DOM smoke test: runs the real browser scripts in a vm with a minimal DOM
   stub, in (1) forced sample mode, (2) mocked-live mode, (3) CoinGecko 429
   fallback mode. Verifies rendering populates and labelling is honest. */
import assert from "node:assert";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const appDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "app");
const scripts = ["analytics.js", "sample-data.js", "app.js"].map((f) => fs.readFileSync(path.join(appDir, f), "utf8"));

function makeEl() {
  return {
    textContent: "", innerHTML: "", className: "", value: "", hidden: false, disabled: false, dataset: {},
    classList: { toggle() {}, add() {}, remove() {} },
    addEventListener() {},
  };
}

async function run({ search, fetchImpl }) {
  const els = new Map();
  const sandbox = {
    console, URLSearchParams, setTimeout, clearTimeout, AbortController,
    location: { search },
    localStorage: { getItem: () => null, setItem() {} },
    navigator: {},
    fetch: fetchImpl,
    document: {
      getElementById: (id) => { if (!els.has(id)) els.set(id, makeEl()); return els.get(id); },
      querySelectorAll: () => [],
    },
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  for (const src of scripts) vm.runInContext(src, sandbox);
  await new Promise((r) => setTimeout(r, 60)); // let load() settle
  return els;
}

const okJson = (data) => async () => ({ ok: true, status: 200, json: async () => data });

// 1) Forced sample mode: must label itself sample, populate everything.
let els = await run({ search: "?sample=1", fetchImpl: async () => { throw new Error("must not fetch in sample mode"); } });
assert.match(els.get("sourceBadge").textContent, /SAMPLE DATA/);
assert.match(els.get("headline").textContent, /Solana long tail is/);
assert.match(els.get("coinRows").innerHTML, /Solana/);
assert.match(els.get("narratives").innerHTML, /Memecoins|DeFi/);
assert.match(els.get("solanaStats").innerHTML, /Epoch/);
assert.equal(els.get("fallbackBanner").hidden, false);

// 2) Mocked live: CoinGecko markets + categories + Solana RPC batch.
const markets = [
  { id: "solana", symbol: "sol", name: "Solana", image: "", current_price: 200, market_cap: 100e9, total_volume: 4e9, price_change_percentage_24h_in_currency: 2, price_change_percentage_7d_in_currency: 5, sparkline_in_7d: { price: [190, 195, 200] } },
  { id: "bonk", symbol: "bonk", name: "Bonk", image: "", current_price: 0.001, market_cap: 2e9, total_volume: 3e8, price_change_percentage_24h_in_currency: 8, price_change_percentage_7d_in_currency: 12, sparkline_in_7d: { price: [0.0009, 0.001] } },
  { id: "dogwifhat", symbol: "wif", name: "dogwifhat", image: "", current_price: 2, market_cap: 2e9, total_volume: 2e8, price_change_percentage_24h_in_currency: -1, price_change_percentage_7d_in_currency: 3, sparkline_in_7d: { price: [1.9, 2] } },
];
els = await run({
  search: "",
  fetchImpl: async (url) => {
    if (String(url).includes("/coins/markets")) return okJson(markets)();
    if (String(url).includes("/coins/categories")) return okJson([{ id: "solana-ecosystem", name: "Solana Ecosystem", market_cap: 104e9, market_cap_change_24h: 2.1 }])();
    if (String(url).includes("solana.com")) return okJson([
      { id: 1, result: { epoch: 812, slotIndex: 1000, slotsInEpoch: 432000, absoluteSlot: 372000000, blockHeight: 341000000, transactionCount: 412000000000 } },
      { id: 2, result: [{ numTransactions: 180000, numNonVoteTransactions: 60000, numSlots: 120, samplePeriodSecs: 60 }] },
      { id: 3, result: "ok" },
    ])();
    throw new Error("unexpected fetch " + url);
  },
});
assert.match(els.get("sourceBadge").textContent, /LIVE/);
assert.match(els.get("categories").innerHTML, /Solana Ecosystem/);
assert.match(els.get("solanaStats").innerHTML, /812/);
assert.match(els.get("gainers").innerHTML, /BONK/);

// 3) CoinGecko 429: must fall back to labelled sample, never fake live.
els = await run({
  search: "",
  fetchImpl: async (url) => {
    if (String(url).includes("coingecko")) return { ok: false, status: 429, json: async () => ({}) };
    return okJson([{ id: 1, result: { epoch: 1, slotIndex: 1, slotsInEpoch: 10, absoluteSlot: 1, blockHeight: 1 } }, { id: 2, result: [] }, { id: 3, result: "ok" }])();
  },
});
assert.match(els.get("sourceBadge").textContent, /SAMPLE DATA/);
assert.match(els.get("fallbackBanner").textContent, /rate limit/i);
assert.match(els.get("fallbackBanner").textContent, /SAMPLE/);

console.log("dom-smoke.mjs: sample / live / 429-fallback rendering all passed");
