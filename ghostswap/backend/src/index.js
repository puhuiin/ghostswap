import express from "express";
import cors from "cors";
import { findBestRoute } from "./routing/engine.js";
import { executeInTEE } from "./tee/executeInTEE.js";

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(cors({ origin: true }));
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "ghostswap-backend" });
});

/**
 * AI routing (rule-based MVP)
 */
app.post("/api/route", (req, res) => {
  try {
    const { tokenIn, tokenOut, amount } = req.body || {};
    const route = findBestRoute({
      tokenIn,
      tokenOut,
      amount: Number(amount),
    });
    res.json({ ok: true, ...route });
  } catch (e) {
    res.status(400).json({ ok: false, error: String(e.message || e) });
  }
});

/**
 * Simulated TEE execution
 */
app.post("/api/execute", async (req, res) => {
  try {
    const body = req.body || {};
    const tee = await executeInTEE(body);
    res.json({ ok: true, ...tee });
  } catch (e) {
    res.status(400).json({ ok: false, error: String(e.message || e) });
  }
});

app.listen(PORT, () => {
  console.log(`GhostSwap backend listening on http://localhost:${PORT}`);
});
