/* Solana Long-Tail Pulse — data layer + rendering.
   CoinGecko public API (keyless) is the core source; Solana mainnet RPC is
   read-only network state. Any failure degrades to clearly-labelled sample
   data — the page never presents sample numbers as live. */
(function () {
  "use strict";
  const A = window.PulseAnalytics;
  const CG_BASE = "https://api.coingecko.com/api/v3";
  const SOLANA_RPC = "https://api.mainnet-beta.solana.com";
  const GT_BASE = "https://api.geckoterminal.com/api/v2";
  const POOL_CACHE_KEY = "pulse-pool-cache-v1";
  const CACHE_KEY = "pulse-cg-cache-v1";
  const CACHE_MS = 5 * 60 * 1000;
  const forceSample = new URLSearchParams(location.search).get("sample") === "1";

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtUsd = (v) => {
    if (v === null || v === undefined) return "—";
    if (Math.abs(v) >= 1e12) return `$${(v / 1e12).toFixed(2)}T`;
    if (Math.abs(v) >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
    if (Math.abs(v) >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
    if (Math.abs(v) >= 1e3) return `$${(v / 1e3).toFixed(1)}K`;
    return `$${v.toFixed(2)}`;
  };
  const fmtPrice = (v) => {
    if (v === null || v === undefined) return "—";
    if (v >= 1) return `$${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
    if (v >= 0.01) return `$${v.toFixed(4)}`;
    return `$${v.toPrecision(3)}`;
  };
  const cls = (v) => (v === null || v === undefined ? "" : v >= 0 ? "up" : "down");
  const fmtInt = (v) => (v === null || v === undefined ? "—" : Math.round(v).toLocaleString("en-US"));

  let state = { coins: [], baskets: [], metrics: null, insights: null, source: "loading", filterBasket: null, recap: "" };

  async function fetchJson(url, options, timeoutMs = 12000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...options, signal: ctrl.signal, headers: { accept: "application/json", ...(options && options.headers) } });
      if (res.status === 429) throw new Error("CoinGecko rate limit (HTTP 429)");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function loadCoinGecko(force) {
    if (!force) {
      try {
        const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
        if (cached && Date.now() - cached.at < CACHE_MS && Array.isArray(cached.markets)) {
          return { markets: cached.markets, categories: cached.categories || [], cachedAt: cached.at };
        }
      } catch (_) { /* cache is best-effort */ }
    }
    // Sequential calls, smallest useful payload: keyless tier is rate-limited.
    const markets = await fetchJson(
      `${CG_BASE}/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=100&page=1&sparkline=true&price_change_percentage=24h,7d`
    );
    if (!Array.isArray(markets) || !markets.length) throw new Error("CoinGecko returned no Solana-ecosystem coins");
    let categories = [];
    try {
      const all = await fetchJson(`${CG_BASE}/coins/categories`);
      if (Array.isArray(all)) {
        categories = all.filter((c) => c && typeof c.id === "string" && c.id.includes("solana")).slice(0, 4);
      }
    } catch (_) { /* categories are enrichment; markets alone still tell the story */ }
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), markets, categories })); } catch (_) {}
    return { markets, categories, cachedAt: null };
  }

  async function loadSolana() {
    const body = [
      { jsonrpc: "2.0", id: 1, method: "getEpochInfo" },
      { jsonrpc: "2.0", id: 2, method: "getRecentPerformanceSamples", params: [5] },
      { jsonrpc: "2.0", id: 3, method: "getHealth" },
    ];
    const res = await fetchJson(SOLANA_RPC, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const byId = {};
    (Array.isArray(res) ? res : [res]).forEach((r) => { if (r && r.id) byId[r.id] = r.result; });
    const epoch = byId[1] || {};
    return {
      epoch: epoch.epoch ?? null,
      slotIndex: epoch.slotIndex ?? null,
      slotsInEpoch: epoch.slotsInEpoch ?? null,
      absoluteSlot: epoch.absoluteSlot ?? null,
      blockHeight: epoch.blockHeight ?? null,
      transactionCount: epoch.transactionCount ?? null,
      health: byId[3] || null,
      tps: A.tpsFromSamples(byId[2]),
    };
  }


  async function loadPools(force) {
    if (!force) {
      try {
        const cached = JSON.parse(localStorage.getItem(POOL_CACHE_KEY) || "null");
        if (cached && Date.now() - cached.at < CACHE_MS && Array.isArray(cached.pools)) return cached.pools;
      } catch (_) {}
    }
    const j = await fetchJson(`${GT_BASE}/networks/solana/trending_pools?page=1`);
    const pools = Array.isArray(j.data) ? j.data : [];
    if (!pools.length) throw new Error("GeckoTerminal returned no pools");
    try { localStorage.setItem(POOL_CACHE_KEY, JSON.stringify({ at: Date.now(), pools })); } catch (_) {}
    return pools;
  }

  const fmtAge = (h) => h < 1 ? `${Math.max(1, Math.round(h * 60))}m` : h < 48 ? `${h.toFixed(1)}h` : `${(h / 24).toFixed(1)}d`;

  function renderPools(rawPools, note) {
    const list = $("poolList"), summary = $("poolSummary");
    if (!rawPools) {
      summary.textContent = note || "Live pool data unavailable right now.";
      list.innerHTML = "";
      return;
    }
    const pools = A.normalizePools(rawPools);
    const sm = A.poolSummary(pools);
    summary.textContent = `${sm.tracked} trending pools tracked · ${sm.alive} alive (score ≥60) · ${sm.ghosts} ghosts (score <30) · liquidity ${fmtUsd(sm.liquidity)} · 24h volume ${fmtUsd(sm.volume)} · Data by CoinGecko API (GeckoTerminal onchain)`;
    list.innerHTML = pools.slice(0, 9).map((p) => `
      <article class="pool grade-${p.grade}">
        <div class="score"><span>${p.score}</span><small>${p.grade}</small></div>
        <div>
          <h3>${esc(p.name)} <span class="age">${fmtAge(p.ageH)} old${p.dex ? " · " + esc(p.dex) : ""}</span></h3>
          <div class="nums">
            <span>Liq <b>${fmtUsd(p.liq)}</b></span>
            <span>Vol 24h <b>${fmtUsd(p.vol)}</b></span>
            <span class="${cls(p.change24h)}">${A.pct(p.change24h)} 24h</span>
            <span><b>${fmtInt(p.traders)}</b> traders</span>
          </div>
          ${p.flags.length ? `<div class="flags">⚠ ${esc(p.flags.join(" · "))}</div>` : ""}
        </div>
      </article>`).join("");
  }

  function sparklineSvg(points, up) {
    if (!points || points.length < 2) return "—";
    const w = 96, h = 28, min = Math.min(...points), max = Math.max(...points), span = max - min || 1;
    const path = points.map((p, i) => `${((i / (points.length - 1)) * w).toFixed(1)},${(h - 2 - ((p - min) / span) * (h - 4)).toFixed(1)}`).join(" ");
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline fill="none" stroke="${up ? "#2ee59d" : "#ff6b7a"}" stroke-width="1.6" points="${path}"/></svg>`;
  }

  function renderTable() {
    const q = $("search").value.trim().toLowerCase();
    const sort = $("sortSel").value;
    let rows = state.coins.slice();
    if (state.filterBasket) {
      const basket = state.baskets.find((b) => b.id === state.filterBasket);
      if (basket) rows = rows.filter((c) => basket.members.includes(c.symbol));
    }
    if (q) rows = rows.filter((c) => c.name.toLowerCase().includes(q) || c.symbol.toLowerCase().includes(q));
    const key = { mcap: "mcap", change24h: "change24h", change7d: "change7d", volume: "volume" }[sort];
    rows.sort((a, b) => (b[key] ?? -Infinity) - (a[key] ?? -Infinity));
    $("coinRows").innerHTML = rows.map((c, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><span class="coin">${c.image ? `<img src="${esc(c.image)}" alt="" loading="lazy" />` : ""}<span>${esc(c.name)} <span class="sym">${esc(c.symbol)}</span></span></span></td>
        <td>${fmtPrice(c.price)}</td>
        <td class="${cls(c.change24h)}">${A.pct(c.change24h)}</td>
        <td class="${cls(c.change7d)}">${A.pct(c.change7d)}</td>
        <td>${fmtUsd(c.mcap)}</td>
        <td>${fmtUsd(c.volume)}</td>
        <td>${sparklineSvg(c.sparkline, (c.change7d ?? 0) >= 0)}</td>
      </tr>`).join("") || `<tr><td colspan="8">No coins match.</td></tr>`;
    $("clearFilter").hidden = !state.filterBasket;
  }

  function render(data) {
    const { coins, categories, solana, source, note } = data;
    const metrics = A.computeMetrics(coins);
    const baskets = A.narrativeBaskets(coins);
    const insights = A.generateInsights(metrics, baskets);
    const health = A.healthScore(metrics);
    state = { ...state, coins, baskets, metrics, insights, source };
    state.recap = A.recapText(metrics, baskets, insights,
      source === "live" ? "CoinGecko API (Solana ecosystem) + Solana RPC" : "SAMPLE DATA — illustrative only, not live");

    const badge = $("sourceBadge");
    if (source === "live") { badge.textContent = "● LIVE — CoinGecko API"; badge.className = "badge badge-live"; }
    else { badge.textContent = "● SAMPLE DATA — not live"; badge.className = "badge badge-sample"; }
    const banner = $("fallbackBanner");
    banner.hidden = !note;
    banner.textContent = note || "";

    $("headline").textContent = insights.headline;
    $("insightBullets").innerHTML = insights.bullets.map((b) => `<li>${esc(b)}</li>`).join("");
    $("riskLine").textContent = insights.risks.join(" ");
    $("updatedLine").textContent = source === "live"
      ? `Updated ${new Date().toLocaleTimeString()} · CoinGecko public API (keyless, 5-min browser cache) · Solana mainnet RPC`
      : "Showing illustrative sample values. Refresh to retry the live CoinGecko API.";

    $("healthScore").textContent = health.score === null ? "—" : `${health.score}/100`;
    $("healthLegs").textContent = health.legs.map((l) => `${l.label}: ${l.points.toFixed(1)}/${l.max}`).join(" · ");
    $("breadth").textContent = metrics.breadth === null ? "—" : `${Math.round(metrics.breadth * 100)}%`;
    $("breadth").className = `stat-value ${metrics.breadth >= 0.5 ? "up" : "down"}`;
    $("breadthSub").textContent = `${metrics.advancers} up · ${metrics.decliners} down (24h)`;
    $("medianChange").textContent = A.pct(metrics.medianChange24h);
    $("medianChange").className = `stat-value ${cls(metrics.medianChange24h)}`;
    $("totalMcap").textContent = fmtUsd(metrics.totalMcap);
    $("coinCount").textContent = `${metrics.count} coins tracked · vol ${fmtUsd(metrics.totalVolume)}/24h`;
    $("top10").textContent = A.sharePct(metrics.top10Share);
    $("longTailSub").textContent = `long tail outside top 10: ${A.sharePct(metrics.longTailShare)} · HHI ${metrics.hhi.toFixed(2)}`;
    $("volIntensity").textContent = A.sharePct(metrics.volumeIntensity);

    const maxMomentum = Math.max(1, ...baskets.map((b) => Math.abs(b.momentum)));
    $("narratives").innerHTML = baskets.map((b) => `
      <button type="button" class="narrative ${state.filterBasket === b.id ? "active" : ""}" data-basket="${esc(b.id)}" aria-pressed="${state.filterBasket === b.id}">
        <h3>${esc(b.name)} <span class="${cls(b.weightedChange24h)}">${A.pct(b.weightedChange24h)}</span></h3>
        <div class="bar"><i style="width:${Math.round((Math.abs(b.momentum) / maxMomentum) * 100)}%"></i></div>
        <div class="nums">
          <span>7d <b class="${cls(b.weightedChange7d)}">${A.pct(b.weightedChange7d)}</b></span>
          <span>Breadth <b>${Math.round(b.breadth * 100)}%</b></span>
          <span>Share <b>${A.sharePct(b.shareOfUniverse)}</b></span>
          <span>Momentum <b>${b.momentum.toFixed(1)}</b></span>
        </div>
        <div class="members">${esc(b.members.join(" · "))}</div>
      </button>`).join("") || `<p class="hint">No narrative basket had at least two tracked coins in this universe.</p>`;
    document.querySelectorAll("[data-basket]").forEach((el) => {
      el.addEventListener("click", () => {
        state.filterBasket = state.filterBasket === el.dataset.basket ? null : el.dataset.basket;
        renderTable();
        document.querySelectorAll("[data-basket]").forEach((n) => n.classList.toggle("active", n.dataset.basket === state.filterBasket));
      });
    });

    $("categories").innerHTML = (categories || []).map((c) => `
      <span class="chip">${esc(c.name)}: <b>${fmtUsd(c.market_cap)}</b> · 24h <b class="${cls(c.market_cap_change_24h)}">${A.pct(c.market_cap_change_24h)}</b> <span>(CoinGecko category)</span></span>`).join("");

    const { gainers, losers } = A.movers(coins);
    const moverLi = (c) => `<li><span>${esc(c.symbol)} <span class="sym">${esc(c.name)}</span></span><b class="${cls(c.change24h)}">${A.pct(c.change24h)}</b></li>`;
    $("gainers").innerHTML = gainers.map(moverLi).join("") || "<li>—</li>";
    $("losers").innerHTML = losers.map(moverLi).join("") || "<li>—</li>";

    if (solana) {
      const epochPct = solana.slotIndex !== null && solana.slotsInEpoch ? ((solana.slotIndex / solana.slotsInEpoch) * 100).toFixed(1) : null;
      $("solanaStats").innerHTML = `
        <dt>Epoch</dt><dd>${fmtInt(solana.epoch)}${epochPct ? ` (${epochPct}% through)` : ""}</dd>
        <dt>Absolute slot</dt><dd>${fmtInt(solana.absoluteSlot)}</dd>
        <dt>Block height</dt><dd>${fmtInt(solana.blockHeight)}</dd>
        <dt>Total TPS</dt><dd>${solana.tps ? fmtInt(solana.tps.tps) : "—"}</dd>
        <dt>Non-vote TPS</dt><dd>${solana.tps ? fmtInt(solana.tps.nonVoteTps) : "—"}</dd>
        <dt>Transactions (lifetime)</dt><dd>${fmtInt(solana.transactionCount)}</dd>
        ${solana.health ? `<dt>RPC health</dt><dd>${esc(solana.health)}</dd>` : ""}`;
    } else {
      $("solanaStats").innerHTML = `<dt>Status</dt><dd>Solana RPC unreachable right now — market data above is unaffected.</dd>`;
    }
    renderTable();
  }

  async function load(force) {
    $("refreshBtn").disabled = true;
    const sample = window.PulseSample;
    if (forceSample) {
      render({ coins: A.normalizeCoins(sample.coins), categories: sample.categories, solana: sample.solana, source: "sample",
        note: "Sample mode (?sample=1): every number on this page is illustrative sample data, not live market data." });
      renderPools(null, "Sample mode: the pool survival radar is live-only (GeckoTerminal onchain data) and is not shown with invented pools. Remove ?sample=1 for live pools.");
      $("refreshBtn").disabled = false;
      return;
    }
    const [cg, sol, poolRes] = await Promise.allSettled([loadCoinGecko(force), loadSolana(), loadPools(force)]);
    if (poolRes.status === "fulfilled") renderPools(poolRes.value);
    else renderPools(null, `Live pool data unavailable (${poolRes.reason && poolRes.reason.message ? poolRes.reason.message : "network error"}) — keyless GeckoTerminal allows ~5 calls/min; wait a minute and Refresh. No pools are invented.`);
    const solana = sol.status === "fulfilled" ? sol.value : null;
    if (cg.status === "fulfilled") {
      render({ coins: A.normalizeCoins(cg.value.markets), categories: cg.value.categories, solana, source: "live",
        note: cg.value.cachedAt ? "Showing CoinGecko data cached in your browser within the last 5 minutes (rate-limit friendly). Hit Refresh for a fresh pull." : "" });
    } else {
      render({ coins: A.normalizeCoins(sample.coins), categories: sample.categories, solana, source: "sample",
        note: `Live CoinGecko data unavailable (${cg.reason && cg.reason.message ? cg.reason.message : "network error"}). Showing clearly-labelled SAMPLE data so the dashboard stays explorable — do not trade on these numbers.` });
    }
    $("refreshBtn").disabled = false;
  }

  $("refreshBtn").addEventListener("click", () => load(true));
  $("search").addEventListener("input", renderTable);
  $("sortSel").addEventListener("change", renderTable);
  $("clearFilter").addEventListener("click", () => { state.filterBasket = null; renderTable(); });
  $("copyBtn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(state.recap || "No recap yet — data still loading.");
      $("copyBtn").textContent = "Copied ✓";
    } catch (_) {
      $("copyBtn").textContent = "Copy failed — select manually";
    }
    setTimeout(() => { $("copyBtn").textContent = "Copy daily recap"; }, 2200);
  });

  load(false);
})();
