const base = () =>
  (process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:4000").replace(/\/$/, "");

export type RouteResponse = {
  ok: boolean;
  route: string[];
  estimatedGas: number;
  expectedOutput: number;
  error?: string;
};

export type ExecuteResponse = {
  ok: boolean;
  amountOut: number;
  proof: string;
  maskedPreview: unknown;
  receipt?: {
    route: string[];
    expectedOutput: number;
    estimatedGas?: number;
  };
  logs?: string[];
  error?: string;
};

export async function fetchRoute(body: {
  tokenIn: string;
  tokenOut: string;
  amount: number;
}): Promise<RouteResponse> {
  const res = await fetch(`${base()}/api/route`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as RouteResponse;
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export async function fetchExecute(payload: Record<string, unknown>): Promise<ExecuteResponse> {
  const res = await fetch(`${base()}/api/execute`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as ExecuteResponse;
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}
