/**
 * Feed 场景（抖音小站）：只用独立单击（平台规范禁横向滑动/拖动/长按）。
 * 默认宣纸底；一排 5 个静态传统色色卡（每次进入随机挑一组，不滚动）；
 * 单击色卡 → 整屏立即铺成该色，中间显示色名（大字）+ hex/RGB + 该色对应的一句公版古诗 + 出处；
 * 再点另一个再换。标题/副标题白字 + 深色描边/阴影，深浅底色都清晰（浅色底再有上下暗角兜底）。
 * Feed 不承载完整局：进详情走平台「进入详情」主按钮（宿主提供，本场景不自绘入口）。
 */

import { drawText, fillRoundRect, measureText, paperTexture, strokeRoundRect, wrapPoem } from '../../../src/ui/draw';
import { FONT, font, PALETTE } from '../../../src/ui/theme';
import type { Box, Point, Scene, SceneApp } from '../shared/host';
import { applyVirtual, fitBox, inRect, paintBackground, toVirtual, type Fit, type Rect } from '../shared/layout';
import { FEED_SWATCH_COUNT, feedSelect, feedState, type FeedSwatch } from '../shared/session';

const VW = 440;
const VH = 800;
const TAP_SLOP = 22; // 手指移动超过这个逻辑像素就不算点按（把滑动留给宿主翻页）
const TAP_TIME = 750; // 按住超过这个毫秒数就不算点按

// 色卡行：5 个 80×96 虚拟单位（×≥1.12 设计像素 → 命中区 ≥88×88 设计像素）
const SWATCH_TOP = 606;
const SWATCH_W = 80;
const SWATCH_H = 96;
const SWATCH_GAP = 6;
const SWATCH_X0 = (VW - (FEED_SWATCH_COUNT * SWATCH_W + (FEED_SWATCH_COUNT - 1) * SWATCH_GAP)) / 2;
const SWATCHES: Rect[] = Array.from({ length: FEED_SWATCH_COUNT }, (_, i) => ({
  x: SWATCH_X0 + i * (SWATCH_W + SWATCH_GAP),
  y: SWATCH_TOP,
  w: SWATCH_W,
  h: SWATCH_H,
}));

const OUTLINE = 'rgba(30, 22, 14, 0.82)';

/**
 * Feed 用「整屏水平中线居中」的可用区：
 * 右侧平台互动列（头像/赞/评/藏）会被 main.ts 从 box 里扣掉，导致 box 整体偏左；
 * 这里以整屏中线为准，取左右对称的留白 = max(box.left, W - box.right)，右侧仍不越过 box.right（不压互动列）。
 * 没有 avoidAreas（如详情页 / 模拟器）时与 box 完全相同。
 */
function feedBox(app: SceneApp): Box | null {
  const b = app.box;
  if (!b) return null;
  const side = Math.max(b.left, app.W - b.right);
  const left = side;
  const right = app.W - side;
  if (right - left < 200) return b;
  return { left, right, top: b.top, bottom: b.bottom };
}

function feedFit(app: SceneApp): Fit | null {
  const b = feedBox(app);
  return b ? fitBox(b, VW, VH) : null;
}

function hitSwatch(p: Point): number {
  for (let i = 0; i < SWATCHES.length; i++) {
    if (inRect(p, SWATCHES[i])) return i;
  }
  return -1;
}

/** 白字 + 深色描边：深浅底色都清晰（不用 shadowBlur，避免 canvas2d 性能告警） */
function outlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: { size: number; weight?: number; strokeW: number; align?: CanvasTextAlign; maxWidth?: number; alpha?: number },
): void {
  drawText(ctx, text, x, y, {
    size: opts.size,
    weight: opts.weight ?? FONT.semibold,
    color: '#FFFDF7',
    align: opts.align ?? 'center',
    maxWidth: opts.maxWidth,
    alpha: opts.alpha,
    stroke: { color: OUTLINE, width: opts.strokeW },
  });
}

/** 整屏铺色：该色 + 轻微纸纹 + 上下暗角（浅色底上白字也清楚） */
function paintSelectedBg(ctx: CanvasRenderingContext2D, app: SceneApp, hex: string): void {
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, app.W, app.H);
  ctx.save();
  ctx.globalAlpha = 0.12;
  ctx.drawImage(paperTexture(720, 1560), 0, 0, app.W, app.H);
  ctx.restore();
  const g = ctx.createLinearGradient(0, 0, 0, app.H);
  g.addColorStop(0, 'rgba(20, 14, 8, 0.24)');
  g.addColorStop(0.32, 'rgba(20, 14, 8, 0)');
  g.addColorStop(0.72, 'rgba(20, 14, 8, 0)');
  g.addColorStop(1, 'rgba(20, 14, 8, 0.30)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, app.W, app.H);
}

function drawInfo(ctx: CanvasRenderingContext2D, sw: FeedSwatch): void {
  const cx = VW / 2;
  // 色名（大字）
  outlinedText(ctx, sw.name, cx, 276, { size: 64, weight: FONT.bold, strokeW: 8, maxWidth: VW - 72 });
  // hex · RGB
  outlinedText(ctx, `${sw.hex} · RGB ${sw.rgb.join(', ')}`, cx, 342, {
    size: 23,
    weight: FONT.semibold,
    strokeW: 4,
    maxWidth: VW - 80,
  });
  // 该色的一句公版古诗（来自 colors.poem.json）：白字 + 深色描边 + 阴影
  const lines = wrapPoem(ctx, sw.poem, 27, VW - 84, FONT.semibold);
  const lineH = 38;
  const firstY = 408;
  const poemW = lines.reduce((m, l) => Math.max(m, measureText(ctx, l, 27, FONT.semibold)), 0);
  const left = cx - poemW / 2;
  ctx.save();
  ctx.font = font(FONT.semibold, 27);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 5;
  ctx.strokeStyle = OUTLINE;
  lines.forEach((line, i) => ctx.strokeText(line, left, firstY + i * lineH));
  ctx.restore();
  lines.forEach((line, i) => {
    drawText(ctx, line, left, firstY + i * lineH, { size: 27, weight: FONT.semibold, color: '#FFFDF7', align: 'left' });
  });
  const authorY = firstY + (lines.length - 1) * lineH + 46;
  outlinedText(ctx, `—— ${sw.author}《${sw.poemSource}》`, cx, authorY, {
    size: 20,
    weight: FONT.regular,
    strokeW: 3,
    maxWidth: VW - 80,
    alpha: 0.95,
  });
}

function drawIntro(ctx: CanvasRenderingContext2D): void {
  const cx = VW / 2;
  drawText(ctx, '点一抹中国色', cx, 300, { size: 46, weight: FONT.bold, color: PALETTE.ink });
  drawText(ctx, '看看它的名字与诗句', cx, 360, { size: 26, color: PALETTE.inkSoft });
}

function drawSwatches(ctx: CanvasRenderingContext2D): void {
  feedState.palette.forEach((sw, i) => {
    const r = SWATCHES[i];
    const selected = feedState.selected === i;
    fillRoundRect(ctx, r.x, r.y, r.w, r.h, 16, sw.hex);
    // 细描边（深/浅底都能看出边界）
    strokeRoundRect(ctx, r.x, r.y, r.w, r.h, 16, 'rgba(43, 33, 24, 0.18)', 1.5);
    strokeRoundRect(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, 14, 'rgba(255, 253, 247, 0.55)', 1.5);
    if (!selected) return;
    // 选中：白色外环 + 右上角对勾
    strokeRoundRect(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 20, 'rgba(255, 253, 247, 0.4)', 2);
    strokeRoundRect(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 18, '#FFFDF7', 3.5);
    ctx.beginPath();
    ctx.arc(r.x + r.w - 10, r.y + 10, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFDF7';
    ctx.fill();
    drawText(ctx, '✓', r.x + r.w - 10, r.y + 11, { size: 16, weight: FONT.bold, color: PALETTE.ink });
  });
}

export function createScene(): Scene {
  let app: SceneApp | null = null;
  let press: { id: number; cx: number; cy: number; time: number; moved: boolean; index: number } | null = null;

  function currentFit(): Fit | null {
    if (!app) return null;
    return feedFit(app);
  }

  return {
    mount(hostApp) {
      app = hostApp;
      press = null;
    },

    unmount() {
      press = null;
      app = null;
    },

    cancelPress() {
      press = null;
    },

    onLayout() {
      press = null;
    },

    update() {
      return false; // 静态画面：无动画，等下一次点按再重绘
    },

    onPointer(type, p, e) {
      if (!app) return;
      const fit = currentFit();
      if (!fit) return;
      if (type === 'pointerdown') {
        if (press) return;
        const index = hitSwatch(toVirtual(p, fit));
        if (index < 0) return;
        press = { id: e.pointerId, cx: e.clientX, cy: e.clientY, time: e.timeStamp, moved: false, index };
        app.invalidate();
        return;
      }
      if (!press || e.pointerId !== press.id) return;
      if (!press.moved && Math.hypot(e.clientX - press.cx, e.clientY - press.cy) > TAP_SLOP) {
        press.moved = true;
        app.invalidate();
      }
      if (type === 'pointerup') {
        if (!press.moved && e.timeStamp - press.time <= TAP_TIME) {
          // 安全区可能在按下和抬手之间变化：按当前 box 重新确认命中同一色卡
          const fresh = hitSwatch(toVirtual(p, fit));
          if (fresh === press.index && feedSelect(fresh)) app.vibrate();
        }
        press = null;
        app.invalidate();
        return;
      }
      if (type === 'pointercancel') {
        press = null;
        app.invalidate();
      }
    },

    render(ctx) {
      if (!app) return;
      paintBackground(ctx, app);
      const fit = feedFit(app);
      if (!fit) return;
      const selected = feedState.selected !== null ? feedState.palette[feedState.selected] : null;
      if (selected) paintSelectedBg(ctx, app, selected.hex);
      applyVirtual(ctx, fit);
      const cx = VW / 2;

      // 标题与副标题：白字 + 深色描边/阴影（深浅底色都清晰）
      outlinedText(ctx, '诗中有色', cx, 60, { size: 58, weight: FONT.bold, strokeW: 8 });
      outlinedText(ctx, '点色卡 · 换一抹中国色', cx, 112, { size: 26, weight: FONT.semibold, strokeW: 4, maxWidth: VW - 48 });

      if (selected) drawInfo(ctx, selected);
      else drawIntro(ctx);
      drawSwatches(ctx);

      ctx.restore();
    },
  };
}
