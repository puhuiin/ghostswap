"use client";

import { useCallback, useMemo, useState } from "react";
import clsx from "clsx";
import { useAccount, useConnect, useDisconnect } from "wagmi";
import { parseIntent, type ParsedIntent } from "@/lib/intent";
import { fetchExecute, fetchRoute, type ExecuteResponse, type RouteResponse } from "@/lib/api";

const DEMO_INTENT = "Swap 100 USDC to ETH with lowest cost";

export default function HomePage() {
  const { address, isConnected } = useAccount();
  const { connect, connectors, isPending: connectPending } = useConnect();
  const { disconnect } = useDisconnect();

  const [intentText, setIntentText] = useState(DEMO_INTENT);
  const [parsed, setParsed] = useState<ParsedIntent | null>(() => parseIntent(DEMO_INTENT));

  const [route, setRoute] = useState<RouteResponse | null>(null);
  const [exec, setExec] = useState<ExecuteResponse | null>(null);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [loadingExec, setLoadingExec] = useState(false);
  const [panelLog, setPanelLog] = useState<string[]>([]);

  const pushLog = useCallback((line: string) => {
    setPanelLog((p) => [...p, `[${new Date().toLocaleTimeString()}] ${line}`]);
  }, []);

  const onIntentChange = useCallback((v: string) => {
    setIntentText(v);
    setParsed(parseIntent(v));
    setRoute(null);
    setExec(null);
  }, []);

  const canRoute = useMemo(() => !!parsed && isConnected, [parsed, isConnected]);

  const runRoute = useCallback(async () => {
    if (!parsed) return;
    setLoadingRoute(true);
    setExec(null);
    pushLog(`POST /api/route ${JSON.stringify(parsed)}`);
    try {
      const r = await fetchRoute({
        tokenIn: parsed.tokenIn,
        tokenOut: parsed.tokenOut,
        amount: parsed.amount,
      });
      setRoute(r);
      pushLog(`Route: ${JSON.stringify(r)}`);
    } catch (e) {
      setRoute(null);
      pushLog(`Route error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setLoadingRoute(false);
    }
  }, [parsed, pushLog]);

  const runExecute = useCallback(async () => {
    if (!parsed || !route?.route) {
      pushLog("请先成功获取路由。");
      return;
    }
    setLoadingExec(true);
    const payload = {
      ...route,
      tokenIn: parsed.tokenIn,
      tokenOut: parsed.tokenOut,
      amount: parsed.amount,
      user: address,
    };
    pushLog(`POST /api/execute (含敏感字段，TEE 外仅作传输)`);
    try {
      const out = await fetchExecute(payload);
      setExec(out);
      pushLog(`Execute ok. proof=${out.proof.slice(0, 16)}…`);
      if (out.logs?.length) out.logs.forEach((l) => pushLog(l));
    } catch (e) {
      setExec(null);
      pushLog(`Execute error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setLoadingExec(false);
    }
  }, [address, parsed, route, pushLog]);

  const runFullFlow = useCallback(async () => {
    if (!parsed) return;
    setExec(null);
    setLoadingRoute(true);
    setLoadingExec(false);
    pushLog(`POST /api/route ${JSON.stringify(parsed)}`);
    try {
      const r = await fetchRoute({
        tokenIn: parsed.tokenIn,
        tokenOut: parsed.tokenOut,
        amount: parsed.amount,
      });
      setRoute(r);
      pushLog(`Route: ${JSON.stringify(r)}`);

      setLoadingRoute(false);
      setLoadingExec(true);
      const payload = {
        ...r,
        tokenIn: parsed.tokenIn,
        tokenOut: parsed.tokenOut,
        amount: parsed.amount,
        user: address,
      };
      pushLog("POST /api/execute …");
      const out = await fetchExecute(payload);
      setExec(out);
      pushLog(`Execute ok. proof=${out.proof.slice(0, 16)}…`);
      out.logs?.forEach((l) => pushLog(l));
    } catch (e) {
      pushLog(`Flow error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setLoadingRoute(false);
      setLoadingExec(false);
    }
  }, [address, parsed, pushLog]);

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-12">
      <header className="space-y-3">
        <p className="text-xs font-medium uppercase tracking-[0.25em] text-accent-cyan/90">
          GhostSwap · MVP
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">
          Intent Swap Lab
        </h1>
        <p className="max-w-xl text-sm leading-relaxed text-zinc-400">
          基于规则的路由模拟、Express API，以及 Node 侧模拟 TEE 执行。连接钱包后即可走通
          <code className="mx-1 rounded bg-surface-800 px-1.5 py-0.5 font-mono text-xs text-accent-cyan/90">
            /api/route
          </code>
          →
          <code className="mx-1 rounded bg-surface-800 px-1.5 py-0.5 font-mono text-xs text-accent-violet/90">
            /api/execute
          </code>
          全链路。
        </p>
      </header>

      <section className="rounded-2xl border border-white/10 bg-surface-900/60 p-6 shadow-glow backdrop-blur">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-medium text-zinc-200">钱包</h2>
            <p className="text-xs text-zinc-500">wagmi + 注入式连接器（MetaMask 等）</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!isConnected ? (
              <button
                type="button"
                disabled={connectPending || !connectors[0]}
                onClick={() => connectors[0] && connect({ connector: connectors[0] })}
                className="rounded-xl bg-gradient-to-r from-accent-cyan/90 to-accent-violet/90 px-4 py-2 text-sm font-semibold text-surface-950 shadow-glow disabled:opacity-40"
              >
                {connectPending ? "连接中…" : "连接钱包"}
              </button>
            ) : (
              <>
                <div className="rounded-xl border border-white/10 bg-surface-950/80 px-3 py-2 font-mono text-xs text-zinc-300">
                  {address?.slice(0, 6)}…{address?.slice(-4)}
                </div>
                <button
                  type="button"
                  onClick={() => disconnect()}
                  className="rounded-xl border border-white/15 px-4 py-2 text-sm text-zinc-300 hover:border-white/30"
                >
                  断开
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-surface-900/60 p-6 backdrop-blur">
        <label className="block text-sm font-medium text-zinc-200">交易意图</label>
        <p className="mt-1 text-xs text-zinc-500">
          支持类似：Swap 100 USDC to ETH with lowest cost
        </p>
        <textarea
          value={intentText}
          onChange={(e) => onIntentChange(e.target.value)}
          rows={3}
          className="mt-3 w-full resize-y rounded-xl border border-white/10 bg-surface-950/80 px-4 py-3 font-mono text-sm text-zinc-100 outline-none ring-accent-cyan/30 placeholder:text-zinc-600 focus:border-accent-cyan/40 focus:ring-2"
          placeholder="Swap …"
        />

        <div className="mt-4 grid gap-3 rounded-xl border border-white/5 bg-surface-950/50 p-4 md:grid-cols-3">
          <div>
            <p className="text-xs text-zinc-500">Token In</p>
            <p className="font-mono text-lg text-white">{parsed?.tokenIn ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs text-zinc-500">Amount</p>
            <p className="font-mono text-lg text-white">{parsed?.amount ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs text-zinc-500">Token Out</p>
            <p className="font-mono text-lg text-white">{parsed?.tokenOut ?? "—"}</p>
          </div>
        </div>

        {!parsed && (
          <p className="mt-3 text-sm text-amber-300/90">无法解析意图，请按示例格式输入。</p>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={!canRoute || loadingRoute}
            onClick={runRoute}
            className={clsx(
              "rounded-xl px-4 py-2.5 text-sm font-semibold transition",
              canRoute && !loadingRoute
                ? "border border-accent-cyan/40 bg-accent-cyan/10 text-accent-cyan hover:bg-accent-cyan/15"
                : "cursor-not-allowed border border-white/10 text-zinc-600"
            )}
          >
            {loadingRoute ? "路由中…" : "获取最优路由"}
          </button>

          <button
            type="button"
            disabled={!canRoute || !route?.route || loadingExec}
            onClick={runExecute}
            className={clsx(
              "rounded-xl px-4 py-2.5 text-sm font-semibold transition",
              canRoute && route?.route && !loadingExec
                ? "bg-gradient-to-r from-accent-cyan/90 to-accent-violet/90 text-surface-950 shadow-glow hover:opacity-95"
                : "cursor-not-allowed bg-white/5 text-zinc-600"
            )}
          >
            {loadingExec ? "TEE 执行中…" : "Execute Swap"}
          </button>

          <button
            type="button"
            disabled={!canRoute || loadingRoute || loadingExec}
            onClick={runFullFlow}
            className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-medium text-zinc-200 hover:border-white/30 disabled:cursor-not-allowed disabled:opacity-40"
          >
            一键：路由 + 执行
          </button>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-surface-900/60 p-5">
          <h3 className="text-sm font-semibold text-zinc-200">AI 路由结果</h3>
          {route ? (
            <ul className="mt-3 space-y-2 font-mono text-xs text-zinc-300">
              <li>
                <span className="text-zinc-500">route: </span>
                {JSON.stringify(route.route)}
              </li>
              <li>
                <span className="text-zinc-500">estimatedGas: </span>
                {route.estimatedGas}
              </li>
              <li>
                <span className="text-zinc-500">expectedOutput: </span>
                {route.expectedOutput}
              </li>
            </ul>
          ) : (
            <p className="mt-3 text-sm text-zinc-500">暂无。请先获取路由。</p>
          )}
        </div>

        <div className="rounded-2xl border border-white/10 bg-surface-900/60 p-5">
          <h3 className="text-sm font-semibold text-zinc-200">TEE 执行</h3>
          {exec ? (
            <ul className="mt-3 space-y-2 font-mono text-xs text-zinc-300">
              <li>
                <span className="text-zinc-500">amountOut: </span>
                {exec.amountOut}
              </li>
              {exec.receipt && (
                <li className="break-all">
                  <span className="text-zinc-500">receipt.route: </span>
                  {JSON.stringify(exec.receipt.route)}
                </li>
              )}
              <li className="break-all">
                <span className="text-zinc-500">proof: </span>
                {exec.proof}
              </li>
            </ul>
          ) : (
            <p className="mt-3 text-sm text-zinc-500">执行后在此显示证明与输出。</p>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-black/40 p-5">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-200">运行日志</h3>
          <button
            type="button"
            onClick={() => setPanelLog([])}
            className="text-xs text-zinc-500 hover:text-zinc-300"
          >
            清空
          </button>
        </div>
        <pre className="max-h-72 overflow-auto font-mono text-[11px] leading-relaxed text-emerald-300/90">
          {panelLog.length ? panelLog.join("\n") : "日志会显示 API 请求与 TEE 侧输出…"}
        </pre>
      </section>
    </main>
  );
}
