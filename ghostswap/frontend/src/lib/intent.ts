export type ParsedIntent = {
  tokenIn: string;
  tokenOut: string;
  amount: number;
};

/**
 * Parse natural-language swap intent (MVP).
 * Example: "Swap 100 USDC to ETH with lowest cost"
 */
export function parseIntent(text: string): ParsedIntent | null {
  const t = text.trim();
  const m = t.match(
    /swap\s+([\d.,]+)\s+(\w+)\s+(?:to|into|for)\s+(\w+)/i
  );
  if (!m) return null;
  const amount = Number.parseFloat(m[1].replace(/,/g, ""));
  if (Number.isNaN(amount)) return null;
  return {
    amount,
    tokenIn: m[2].toUpperCase(),
    tokenOut: m[3].toUpperCase(),
  };
}
