/**
 * Rule-based routing — replace `selectRoute` internals with ML later.
 * @module routing/engine
 */

/** @typedef {{ name: string; gasUnits: number; quote: (input: { tokenIn: string; tokenOut: string; amount: number }) => number }} DexQuote */

/** @type {DexQuote[]} */
const DEX_REGISTRY = [
  {
    name: "Uniswap",
    gasUnits: 145_000,
    quote: ({ tokenIn, tokenOut, amount }) => {
      const rate = mockSpotRate(tokenIn, tokenOut);
      return amount * rate * 0.997;
    },
  },
  {
    name: "SushiSwap",
    gasUnits: 152_000,
    quote: ({ tokenIn, tokenOut, amount }) => {
      const rate = mockSpotRate(tokenIn, tokenOut);
      return amount * rate * 0.9965;
    },
  },
  {
    name: "Curve",
    gasUnits: 128_000,
    quote: ({ tokenIn, tokenOut, amount }) => {
      const rate = mockSpotRate(tokenIn, tokenOut);
      return amount * rate * 0.9958;
    },
  },
];

/**
 * Mock price curve (hardcoded pairs). Extend or fetch from oracle in production.
 */
function mockSpotRate(tokenIn, tokenOut) {
  const key = `${normalize(tokenIn)}→${normalize(tokenOut)}`;
  const table = {
    "USDC→ETH": 1 / 3200,
    "ETH→USDC": 3200,
    "USDC→DAI": 1,
    "DAI→USDC": 1,
  };
  return table[key] ?? 1 / 3000;
}

function normalize(t) {
  return String(t || "").toUpperCase();
}

/**
 * Optional multi-hop placeholder for future expansion.
 */
export function buildCandidateRoutes(_input) {
  return [{ kind: "single-hop", dexes: DEX_REGISTRY.map((d) => d.name) }];
}

/**
 * @param {{ tokenIn: string; tokenOut: string; amount: number }} input
 */
export function findBestRoute(input) {
  const { tokenIn, tokenOut, amount } = input;
  if (!tokenIn || !tokenOut || amount == null || Number.isNaN(amount)) {
    throw new Error("Invalid routing input");
  }

  let best = null;
  for (const dex of DEX_REGISTRY) {
    const expectedOutput = dex.quote({ tokenIn, tokenOut, amount });
    const estimatedGasWei = dex.gasUnits * 12; // mock gas price * units
    const betterOutput = !best || expectedOutput > best.expectedOutput;
    const tieBreak =
      best &&
      expectedOutput === best.expectedOutput &&
      dex.gasUnits < best.gasUnits;
    if (betterOutput || tieBreak) {
      best = {
        route: [dex.name],
        expectedOutput,
        estimatedGas: estimatedGasWei,
        gasUnits: dex.gasUnits,
      };
    }
  }

  // MVP: optionally return a 2-hop synthetic route when "lowest cost" implies split (kept simple: best single DEX).
  return {
    route: best.route,
    estimatedGas: Math.round(best.estimatedGas),
    expectedOutput: Number(best.expectedOutput.toFixed(8)),
  };
}

export { DEX_REGISTRY };
