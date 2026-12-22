/**
 * Feed 场景（抖音小站）：只用独立单击。
 * 展示一句诗 + 四个纯色块；点一下色块立即揭晓对错、色名与色值，并可点「换一题」再看一句。
 * 不弹窗/Toast/面板，不接完整局；进详情用平台主按钮（宿主提供，本场景不自绘入口）。
 */

import { FONT, PALETTE } from '../../../src/ui/theme';
import { drawPoemLines, drawText, fillRoundRect, strokeRoundRect, wrapPoem } from '../../../src/ui/draw';
import type { Point, Scene, SceneApp } from '../shared/host';
import { applyVirtual, drawCross, fitBox, inRect, paintBackground, toVirtual, type Fit, type Rect } from '../shared/layout';
import { feed, feedChoose, feedNext } from '../shared/session';

const VW = 440;
// 纵向压紧（原 830）：fitBox 按 min(boxW/VW, boxH/VH) 缩放，VH 变小 → 画面更大、底部留白更少
const VH = 768;
const TAP_SLOP = 22; // 手指移动超过这个逻辑像素就不算点按（把滑动留给宿主翻页）
const TAP_TIME = 750; // 按住超过这个毫秒数就不算点按
const REVEAL_SECONDS = 0.32;

const CARD: Rect = { x: 8, y: 100, w: 424, h: 158 };
const BLOCK_TOP = 276;
const BLOCK_GAP = 12;
const BLOCK_W = (VW - 16 - BLOCK_GAP) / 2; // 206
const BLOCK_H = 118;
const BLOCKS: Rect[] = [
  { x: 8, y: BLOCK_TOP, w: BLOCK_W, h: BLOCK_H },
  { x: 8 + BLOCK_W + BLOCK_GAP, y: BLOCK_TOP, w: BLOCK_W, h: BLOCK_H },
  { x: 8, y: BLOCK_TOP + BLOCK_H + BLOCK_GAP, w: BLOCK_W, h: BLOCK_H },
  { x: 8 + BLOCK_W + BLOCK_GAP, y: BLOCK_TOP + BLOCK_H + BLOCK_GAP, w: BLOCK_W, h: BLOCK_H },
];
const NEXT_BTN: Rect = { x: 110, y: 664, w: 220, h: 76 };

type Hit = { kind: 'block'; index: number; rect: Rect } | { kind: 'next'; rect: Rect };

function findHit(p: Point): Hit | null {
  if (!feed.revealed) {
    for (let i = 0; i < BLOCKS.length; i++) {
      if (inRect(p, BLOCKS[i])) return { kind: 'block', index: i, rect: BLOCKS[i] };
    }
    return null;
  }
  if (inRect(p, NEXT_BTN)) return { kind: 'next', rect: NEXT_BTN };
  return null;
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - (1 - c) ** 3;
}

export function createScene(): Scene {
  let app: SceneApp | null = null;
  let press: { id: number; cx: number; cy: number; time: number; moved: boolean; hit: Hit } | null = null;

  function currentFit(): Fit | null {
    if (!app || !app.box) return null;
    return fitBox(app.box, VW, VH);
  }

  function activate(hit: Hit): void {
    if (!app) return;
    if (hit.kind === 'block') {
      if (feedChoose(hit.index)) app.vibrate();
    } else if (hit.kind === 'next') {
      feedNext();
      app.vibrate();
    }
    press = null;
    app.invalidate();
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

    update(dt) {
      if (feed.revealed && feed.reveal < 1) {
        feed.reveal = Math.min(1, feed.reveal + dt / REVEAL_SECONDS);
        return feed.reveal < 1;
      }
      return false;
    },

    onPointer(type, p, e) {
      if (!app || !app.box) return;
      const fit = currentFit();
      if (!fit) return;
      if (type === 'pointerdown') {
        if (press) return;
        const hit = findHit(toVirtual(p, fit));
        if (!hit) return;
        press = { id: e.pointerId, cx: e.clientX, cy: e.clientY, time: e.timeStamp, moved: false, hit };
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
          // 安全区可能在按下和抬手之间变化，按当前的 box 再确认一次命中
          const fresh = findHit(toVirtual(p, fit));
          const same =
            fresh &&
            press.hit.kind === fresh.kind &&
            (press.hit.kind !== 'block' || (fresh.kind === 'block' && fresh.index === press.hit.index));
          if (same) activate(press.hit);
          else press = null;
        } else {
          press = null;
        }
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
      if (!app.box) return;
      const fit = fitBox(app.box, VW, VH);
      const qv = feed.view;
      const q = qv.question;
      const t = easeOutCubic(feed.reveal);

      applyVirtual(ctx, fit);

      // 标题与引导
      drawText(ctx, '诗中有色', VW / 2, 32, { size: 42, weight: FONT.bold, color: PALETTE.ink });
      drawText(ctx, '点色块 · 猜诗中那抹中国色', VW / 2, 76, {
        size: 28,
        weight: FONT.semibold,
        color: PALETTE.inkSoft,
        maxWidth: VW - 16,
      });

      // 诗句卡片
      fillRoundRect(ctx, CARD.x, CARD.y, CARD.w, CARD.h, 18, PALETTE.card);
      strokeRoundRect(ctx, CARD.x, CARD.y, CARD.w, CARD.h, 18, PALETTE.line, 1.5);
      const lines = wrapPoem(ctx, q.poem, 29, CARD.w - 36, FONT.semibold);
      const lineH = 38;
      const authorY = CARD.y + CARD.h - 22;
      const areaTop = CARD.y + 10;
      const areaBottom = authorY - 18;
      const blockH = lines.length * lineH;
      const firstY = areaTop + (areaBottom - areaTop - blockH) / 2 + lineH / 2 - 2;
      drawPoemLines(ctx, lines, VW / 2, firstY, lineH, { size: 29, weight: FONT.semibold, color: PALETTE.ink });
      drawText(ctx, `—— ${q.author}《${q.poemSource}》`, CARD.x + CARD.w - 16, authorY, {
        size: 26,
        color: PALETTE.inkSoft,
        align: 'right',
        maxWidth: CARD.w - 32,
      });

      // 四个纯色块（揭晓前不显示色名）
      qv.options.forEach((opt, i) => {
        const b = BLOCKS[i];
        const pressed = Boolean(press && !press.moved && press.hit.kind === 'block' && press.hit.index === i && !feed.revealed);
        const s = pressed ? 1.03 : 1;
        const bx = b.x - ((b.w * (s - 1)) / 2);
        const by = b.y - ((b.h * (s - 1)) / 2);
        const bw = b.w * s;
        const bh = b.h * s;
        fillRoundRect(ctx, bx, by, bw, bh, 18, opt.hex);
        strokeRoundRect(ctx, bx, by, bw, bh, 18, 'rgba(43, 33, 24, 0.14)', 1.5);
        if (!feed.revealed) return;
        const isCorrect = i === qv.correctIndex;
        const isChosen = feed.chosen === i;
        if (!isCorrect && !isChosen) {
          fillRoundRect(ctx, bx, by, bw, bh, 18, `rgba(244, 234, 216, ${(0.32 * t).toFixed(3)})`);
        }
        if (isChosen && !isCorrect) {
          fillRoundRect(ctx, bx, by, bw, bh, 18, `rgba(43, 33, 24, ${(0.5 * t).toFixed(3)})`);
          drawCross(ctx, bx + bw / 2, by + bh / 2, 40, `rgba(255, 249, 238, ${(0.95 * t).toFixed(3)})`, 8);
        }
        if (isCorrect) {
          ctx.save();
          ctx.globalAlpha *= t;
          strokeRoundRect(ctx, bx - 3, by - 3, bw + 6, bh + 6, 21, PALETTE.gold, 6);
          ctx.beginPath();
          ctx.arc(bx + bw - 24, by + 24, 16, 0, Math.PI * 2);
          ctx.fillStyle = PALETTE.malachite;
          ctx.fill();
          drawText(ctx, '✓', bx + bw - 24, by + 25, { size: 22, weight: FONT.bold, color: PALETTE.paperText });
          ctx.restore();
        }
      });

      // 下方：未揭晓提示 / 揭晓答案 + 换一题
      if (!feed.revealed) {
        drawText(ctx, '单击色块，揭晓这首诗里的中国色', VW / 2, 618, {
          size: 27,
          weight: FONT.semibold,
          color: PALETTE.inkSoft,
          maxWidth: VW - 48,
        });
        drawText(ctx, '四个色块只显示颜色', VW / 2, 658, { size: 26, color: PALETTE.inkFaint });
        ctx.restore();
        return;
      }

      const correct = feed.chosen === qv.correctIndex;
      ctx.save();
      ctx.globalAlpha *= t;
      drawText(ctx, correct ? '猜对了！' : '没猜中，正确答案是', VW / 2, 566, {
        size: 27,
        weight: FONT.semibold,
        color: correct ? PALETTE.malachite : PALETTE.cinnabar,
      });
      drawText(ctx, q.name, VW / 2, 608, { size: 40, weight: FONT.bold, color: PALETTE.ink, maxWidth: VW - 48 });
      drawText(ctx, `${q.hex} · ${q.节气}`, VW / 2, 646, {
        size: 25,
        weight: FONT.semibold,
        color: PALETTE.inkSoft,
        maxWidth: VW - 64,
      });
      fillRoundRect(ctx, NEXT_BTN.x, NEXT_BTN.y, NEXT_BTN.w, NEXT_BTN.h, NEXT_BTN.h / 2, PALETTE.indigo);
      drawText(ctx, '换一题 →', VW / 2, NEXT_BTN.y + NEXT_BTN.h / 2 + 2, {
        size: 32,
        weight: FONT.bold,
        color: PALETTE.paperText,
      });
      ctx.restore();
      ctx.restore();
    },
  };
}
