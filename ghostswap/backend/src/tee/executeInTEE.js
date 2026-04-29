/**
 * Simulated TEE: hides routing details from external observers until completion.
 * @module tee/executeInTEE
 */
import crypto from "node:crypto";

const REDACTED = "[REDACTED_IN_TEE]";

function maskRouteData(routeData) {
  const dexCount = Array.isArray(routeData.route) ? routeData.route.length : 0;
  return {
    stage: "pre_execution_external_view",
    route: REDACTED,
    tokenIn: REDACTED,
    tokenOut: REDACTED,
    amount: REDACTED,
    expectedOutput: REDACTED,
    estimatedGas: REDACTED,
    user: routeData.user ? REDACTED : undefined,
    _publicMetadata: {
      dexCount,
      mode: "tee-simulated",
    },
  };
}

function fakeExecutionProof(payload) {
  return crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

/**
 * @param {object} routeData - Output of findBestRoute + optional user/context
 * @returns {Promise<{ ok: boolean; amountOut: number; proof: string; maskedPreview: object; logs: string[] }>}
 */
export async function executeInTEE(routeData) {
  const logs = [];
  logs.push("[TEE] Session established (simulated enclave)");

  const maskedPreview = maskRouteData(routeData);
  logs.push(`[TEE] External view before execution: ${JSON.stringify(maskedPreview)}`);

  // Simulate async private execution
  await new Promise((r) => setTimeout(r, 120));

  const amountOut =
    typeof routeData.expectedOutput === "number"
      ? routeData.expectedOutput
      : Number(routeData.expectedOutput || 0);

  const settlement = {
    ok: true,
    amountOut,
    settledAt: new Date().toISOString(),
  };

  const proof = fakeExecutionProof({
    ...settlement,
    routeDigest: crypto
      .createHash("sha256")
      .update(JSON.stringify(routeData.route || []))
      .digest("hex"),
  });

  logs.push(`[TEE] Swap settled (mock). Output: ${amountOut}`);
  logs.push(`[TEE] Execution proof (sha256): ${proof}`);

  return {
    ok: true,
    amountOut,
    proof,
    maskedPreview,
    /** 结算后可见的摘要（掩码阶段已结束） */
    receipt: {
      route: routeData.route,
      expectedOutput: amountOut,
      estimatedGas: routeData.estimatedGas,
    },
    logs,
  };
}
