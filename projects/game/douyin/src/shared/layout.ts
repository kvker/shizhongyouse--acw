/** 抖音小站场景共用：安全区 box 到虚拟画布坐标的适配、背景绘制、矩形命中。 */

import type { Box, Point, SceneApp } from './host';
import { paperTexture } from '../../../src/ui/draw';
import { PALETTE } from '../../../src/ui/theme';

export interface Fit {
  /** 虚拟坐标 → 设计坐标（720×1560）的缩放 */
  s: number;
  /** 虚拟坐标 (0,0) 在设计坐标里的位置 */
  ox: number;
  oy: number;
}

/**
 * 把虚拟画布 vw×vh 等比缩放并居中放进安全区 box（设计坐标 720×1560）。
 * box 变小时整体等比缩小，文字/命中区始终落在安全区内。
 */
export function fitBox(box: Box, vw: number, vh: number): Fit {
  const w = Math.max(1, box.right - box.left);
  const h = Math.max(1, box.bottom - box.top);
  const s = Math.min(w / vw, h / vh);
  return { s, ox: box.left + (w - vw * s) / 2, oy: box.top + (h - vh * s) / 2 };
}

/** 设计坐标点 → 虚拟画布坐标 */
export function toVirtual(p: Point, fit: Fit): Point {
  return { x: (p.x - fit.ox) / fit.s, y: (p.y - fit.oy) / fit.s };
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function inRect(p: Point, r: Rect): boolean {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

/** 进入虚拟坐标系（ctx 已经是 720×1560 设计坐标的变换） */
export function applyVirtual(ctx: CanvasRenderingContext2D, fit: Fit): void {
  ctx.save();
  ctx.translate(fit.ox, fit.oy);
  ctx.scale(fit.s, fit.s);
}

/** 整屏宣纸底：先铺满整块画布（含留边），再按 720×1560 设计坐标画纸纹 */
export function paintBackground(ctx: CanvasRenderingContext2D, app: SceneApp): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = PALETTE.paperDeep;
  ctx.fillRect(0, 0, app.canvas.width, app.canvas.height);
  app.applyDesignTransform(ctx);
  ctx.drawImage(paperTexture(720, 1560), 0, 0, 720, 1560);
}

/** 画一个 ✕（字体里缺 U+2715 字形，改用矢量笔画，避免真机出方框） */
export function drawCross(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string, lineWidth: number): void {
  const h = size / 2;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - h, cy - h);
  ctx.lineTo(cx + h, cy + h);
  ctx.moveTo(cx + h, cy - h);
  ctx.lineTo(cx - h, cy + h);
  ctx.stroke();
  ctx.restore();
}
