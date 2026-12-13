/* Solana Long-Tail Pulse — pure analytics layer.
   No DOM, no network: every function takes plain CoinGecko-shaped data and
   returns plain objects, so the same code is unit-tested in Node (tests/)
   and runs in the browser. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PulseAnalytics = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);

  function median(xs) {
    const s = xs.filter((x) => x !== null).slice().sort((a, b) => a - b);
    if (!s.length) return null;
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  /* Curated narrative baskets, matched by symbol against whatever universe
     CoinGecko returned. A basket only appears when >=2 of its symbols are
     actually present, and the UI always shows which coins matched — the
     basket is a lens on live data, never a claim about missing coins. */
  const BASKETS = [
    { id: "defi", name: "DeFi & DEX", symbols: ["JUP", "RAY", "ORCA", "DRIFT", "KMNO", "JTO", "PYTH", "W"] },
    { id: "lst", name: "Liquid Staking", symbols: ["JITOSOL", "MSOL", "BNSOL", "INF", "JTO", "MNDE"] },
    { id: "depin", name: "DePIN", symbols: ["HNT", "RENDER", "RNDR", "IO", "GRASS", "NOS", "MOBILE", "IOT"] },
    { id: "ai", name: "AI Agents", symbols: ["AI16Z", "ELIZAOS", "VIRTUAL", "ARC", "SWARMS", "GRIFFAIN", "ZEREBRO", "FARTCOIN"] },
    { id: "meme", name: "Memecoins", symbols: ["BONK", "WIF", "POPCAT", "MEW", "BOME", "PNUT", "GOAT", "MOODENG", "FARTCOIN", "TRUMP"] },
    { id: "gaming", name: "Gaming & NFT Infra", symbols: ["AURY", "ATLAS", "POLIS", "MNFT", "CROWN", "SHDW"] },
    { id: "payments", name: "Payments & RWA", symbols: ["PYUSD", "USDY", "ONDO", "HONEY", "UXD"] },
  ];

  function normalizeCoin(c) {
    if (!c || typeof c !== "object") return null;
    const mcap = num(c.market_cap);
    if (!c.id || mcap === null || mcap <= 0) return null;
    return {
      id: String(c.id),
      symbol: String(c.symbol || "").toUpperCase(),
      name: String(c.name || c.id),
      image: c.image || null,
      price: num(c.current_price),
      mcap,
      volume: num(c.total_volume) || 0,
      change24h: num(c.price_change_percentage_24h_in_currency) ?? num(c.price_change_percentage_24h),
      change7d: num(c.price_change_percentage_7d_in_currency),
      rank: num(c.market_cap_rank),
      sparkline:
        c.sparkline_in_7d && Array.isArray(c.sparkline_in_7d.price)
          ? c.sparkline_in_7d.price.filter((x) => num(x) !== null)
          : [],
    };
  }

  function normalizeCoins(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.map(normalizeCoin).filter(Boolean).sort((a, b) => b.mcap - a.mcap);
  }

  function computeMetrics(coins) {
    const totalMcap = sum(coins.map((c) => c.mcap));
    const totalVolume = sum(coins.map((c) => c.volume));
    const changes = coins.map((c) => c.change24h).filter((x) => x !== null);
    const advancers = changes.filter((x) => x > 0).length;
    const decliners = changes.filter((x) => x < 0).length;
    const share = (n) => (totalMcap > 0 ? sum(coins.slice(0, n).map((c) => c.mcap)) / totalMcap : 0);
    const hhi = totalMcap > 0 ? sum(coins.map((c) => Math.pow(c.mcap / totalMcap, 2))) : 0;
    return {
      count: coins.length,
      totalMcap,
      totalVolume,
      volumeIntensity: totalMcap > 0 ? totalVolume / totalMcap : 0, // 24h vol / mcap
      advancers,
      decliners,
      breadth: changes.length ? advancers / changes.length : null, // share rising in 24h
      medianChange24h: median(changes),
      mcapWeightedChange24h:
        totalMcap > 0
          ? sum(coins.map((c) => (c.change24h === null ? 0 : c.mcap * c.change24h))) / totalMcap
          : null,
      top5Share: share(5),
      top10Share: share(10),
      longTailShare: 1 - share(10), // everything outside the top 10
      hhi, // 0..1 concentration; >0.25 is highly concentrated
    };
  }

  /* Transparent 0-100 composite. Each leg is shown in the UI so a reader can
     disagree with the weights instead of trusting a black box. */
  function healthScore(m) {
    if (!m || m.count === 0) return { score: null, legs: [] };
    const clamp01 = (x) => Math.max(0, Math.min(1, x));
    const legs = [
      { label: "Breadth (% rising, 24h)", value: m.breadth, points: 35 * clamp01(m.breadth ?? 0), max: 35 },
      {
        label: "Median 24h move (-5%..+5% scaled)",
        value: m.medianChange24h,
        points: 25 * clamp01(((m.medianChange24h ?? 0) + 5) / 10),
        max: 25,
      },
      {
        label: "Volume intensity (vol/mcap, 0..20% scaled)",
        value: m.volumeIntensity,
        points: 20 * clamp01(m.volumeIntensity / 0.2),
        max: 20,
      },
      {
        label: "Decentralisation of value (1 - top-10 share)",
        value: m.longTailShare,
        points: 20 * clamp01(m.longTailShare / 0.6),
        max: 20,
      },
    ];
    return { score: Math.round(sum(legs.map((l) => l.points))), legs };
  }

  function narrativeBaskets(coins) {
    const bySymbol = new Map();
    for (const c of coins) if (!bySymbol.has(c.symbol)) bySymbol.set(c.symbol, c);
    const totalMcap = sum(coins.map((c) => c.mcap)) || 1;
    return BASKETS.map((b) => {
      const members = b.symbols.map((s) => bySymbol.get(s)).filter(Boolean);
      if (members.length < 2) return null;
      const mcap = sum(members.map((c) => c.mcap));
      const wChange = sum(members.map((c) => (c.change24h === null ? 0 : c.mcap * c.change24h))) / mcap;
      const wChange7dMembers = members.filter((c) => c.change7d !== null);
      const wChange7d = wChange7dMembers.length
        ? sum(wChange7dMembers.map((c) => c.mcap * c.change7d)) / sum(wChange7dMembers.map((c) => c.mcap))
        : null;
      const up = members.filter((c) => (c.change24h ?? 0) > 0).length;
      return {
        id: b.id,
        name: b.name,
        members: members.map((c) => c.symbol),
        memberCount: members.length,
        mcap,
        shareOfUniverse: mcap / totalMcap,
        weightedChange24h: wChange,
        weightedChange7d: wChange7d,
        breadth: up / members.length,
        volumeIntensity: mcap > 0 ? sum(members.map((c) => c.volume)) / mcap : 0,
        // Momentum rewards a move that is broad inside the basket, not one coin.
        momentum: wChange * (0.5 + 0.5 * (up / members.length)),
      };
    })
      .filter(Boolean)
      .sort((a, b) => b.momentum - a.momentum);
  }

  function movers(coins, { minMcap = 1e6, limit = 5 } = {}) {
    const eligible = coins.filter((c) => c.mcap >= minMcap && c.change24h !== null);
    const sorted = eligible.slice().sort((a, b) => b.change24h - a.change24h);
    return { gainers: sorted.slice(0, limit), losers: sorted.slice(-limit).reverse() };
  }

  const pct = (x, digits = 1) => (x === null || x === undefined ? "n/a" : `${x >= 0 ? "+" : ""}${x.toFixed(digits)}%`);
  const sharePct = (x) => `${(x * 100).toFixed(1)}%`;

  /* Rule-based insight layer: every sentence is traceable to a number above.
     No invented causes — it says what moved and how broad/concentrated it is,
     and flags when the data does NOT support a strong claim. */
  function generateInsights(m, baskets) {
    const out = { headline: "", bullets: [], risks: [] };
    if (!m || m.count === 0) {
      out.headline = "No data yet.";
      return out;
    }
    const breadthPct = m.breadth === null ? null : Math.round(m.breadth * 100);
    const mood =
      m.breadth === null ? "unclear" : m.breadth >= 0.6 ? "broadly risk-on" : m.breadth <= 0.4 ? "broadly risk-off" : "mixed / selective";
    out.headline = `Solana long tail is ${mood}: ${breadthPct}% of tracked coins are up in 24h, median move ${pct(m.medianChange24h)}.`;

    if (baskets.length) {
      const top = baskets[0];
      const bottom = baskets[baskets.length - 1];
      out.bullets.push(
        `Strongest narrative: ${top.name} — market-cap-weighted ${pct(top.weightedChange24h)} in 24h` +
          (top.weightedChange7d !== null ? `, ${pct(top.weightedChange7d)} over 7d` : "") +
          `, with ${Math.round(top.breadth * 100)}% of its ${top.memberCount} tracked coins rising (${top.members.join(", ")}).`
      );
      if (bottom.id !== top.id) {
        out.bullets.push(
          `Weakest narrative: ${bottom.name} at ${pct(bottom.weightedChange24h)} (24h, cap-weighted). ` +
            `The gap between strongest and weakest is ${(top.weightedChange24h - bottom.weightedChange24h).toFixed(1)} pts — ` +
            (Math.abs(top.weightedChange24h - bottom.weightedChange24h) >= 5
              ? "rotation, not a uniform market move."
              : "a fairly uniform move across narratives.")
        );
      }
    }
    out.bullets.push(
      `Concentration: the top 10 coins hold ${sharePct(m.top10Share)} of tracked market cap; the long tail outside them is ${sharePct(m.longTailShare)}. ` +
        (m.longTailShare < 0.15
          ? "Headline moves mostly reflect a few large coins."
          : "There is real value beyond the top 10, so breadth is worth watching.")
    );
    out.bullets.push(
      `Liquidity pulse: 24h volume is ${sharePct(m.volumeIntensity)} of tracked market cap ` +
        (m.volumeIntensity >= 0.1 ? "— active turnover." : m.volumeIntensity >= 0.04 ? "— normal turnover." : "— thin turnover; moves can exaggerate.")
    );
    if (m.mcapWeightedChange24h !== null && m.medianChange24h !== null) {
      const divergence = m.mcapWeightedChange24h - m.medianChange24h;
      if (Math.abs(divergence) >= 2) {
        out.bullets.push(
          `Cap-weighted move (${pct(m.mcapWeightedChange24h)}) diverges from the median coin (${pct(m.medianChange24h)}) by ${divergence.toFixed(1)} pts: ` +
            (divergence > 0 ? "large caps are carrying the headline while the typical coin lags." : "the typical coin is holding up better than the large caps.")
        );
      }
    }

    if (m.hhi >= 0.25) out.risks.push(`High concentration (HHI ${m.hhi.toFixed(2)}): a handful of coins dominate; treat index-style moves with care.`);
    if (m.volumeIntensity < 0.03) out.risks.push("Thin volume relative to market cap — prices in the tail may be stale or jumpy.");
    if (m.breadth !== null && m.breadth >= 0.75) out.risks.push("Breadth above 75% is euphoric territory historically; it rarely stays there.");
    if (m.breadth !== null && m.breadth <= 0.25) out.risks.push("Breadth below 25% signals capitulation-style selling across the tail.");
    if (!out.risks.length) out.risks.push("No concentration, liquidity or breadth extremes flagged by the current rules.");
    return out;
  }

  function recapText(m, baskets, insights, sourceLabel) {
    const lines = [
      "Solana Long-Tail Pulse — daily recap",
      insights.headline,
      ...insights.bullets.map((b) => `• ${b}`),
      `• Watch: ${insights.risks[0]}`,
      `Source: ${sourceLabel}. Not financial advice.`,
    ];
    return lines.join("\n");
  }

  /* Solana getRecentPerformanceSamples -> TPS. Non-vote TPS is the honest
     "real activity" number; total TPS includes validator votes. */
  function tpsFromSamples(samples) {
    if (!Array.isArray(samples) || !samples.length) return null;
    const valid = samples.filter((s) => s && num(s.samplePeriodSecs) > 0);
    if (!valid.length) return null;
    const avg = (fn) => sum(valid.map(fn)) / valid.length;
    return {
      samples: valid.length,
      tps: avg((s) => (s.numTransactions || 0) / s.samplePeriodSecs),
      nonVoteTps: avg((s) => (s.numNonVoteTransactions || 0) / s.samplePeriodSecs),
      slotsPerSecond: avg((s) => (s.numSlots || 0) / s.samplePeriodSecs),
    };
  }


  /* Pool survival radar (merged from the parallel pool-radar build):
     explainable 0-100 score from GeckoTerminal onchain fields only.
     Liquidity 30 + turnover 25 + age 20 + trader breadth 15 + buy/sell
     balance 10. Risk flags surface thin liquidity, wash-trading risk
     (volume >> liquidity), brand-new pools and sell pressure. */
  function poolSurvival(pool, nowMs) {
    const a = (pool && pool.attributes) || {};
    const f = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
    const liq = f(a.reserve_in_usd);
    const vol = f(a.volume_usd && a.volume_usd.h24);
    const created = Date.parse(a.pool_created_at || "");
    const ageH = Number.isFinite(created) ? Math.max(0, ((nowMs || Date.now()) - created) / 36e5) : 0;
    const tx = (a.transactions && a.transactions.h24) || {};
    const traders = tx.unique_traders || 0, buys = tx.buys || 0, sells = tx.sells || 0;
    const ratio = vol / Math.max(liq, 1);
    // Turnover peaks at healthy churn (vol/liq 2-10x) and decays beyond it,
    // so wash-style volume far above liquidity cannot buy a survival score.
    const turnover = ratio <= 2 ? ratio * 12.5 : ratio <= 10 ? 25 : 25 * Math.sqrt(10 / ratio);
    const parts = {
      liquidity: Math.min(30, Math.log10(liq + 1) * 6),
      turnover,
      age: Math.min(20, Math.log10(ageH + 1) * 13),
      breadth: Math.min(15, Math.log10(traders + 1) * 5),
      balance: buys + sells ? 10 * (1 - Math.abs(buys - sells) / (buys + sells)) : 0,
    };
    const score = Math.round(sum(Object.values(parts)));
    const grade = score >= 75 ? "A" : score >= 60 ? "B" : score >= 45 ? "C" : score >= 30 ? "D" : "F";
    const flags = [];
    if (liq < 5000) flags.push("thin liquidity");
    if (vol / Math.max(liq, 1) > 20) flags.push("wash-trading risk: volume >> liquidity");
    if (ageH < 2) flags.push("brand new (<2h)");
    if (sells > buys * 1.5 && buys > 0) flags.push("sell pressure");
    return {
      name: String(a.name || "Unknown pool"), dex: (pool.relationships && pool.relationships.dex && pool.relationships.dex.data && pool.relationships.dex.data.id) || "",
      score, grade, parts, flags, liq, vol, ageH, traders,
      change24h: a.price_change_percentage ? f(a.price_change_percentage.h24) : null,
      fdv: f(a.fdv_usd) || null,
    };
  }
  function normalizePools(raw, nowMs) {
    if (!Array.isArray(raw)) return [];
    return raw.map((p) => poolSurvival(p, nowMs)).sort((a, b) => b.score - a.score);
  }
  function poolSummary(pools) {
    return {
      tracked: pools.length,
      alive: pools.filter((p) => p.score >= 60).length,
      ghosts: pools.filter((p) => p.score < 30).length,
      liquidity: sum(pools.map((p) => p.liq)),
      volume: sum(pools.map((p) => p.vol)),
    };
  }

  return {
    BASKETS,
    median,
    normalizeCoins,
    computeMetrics,
    healthScore,
    narrativeBaskets,
    movers,
    generateInsights,
    recapText,
    tpsFromSamples,
    poolSurvival,
    normalizePools,
    poolSummary,
    pct,
    sharePct,
  };
});
