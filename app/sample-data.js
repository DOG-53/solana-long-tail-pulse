/* SAMPLE / FALLBACK DATA — illustrative values invented for offline demo and
   screenshots. This is NOT live market data and the UI labels it as such
   whenever it is shown. Shape mirrors CoinGecko /coins/markets. */
(function (root) {
  "use strict";
  function spark(base, drift, wobble) {
    const pts = [];
    let v = base * (1 - drift / 100);
    for (let i = 0; i < 42; i++) {
      v *= 1 + drift / 100 / 42 + Math.sin(i * 1.7 + base) * wobble;
      pts.push(Number(v.toFixed(6)));
    }
    return { price: pts };
  }
  // [id, symbol, name, price, mcap($M), volume($M), 24h%, 7d%]
  const rows = [
    ["solana", "SOL", "Solana", 214.5, 116000, 4200, 2.4, 6.1],
    ["jupiter-exchange-solana", "JUP", "Jupiter", 0.82, 2650, 210, 5.8, 12.4],
    ["raydium", "RAY", "Raydium", 2.61, 720, 68, 4.1, 9.2],
    ["jito-governance-token", "JTO", "Jito", 2.94, 1050, 54, 3.2, 7.8],
    ["pyth-network", "PYTH", "Pyth Network", 0.16, 880, 61, 1.8, 3.4],
    ["bonk", "BONK", "Bonk", 0.000032, 2150, 310, 7.9, 15.2],
    ["dogwifcoin", "WIF", "dogwifhat", 1.92, 1910, 240, 6.4, 11.0],
    ["popcat", "POPCAT", "Popcat", 0.71, 690, 72, -2.1, 4.6],
    ["render-token", "RENDER", "Render", 4.18, 2160, 130, 3.9, 8.9],
    ["helium", "HNT", "Helium", 3.42, 610, 28, 2.2, 5.1],
    ["io-net", "IO", "io.net", 0.94, 210, 19, -1.4, -3.2],
    ["grass", "GRASS", "Grass", 1.58, 390, 33, 4.8, 10.3],
    ["drift-protocol", "DRIFT", "Drift", 0.62, 280, 21, 2.9, 6.7],
    ["kamino", "KMNO", "Kamino", 0.09, 240, 14, 1.1, 2.8],
    ["orca", "ORCA", "Orca", 2.35, 160, 9, -0.8, 1.9],
    ["marinade", "MNDE", "Marinade", 0.14, 95, 4, 0.6, 1.2],
    ["ai16z", "AI16Z", "ai16z", 0.41, 450, 88, 9.6, 21.5],
    ["fartcoin", "FARTCOIN", "Fartcoin", 0.88, 880, 150, 8.2, 18.0],
    ["goatseus-maximus", "GOAT", "Goatseus Maximus", 0.24, 240, 41, 5.1, 9.8],
    ["bome", "BOME", "BOOK OF MEME", 0.0061, 420, 55, -3.4, -1.1],
    ["aury", "AURY", "Aurory", 0.11, 9, 0.4, -1.9, -4.0],
    ["star-atlas", "ATLAS", "Star Atlas", 0.0038, 68, 3.1, 0.9, 2.2],
    ["shadow-token-2", "SHDW", "Shadow", 0.09, 16, 0.8, -0.5, -2.6],
    ["ondo-finance", "ONDO", "Ondo", 0.92, 2900, 120, 1.5, 4.4],
    ["wormhole", "W", "Wormhole", 0.11, 540, 26, -1.2, 0.8],
    ["me-w", "MEW", "cat in a dogs world", 0.0031, 275, 31, 3.6, 7.1],
  ];
  root.PulseSample = {
    label: "SAMPLE DATA (illustrative, not live)",
    coins: rows.map((r, i) => ({
      id: r[0],
      symbol: r[1].toLowerCase(),
      name: r[2],
      image: null,
      current_price: r[3],
      market_cap: r[4] * 1e6,
      total_volume: r[5] * 1e6,
      price_change_percentage_24h_in_currency: r[6],
      price_change_percentage_7d_in_currency: r[7],
      market_cap_rank: i + 1,
      sparkline_in_7d: spark(r[3], r[7], 0.004),
    })),
    categories: [
      { id: "solana-ecosystem", name: "Solana Ecosystem", market_cap: 132e9, market_cap_change_24h: 2.8, volume_24h: 5.9e9 },
      { id: "solana-meme-coins", name: "Solana Meme Coins", market_cap: 11.4e9, market_cap_change_24h: 6.9, volume_24h: 1.6e9 },
    ],
    solana: {
      epoch: 812,
      slotIndex: 221400,
      slotsInEpoch: 432000,
      absoluteSlot: 372000000,
      blockHeight: 341000000,
      transactionCount: 412000000000,
      tps: { samples: 5, tps: 3350, nonVoteTps: 1180, slotsPerSecond: 2.4 },
    },
  };
})(typeof self !== "undefined" ? self : this);
