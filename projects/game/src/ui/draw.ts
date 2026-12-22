/** Canvas 2D 绘制小工具（不含业务逻辑）。 */

import { CREDIT_TEXT, font, PALETTE } from './theme';

export type Ctx = CanvasRenderingContext2D;

export function roundRectPath(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

export function fillRoundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string): void {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function strokeRoundRect(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  stroke: string,
  lineWidth = 2,
): void {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

export interface TextOpts {
  size: number;
  weight?: number;
  color?: string;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  maxWidth?: number;
  alpha?: number;
  stroke?: { color: string; width: number };
  letterSpacing?: number;
}

export function drawText(ctx: Ctx, text: string, x: number, y: number, opts: TextOpts): number {
  const { size, weight = 400, color = PALETTE.ink, align = 'center', baseline = 'middle', maxWidth, alpha, stroke } = opts;
  ctx.save();
  ctx.font = font(weight, size);
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  if (alpha !== undefined) ctx.globalAlpha *= alpha;
  if (stroke) {
    ctx.lineWidth = stroke.width;
    ctx.strokeStyle = stroke.color;
    ctx.lineJoin = 'round';
    if (maxWidth) ctx.strokeText(text, x, y, maxWidth);
    else ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = color;
  if (maxWidth) ctx.fillText(text, x, y, maxWidth);
  else ctx.fillText(text, x, y);
  const w = Math.min(ctx.measureText(text).width, maxWidth ?? Infinity);
  ctx.restore();
  return w;
}

export function measureText(ctx: Ctx, text: string, size: number, weight = 400): number {
  ctx.save();
  ctx.font = font(weight, size);
  const w = ctx.measureText(text).width;
  ctx.restore();
  return w;
}

/** 不能出现在行首的标点（中文排版避头尾的简化版） */
const NO_LINE_START = '，。；、！？：）」』》〉”’…,.!?;:)]}';

/**
 * 按字符折行（中文没有空格分词，逐字测量）。maxWidth 为像素宽度。
 * 标点不落行首：若下一字是标点，则强行把它留在本行。
 */
export function wrapText(ctx: Ctx, text: string, size: number, maxWidth: number, weight = 400): string[] {
  ctx.save();
  ctx.font = font(weight, size);
  const lines: string[] = [];
  let line = '';
  let lineW = 0;
  const chars = [...text];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === '\n') {
      lines.push(line);
      line = '';
      lineW = 0;
      continue;
    }
    const w = ctx.measureText(ch).width;
    if (line && lineW + w > maxWidth) {
      if (NO_LINE_START.includes(ch)) {
        // 标点挤在本行末尾
        line += ch;
        lines.push(line);
        line = '';
        lineW = 0;
        continue;
      }
      lines.push(line);
      line = ch;
      lineW = w;
    } else {
      line += ch;
      lineW += w;
    }
  }
  if (line) lines.push(line);
  ctx.restore();
  return lines;
}

/**
 * 古诗折行：优先在标点后断句（保留原诗全部标点，不删句末句号）；
 * 相邻短句贪心拼在同一行，单句仍超宽时逐字折行（标点不落行首）。
 * 只影响版式，不改动题库原文。
 */
export function wrapPoem(ctx: Ctx, poem: string, size: number, maxWidth: number, weight = 600): string[] {
  ctx.save();
  ctx.font = font(weight, size);
  const clauses = poem
    .trim()
    .split(/(?<=[，。；！？：、])/u)
    .map((c) => c.trim())
    .filter(Boolean);
  const out: string[] = [];
  for (const clause of clauses) {
    if (ctx.measureText(clause).width <= maxWidth) {
      const last = out[out.length - 1];
      if (last !== undefined && ctx.measureText(last + clause).width <= maxWidth) {
        out[out.length - 1] = last + clause;
      } else {
        out.push(clause);
      }
      continue;
    }
    // 单句过长：逐字折行；标点不落行首
    let line = '';
    for (const ch of [...clause]) {
      if (line && ctx.measureText(line + ch).width > maxWidth) {
        if (NO_LINE_START.includes(ch)) {
          out.push(line + ch);
          line = '';
        } else {
          out.push(line);
          line = ch;
        }
      } else {
        line += ch;
      }
    }
    if (line) out.push(line);
  }
  ctx.restore();
  return out;
}

/**
 * 画诗句块：各行左对齐（同一左边界），整块以 cx 水平居中。
 * 返回左边界 x（测试可断言各行起点一致）。
 */
export function drawPoemLines(
  ctx: Ctx,
  lines: string[],
  cx: number,
  firstY: number,
  lineH: number,
  opts: { size: number; weight?: number; color?: string },
): number {
  const { size, weight = 600, color = PALETTE.ink } = opts;
  const maxW = lines.reduce((m, line) => Math.max(m, measureText(ctx, line, size, weight)), 0);
  const left = cx - maxW / 2;
  lines.forEach((line, i) => {
    drawText(ctx, line, left, firstY + i * lineH, { size, weight, color, align: 'left' });
  });
  return left;
}

/** 宣纸底：米色纸面 + 细微纤维纹理 + 四周淡淡的暗角。按 (W,H) 缓存离屏 canvas。 */
const paperCache = new Map<string, HTMLCanvasElement>();

export function paperTexture(W: number, H: number): HTMLCanvasElement {
  const key = `${W}x${H}`;
  const cached = paperCache.get(key);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(0, 0, W, H);

  // 细纸纹：确定性的伪随机（固定种子，纹理每次都一样）
  let s = 20261222;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  ctx.lineCap = 'round';
  for (let i = 0; i < 340; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const len = 18 + rnd() * 70;
    const ang = (rnd() - 0.5) * 0.9;
    ctx.strokeStyle = rnd() > 0.5 ? 'rgba(122, 96, 60, 0.055)' : 'rgba(255, 250, 236, 0.35)';
    ctx.lineWidth = 0.8 + rnd() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  // 细小的纤维点
  for (let i = 0; i < 520; i++) {
    ctx.fillStyle = 'rgba(122, 96, 60, 0.06)';
    ctx.beginPath();
    ctx.arc(rnd() * W, rnd() * H, 0.6 + rnd() * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  // 四周淡淡的暗角：用半透明色带代替 CanvasGradient（部分原生 2D 宿主在渐变前会继承上次填充的透明度）
  const edge = 'rgba(120, 88, 48, 0.07)';
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, W, 28);
  ctx.fillRect(0, H - 28, W, 28);
  ctx.fillRect(0, 0, 22, H);
  ctx.fillRect(W - 22, 0, 22, H);

  paperCache.set(key, c);
  return c;
}

/** 竖排文字：逐字从上往下画。返回文字块的底部 y。 */
export function drawVerticalText(
  ctx: Ctx,
  text: string,
  cx: number,
  top: number,
  step: number,
  opts: TextOpts,
): number {
  let y = top;
  for (const ch of [...text]) {
    drawText(ctx, ch, cx, y, opts);
    y += step;
  }
  return y - step;
}

/**
 * 来源声明的折行：整句放得下就一行；放不下时在「：」「 与 」「《」等自然断点处
 * 选一个让两行尽量等宽、且都不超宽的断点，避免孤零零的「整理」落到第二行。
 */
export function creditLines(ctx: Ctx, size: number, maxWidth: number): string[] {
  ctx.save();
  ctx.font = font(400, size);
  const text = CREDIT_TEXT;
  if (ctx.measureText(text).width <= maxWidth) {
    ctx.restore();
    return [text];
  }
  const chars = [...text];
  const breakAfter = new Set(['：', ' ', '与']);
  let best: { lines: string[]; score: number } | null = null;
  // 先试两行
  for (let i = 1; i < chars.length - 1; i++) {
    if (!breakAfter.has(chars[i])) continue;
    const a = chars.slice(0, i + 1).join('').trimEnd();
    const b = chars.slice(i + 1).join('').trimStart();
    if (!a || !b) continue;
    const wa = ctx.measureText(a).width;
    const wb = ctx.measureText(b).width;
    if (wa > maxWidth || wb > maxWidth) continue;
    const score = Math.max(wa, wb);
    if (!best || score < best.score) best = { lines: [a, b], score };
  }
  ctx.restore();
  if (best) return best.lines;
  return wrapText(ctx, text, size, maxWidth, 400);
}

/** 画来源声明（自动折行、居中）。返回占用高度。 */
export function drawCredit(ctx: Ctx, cx: number, top: number, maxWidth: number, size = 21, color: string = PALETTE.inkFaint): number {
  const lines = creditLines(ctx, size, maxWidth);
  const lineH = Math.round(size * 1.5);
  lines.forEach((line, i) => {
    drawText(ctx, line, cx, top + i * lineH, { size, color });
  });
  return lines.length * lineH;
}
