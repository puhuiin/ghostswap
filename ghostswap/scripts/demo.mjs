/**
 * GhostSwap MVP demo — 打印完整链路日志。
 * 运行前请先启动 backend: `cd ghostswap/backend && npm run dev`
 *
 * Usage: node scripts/demo.mjs
 */
const BASE = process.env.GHOSTSWAP_BACKEND_URL || "http://localhost:4000";

async function main() {
  console.log("\n========== GhostSwap Demo ==========\n");

  const intentText = "Swap 100 USDC to ETH with lowest cost";
  console.log("1) Intent (raw)");
  console.log(`   ${intentText}\n`);

  const parsed = parseIntent(intentText);
  console.log("2) Parsed intent");
  console.log(`   ${JSON.stringify(parsed, null, 2)}\n`);

  console.log("3) AI routing → POST /api/route");
  const routeRes = await fetch(`${BASE}/api/route`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      tokenIn: parsed.tokenIn,
      tokenOut: parsed.tokenOut,
      amount: parsed.amount,
    }),
  });
  const route = await routeRes.json();
  if (!routeRes.ok) throw new Error(route.error || "route failed");
  console.log(`   ${JSON.stringify(route, null, 2)}\n`);

  console.log("4) TEE execution → POST /api/execute");
  const execRes = await fetch(`${BASE}/api/execute`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...route,
      tokenIn: parsed.tokenIn,
      tokenOut: parsed.tokenOut,
      amount: parsed.amount,
      user: "0x000000000000000000000000000000000000dEaD",
    }),
  });
  const exec = await execRes.json();
  if (!execRes.ok) throw new Error(exec.error || "execute failed");
  console.log("   maskedPreview (对外不可见路径/金额的模拟视图):");
  console.log(`   ${JSON.stringify(exec.maskedPreview, null, 2)}`);
  console.log("   receipt (结算后可读的摘要):");
  console.log(`   ${JSON.stringify(exec.receipt, null, 2)}`);
  console.log(`   proof: ${exec.proof}`);
  console.log(`   amountOut: ${exec.amountOut}\n`);

  if (exec.logs?.length) {
    console.log("5) TEE logs");
    exec.logs.forEach((l) => console.log(`   ${l}`));
  }

  console.log("\n========== Done ==========\n");
}

function parseIntent(text) {
  const m = text.trim().match(/swap\s+([\d.,]+)\s+(\w+)\s+(?:to|into|for)\s+(\w+)/i);
  if (!m) throw new Error("parse failed");
  return {
    amount: Number.parseFloat(m[1].replace(/,/g, "")),
    tokenIn: m[2].toUpperCase(),
    tokenOut: m[3].toUpperCase(),
  };
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
