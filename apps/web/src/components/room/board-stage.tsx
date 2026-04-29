"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Eraser, Palette, RotateCcw, SlidersHorizontal } from "lucide-react";

import type { Stroke, StrokePoint, StrokeTool } from "@decentdraw/shared";

import { renderStrokesToCanvas } from "@/lib/canvas/render";

const CANVAS_WIDTH = 960;
const CANVAS_HEIGHT = 640;

type BrushState = {
  color: string;
  size: number;
  tool: StrokeTool;
};

function createPoint(event: ReactPointerEvent<HTMLCanvasElement>, bounds: DOMRect): StrokePoint {
  const x = ((event.clientX - bounds.left) / bounds.width) * CANVAS_WIDTH;
  const y = ((event.clientY - bounds.top) / bounds.height) * CANVAS_HEIGHT;

  return {
    x,
    y,
    pressure: event.pressure || 0.5,
    t: Date.now()
  };
}

export function BoardStage(props: {
  strokes: Stroke[];
  isDrawer: boolean;
  maskedWord: string;
  remainingSeconds: number;
  brush: BrushState;
  onBrushChange: (brush: Partial<BrushState>) => void;
  onStroke: (stroke: Stroke) => Promise<void>;
  onClear: () => Promise<void>;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeIdRef = useRef<string | null>(null);
  const pendingPointsRef = useRef<StrokePoint[]>([]);
  const lastSentPointRef = useRef<number>(0);
  const [previewStroke, setPreviewStroke] = useState<Stroke | null>(null);

  const renderedStrokes = useMemo(
    () => (previewStroke ? [...props.strokes, previewStroke] : props.strokes),
    [previewStroke, props.strokes]
  );

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return;
    }

    renderStrokesToCanvas(canvas, renderedStrokes, {
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      background: "#f8f4ea"
    });
  }, [renderedStrokes]);

  const flushStroke = async (isFinal: boolean) => {
    if (!activeStrokeIdRef.current || pendingPointsRef.current.length === 0) {
      return;
    }

    const stroke: Stroke = {
      id: activeStrokeIdRef.current,
      playerId: "",
      tool: props.brush.tool,
      color: props.brush.color,
      size: props.brush.size,
      points: pendingPointsRef.current,
      createdAt: new Date().toISOString(),
      isFinal
    };

    pendingPointsRef.current = [];
    await props.onStroke(stroke);

    if (isFinal) {
      activeStrokeIdRef.current = null;
      setPreviewStroke(null);
    }
  };

  const beginStroke = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!props.isDrawer) {
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    const point = createPoint(event, bounds);
    const strokeId = globalThis.crypto?.randomUUID?.() ?? `stroke_${Math.random().toString(36).slice(2, 8)}`;

    activeStrokeIdRef.current = strokeId;
    pendingPointsRef.current = [point];
    lastSentPointRef.current = point.t;
    setPreviewStroke({
      id: strokeId,
      playerId: "",
      tool: props.brush.tool,
      color: props.brush.color,
      size: props.brush.size,
      points: [point],
      createdAt: new Date().toISOString(),
      isFinal: false
    });
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const extendStroke = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!props.isDrawer || !activeStrokeIdRef.current) {
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    const point = createPoint(event, bounds);

    pendingPointsRef.current.push(point);
    setPreviewStroke((current) =>
      current
        ? {
            ...current,
            points: [...current.points, point]
          }
        : current
    );

    if (point.t - lastSentPointRef.current > 32) {
      lastSentPointRef.current = point.t;
      void flushStroke(false);
    }
  };

  const finishStroke = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!props.isDrawer || !activeStrokeIdRef.current) {
      return;
    }

    void flushStroke(true);
    event.currentTarget.releasePointerCapture(event.pointerId);
  };

  return (
    <section className="panel rounded-[2rem] p-5 shadow-panel">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-sm uppercase tracking-[0.28em] text-sand/45">实时画板</div>
          <h2 className="mt-2 text-2xl font-semibold text-sand">
            {props.isDrawer ? "轮到你作画" : "观看画板并猜词"}
          </h2>
        </div>
        <div className="rounded-2xl border border-amber-300/25 bg-amber-300/10 px-4 py-2 text-sm text-amber-100">
          倒计时 {props.remainingSeconds}s
        </div>
      </div>

      <div className="mb-5 rounded-3xl border border-sand/10 bg-black/20 p-4">
        <div className="text-sm uppercase tracking-[0.28em] text-sand/45">
          {props.isDrawer ? "本回合词语" : "词语提示"}
        </div>
        <div className="mt-2 text-2xl font-semibold tracking-[0.35em] text-sand">{props.maskedWord}</div>
      </div>

      <div className="mb-5 overflow-hidden rounded-[1.75rem] border border-sand/10 bg-[#f8f4ea] p-3">
        <canvas
          className={`w-full rounded-[1.4rem] bg-[#f8f4ea] ${props.isDrawer ? "cursor-crosshair" : "cursor-default"}`}
          height={CANVAS_HEIGHT}
          onPointerDown={beginStroke}
          onPointerLeave={finishStroke}
          onPointerMove={extendStroke}
          onPointerUp={finishStroke}
          ref={canvasRef}
          width={CANVAS_WIDTH}
        />
      </div>

      <div className="grid gap-3 md:grid-cols-[1fr_1fr_1fr_auto]">
        <label className="rounded-2xl border border-sand/10 bg-black/20 p-4">
          <div className="mb-3 flex items-center gap-2 text-sm uppercase tracking-[0.24em] text-sand/45">
            <Palette className="h-4 w-4" />
            颜色
          </div>
          <input
            className="h-11 w-full rounded-2xl border border-sand/10 bg-black/20"
            disabled={!props.isDrawer}
            onChange={(event) => props.onBrushChange({ color: event.target.value })}
            type="color"
            value={props.brush.color}
          />
        </label>

        <label className="rounded-2xl border border-sand/10 bg-black/20 p-4">
          <div className="mb-3 flex items-center gap-2 text-sm uppercase tracking-[0.24em] text-sand/45">
            <SlidersHorizontal className="h-4 w-4" />
            画笔粗细
          </div>
          <input
            className="w-full accent-amber-300"
            disabled={!props.isDrawer}
            max={24}
            min={2}
            onChange={(event) => props.onBrushChange({ size: Number(event.target.value) })}
            type="range"
            value={props.brush.size}
          />
        </label>

        <div className="rounded-2xl border border-sand/10 bg-black/20 p-4">
          <div className="mb-3 flex items-center gap-2 text-sm uppercase tracking-[0.24em] text-sand/45">
            <Eraser className="h-4 w-4" />
            工具
          </div>
          <div className="flex gap-3">
            <button
              className={`rounded-2xl px-4 py-2 text-sm ${
                props.brush.tool === "brush" ? "bg-amber-300/15 text-amber-100" : "bg-sand/5 text-sand/70"
              }`}
              disabled={!props.isDrawer}
              onClick={() => props.onBrushChange({ tool: "brush" })}
              type="button"
            >
              画笔
            </button>
            <button
              className={`rounded-2xl px-4 py-2 text-sm ${
                props.brush.tool === "eraser" ? "bg-amber-300/15 text-amber-100" : "bg-sand/5 text-sand/70"
              }`}
              disabled={!props.isDrawer}
              onClick={() => props.onBrushChange({ tool: "eraser" })}
              type="button"
            >
              橡皮擦
            </button>
          </div>
        </div>

        <button
          className="rounded-2xl border border-sand/10 bg-sand/5 px-5 py-4 text-sm font-medium text-sand transition hover:border-sand/30 hover:bg-sand/10 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={!props.isDrawer}
          onClick={() => void props.onClear()}
          type="button"
        >
          <span className="inline-flex items-center gap-2">
            <RotateCcw className="h-4 w-4" />
            清屏
          </span>
        </button>
      </div>
    </section>
  );
}
