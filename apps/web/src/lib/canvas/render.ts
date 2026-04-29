import type { Stroke } from "@decentdraw/shared";

type RenderOptions = {
  width: number;
  height: number;
  background?: string;
};

type SupportedCanvasContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function strokeColor(stroke: Stroke) {
  return stroke.tool === "eraser" ? "#f8f4ea" : stroke.color;
}

export function drawStroke(
  ctx: SupportedCanvasContext,
  stroke: Stroke
) {
  if (stroke.points.length === 0) {
    return;
  }

  const points = stroke.points;
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = strokeColor(stroke);
  ctx.lineWidth = stroke.size;
  ctx.beginPath();
  ctx.moveTo(points[0]!.x, points[0]!.y);

  if (points.length === 1) {
    ctx.lineTo(points[0]!.x + 0.01, points[0]!.y + 0.01);
  } else {
    for (let index = 1; index < points.length; index += 1) {
      const point = points[index]!;
      ctx.lineTo(point.x, point.y);
    }
  }

  ctx.stroke();
  ctx.restore();
}

export function renderStrokesToCanvas(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  strokes: Stroke[],
  options: RenderOptions
) {
  const context = canvas.getContext("2d");

  if (!context || !("clearRect" in context)) {
    return;
  }

  context.clearRect(0, 0, options.width, options.height);
  context.fillStyle = options.background ?? "#f8f4ea";
  context.fillRect(0, 0, options.width, options.height);

  for (const stroke of strokes) {
    drawStroke(context, stroke);
  }
}

export async function renderStrokesToDataUrl(strokes: Stroke[], options: RenderOptions) {
  const canvas = document.createElement("canvas");
  canvas.width = options.width;
  canvas.height = options.height;
  renderStrokesToCanvas(canvas, strokes, options);
  return canvas.toDataURL("image/png");
}
