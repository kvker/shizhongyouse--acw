/**
 * 详情页场景（抖音小站）：完整一局 5 题 → 结算 → 分享卡。
 * 封面（冷启动/回到首页）→ 读诗 → 四选一纯色块 → 揭晓色名/色值/节气/提示 → 下一题 → 结算 → 分享卡预览。
 * 全部画在画布内（不依赖 DOM 浮层）：按钮、文字、命中区都在安全区 box 里；只用点按。
 */

import { formatDate } from '../../../src/game/logic';
import { drawPoemLines, drawText, fillRoundRect, measureText, strokeRoundRect, wrapPoem, wrapText } from '../../../src/ui/draw';
import { CREDIT_TEXT, FONT, PALETTE } from '../../../src/ui/theme';
import type { Point, Scene, SceneApp } from '../shared/host';
import { applyVirtual, drawCross, fitBox, inRect, paintBackground, toVirtual, type Rect } from '../shared/layout';
import {
  backToCover,
  detailChoose,
  detailNext,
  ensureRound,
  feed,
  getProgress,
  getRound,
  newRound,
  pool,
  roundRank,
  roundScore,
  roundTotal,
  startFromCover,
} from '../shared/session';

const VW = 440;
const VH = 930;
const TAP_SLOP = 22;
const TAP_TIME = 750;
const REVEAL_SECONDS = 0.32;

// ---------------- 布局常量（虚拟画布 440×930；同一次渲染与命中都用它们） ----------------

// 封面
const COVER_START: Rect = { x: 40, y: 528, w: 360, h: 96 };
const DABS = ['#C8161D', '#D08635', '#4C8045', '#12507B', '#A4ABD6'];

// 对局
const PLAY_BLOCKS: Rect[] = [
  { x: 8, y: 308, w: 205, h: 124 },
  { x: 227, y: 308, w: 205, h: 124 },
  { x: 8, y: 446, w: 205, h: 124 },
  { x: 227, y: 446, w: 205, h: 124 },
];
const PLAY_NEXT: Rect = { x: 90, y: 740, w: 260, h: 88 };

// 结算
const RESULT_SHARE: Rect = { x: 8, y: 590, w: 424, h: 88 };
const RESULT_AGAIN: Rect = { x: 8, y: 690, w: 424, h: 88 };
const RESULT_HOME: Rect = { x: 120, y: 794, w: 200, h: 88 };

// 分享卡
const SHARE_BACK: Rect = { x: 8, y: 762, w: 204, h: 88 };
const SHARE_AGAIN: Rect = { x: 228, y: 762, w: 204, h: 88 };

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - (1 - c) ** 3;
}

function hitAt(p: Point): string | null {
  const r = getRound();
  if (!r) return null;
  if (r.screen === 'cover') return inRect(p, COVER_START) ? 'start' : null;
  if (r.screen === 'play') {
    if (!r.revealed) {
      for (let i = 0; i < PLAY_BLOCKS.length; i++) {
        if (inRect(p, PLAY_BLOCKS[i])) return `block-${i}`;
      }
      return null;
    }
    return inRect(p, PLAY_NEXT) ? 'next' : null;
  }
  if (r.screen === 'result') {
    if (inRect(p, RESULT_SHARE)) return 'share';
    if (inRect(p, RESULT_AGAIN)) return 'again';
    if (inRect(p, RESULT_HOME)) return 'home';
    return null;
  }
  if (inRect(p, SHARE_BACK)) return 'back';
  if (inRect(p, SHARE_AGAIN)) return 'share-again';
  return null;
}

// ---------------- 各屏幕绘制 ----------------

function drawCreditLines(ctx: CanvasRenderingContext2D, cx: number, top: number, maxWidth: number, size: number, color: string): void {
  const lines = wrapText(ctx, CREDIT_TEXT, size, maxWidth, FONT.regular);
  const lineH = Math.round(size * 1.36);
  lines.forEach((line, i) => {
    drawText(ctx, line, cx, top + i * lineH, { size, color });
  });
}


/** 评语折行：优先在标点（，。）后断行，避免把「绝色」这类词拆开；单句过宽时退回逐字折行 */
function wrapClauses(ctx: CanvasRenderingContext2D, text: string, size: number, maxWidth: number): string[] {
  const clauses = text.match(/[^，。；！？]+[，。；！？]?/g) ?? [text];
  const lines: string[] = [];
  let line = '';
  for (const clause of clauses) {
    const next = line + clause;
    if (line && measureText(ctx, next, size, FONT.regular) > maxWidth) {
      lines.push(line);
      line = clause;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  const out: string[] = [];
  for (const l of lines) {
    if (measureText(ctx, l, size, FONT.regular) <= maxWidth) out.push(l);
    else out.push(...wrapText(ctx, l, size, maxWidth, FONT.regular));
  }
  return out;
}

function drawCover(ctx: CanvasRenderingContext2D): void {
  const cx = VW / 2;
  const progress = getProgress();

  drawText(ctx, '诗中有色', cx, 118, { size: 64, weight: FONT.bold, color: PALETTE.ink });
  fillRoundRect(ctx, 358, 96, 40, 40, 6, PALETTE.cinnabar);
  drawText(ctx, '色', 378, 117, { size: 26, weight: FONT.bold, color: PALETTE.paperText });

  drawText(ctx, '读一句古诗', cx, 198, { size: 36, weight: FONT.semibold, color: PALETTE.ink });
  drawText(ctx, '选一抹中国色', cx, 242, { size: 36, weight: FONT.semibold, color: PALETTE.ink });
  fillRoundRect(ctx, cx - 22, 276, 44, 5, 2.5, PALETTE.cinnabar);

  DABS.forEach((hex, i) => {
    const dx = 84 + 20 + i * 58;
    ctx.beginPath();
    ctx.arc(dx, 324, 20, 0, Math.PI * 2);
    ctx.fillStyle = hex;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(43, 33, 24, 0.12)';
    ctx.stroke();
  });

  const steps = ['① 读诗', '② 从四个色块里点选答案', '③ 揭晓色名与色值'];
  steps.forEach((s, i) => {
    drawText(ctx, s, 64, 394 + i * 38, { size: 28, weight: FONT.semibold, color: PALETTE.indigo, align: 'left' });
  });

  fillRoundRect(ctx, COVER_START.x, COVER_START.y, COVER_START.w, COVER_START.h, 48, PALETTE.cinnabar);
  drawText(ctx, '开始猜色', cx, COVER_START.y + COVER_START.h / 2 + 2, {
    size: 38,
    weight: FONT.bold,
    color: PALETTE.paperText,
  });

  drawText(ctx, '一局 5 题 · 约 1 分钟', cx, 664, { size: 28, color: PALETTE.inkSoft });
  const best = progress.bestTotal > 0 ? `${progress.bestScore}/${progress.bestTotal}` : '—';
  drawText(ctx, `最高分 ${best} · 已见色卡 ${progress.seen.length}/${pool.length}`, cx, 712, {
    size: 28,
    weight: FONT.semibold,
    color: PALETTE.inkSoft,
    maxWidth: VW - 24,
  });
  drawCreditLines(ctx, cx, 788, VW - 44, 28, PALETTE.inkFaint);
}

function drawPlay(ctx: CanvasRenderingContext2D): void {
  const r = getRound();
  if (!r) return;
  const qv = r.questions[r.index];
  const q = qv.question;
  const t = easeOutCubic(r.reveal);

  // 题号与难度
  drawText(ctx, `第 ${r.index + 1} / ${r.questions.length} 题`, 10, 40, {
    size: 28,
    weight: FONT.semibold,
    color: PALETTE.ink,
    align: 'left',
  });
  strokeRoundRect(ctx, 356, 18, 76, 44, 22, PALETTE.inkFaint, 2);
  drawText(ctx, q.difficulty, 394, 41, { size: 28, weight: FONT.semibold, color: PALETTE.inkSoft });

  // 进度点
  const gap = 30;
  const startX = VW / 2 - ((r.questions.length - 1) * gap) / 2;
  r.questions.forEach((_, i) => {
    const x = startX + i * gap;
    const y = 84;
    const a = r.answers[i];
    if (a) {
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fillStyle = a.correct ? PALETTE.malachite : PALETTE.cinnabar;
      ctx.fill();
    } else if (i === r.index) {
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.ink;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, 6.5, 0, Math.PI * 2);
      ctx.strokeStyle = '#c7b79f';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  });

  // 诗句卡片
  const card = { x: 8, y: 104, w: 424, h: 160 };
  fillRoundRect(ctx, card.x, card.y, card.w, card.h, 18, PALETTE.card);
  strokeRoundRect(ctx, card.x, card.y, card.w, card.h, 18, PALETTE.line, 1.5);
  const lines = wrapPoem(ctx, q.poem, 30, card.w - 36, FONT.semibold);
  const lineH = 42;
  const authorY = card.y + card.h - 22;
  const areaTop = card.y + 12;
  const areaBottom = authorY - 18;
  const blockH = lines.length * lineH;
  const firstY = areaTop + (areaBottom - areaTop - blockH) / 2 + lineH / 2 - 2;
  drawPoemLines(ctx, lines, VW / 2, firstY, lineH, { size: 30, weight: FONT.semibold, color: PALETTE.ink });
  drawText(ctx, `—— ${q.author}《${q.poemSource}》`, card.x + card.w - 16, authorY, {
    size: 28,
    color: PALETTE.inkSoft,
    align: 'right',
    maxWidth: card.w - 32,
  });

  // 状态行
  if (!r.revealed) {
    drawText(ctx, '点选诗中对应的那抹颜色', VW / 2, 288, { size: 28, weight: FONT.semibold, color: PALETTE.inkSoft });
  } else {
    const correct = r.answers[r.index]?.correct ?? false;
    drawText(ctx, correct ? '猜对了！' : '没猜中，正确答案是', VW / 2, 288, {
      size: 28,
      weight: FONT.semibold,
      color: correct ? PALETTE.malachite : PALETTE.cinnabar,
    });
  }

  // 四个纯色块
  qv.options.forEach((opt, i) => {
    const b = PLAY_BLOCKS[i];
    fillRoundRect(ctx, b.x, b.y, b.w, b.h, 18, opt.hex);
    strokeRoundRect(ctx, b.x, b.y, b.w, b.h, 18, 'rgba(43, 33, 24, 0.14)', 1.5);
    if (!r.revealed) return;
    const isCorrect = i === qv.correctIndex;
    const isChosen = r.chosen === i;
    if (!isCorrect && !isChosen) {
      fillRoundRect(ctx, b.x, b.y, b.w, b.h, 18, `rgba(244, 234, 216, ${(0.32 * t).toFixed(3)})`);
    }
    if (isChosen && !isCorrect) {
      fillRoundRect(ctx, b.x, b.y, b.w, b.h, 18, `rgba(43, 33, 24, ${(0.5 * t).toFixed(3)})`);
      drawCross(ctx, b.x + b.w / 2, b.y + b.h / 2, 40, `rgba(255, 249, 238, ${(0.95 * t).toFixed(3)})`, 8);
    }
    if (isCorrect) {
      ctx.save();
      ctx.globalAlpha *= t;
      strokeRoundRect(ctx, b.x - 3, b.y - 3, b.w + 6, b.h + 6, 21, PALETTE.gold, 6);
      ctx.beginPath();
      ctx.arc(b.x + b.w - 24, b.y + 24, 16, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.malachite;
      ctx.fill();
      drawText(ctx, '✓', b.x + b.w - 24, b.y + 25, { size: 22, weight: FONT.bold, color: PALETTE.paperText });
      ctx.restore();
    }
  });

  if (!r.revealed) {
    drawText(ctx, '四个色块只显示颜色', VW / 2, 632, { size: 28, color: PALETTE.inkFaint });
    drawText(ctx, '选中后揭晓色名与色值', VW / 2, 670, { size: 28, color: PALETTE.inkFaint });
    return;
  }

  // 揭晓面板
  ctx.save();
  ctx.globalAlpha *= t;
  drawText(ctx, q.name, VW / 2, 606, { size: 38, weight: FONT.bold, color: PALETTE.ink, maxWidth: VW - 56 });
  // 色值行收窄字号与最大宽度：左右至少留 ~28 虚拟单位（真机 ≥16 CSS px），不再贴边
  drawText(ctx, `${q.hex} · RGB ${q.rgb.join(', ')} · ${q.节气}`, VW / 2, 644, {
    size: 24,
    weight: FONT.semibold,
    color: PALETTE.inkSoft,
    maxWidth: VW - 56,
  });
  const clueLines = wrapText(ctx, `提示：${q.clue}`, 26, VW - 56, FONT.regular).slice(0, 2);
  clueLines.forEach((line, i) => {
    drawText(ctx, line, VW / 2, 676 + i * 32, { size: 26, color: PALETTE.inkSoft });
  });
  fillRoundRect(ctx, PLAY_NEXT.x, PLAY_NEXT.y, PLAY_NEXT.w, PLAY_NEXT.h, 44, PALETTE.indigo);
  const label = r.index < r.questions.length - 1 ? '下一题 →' : '查看结算 →';
  drawText(ctx, label, VW / 2, PLAY_NEXT.y + PLAY_NEXT.h / 2 + 2, {
    size: 32,
    weight: FONT.bold,
    color: PALETTE.paperText,
  });
  ctx.restore();
}

function drawResult(ctx: CanvasRenderingContext2D): void {
  const r = getRound();
  if (!r) return;
  const cx = VW / 2;
  const total = roundTotal();
  const score = roundScore();
  const rank = roundRank();
  const progress = getProgress();

  // 字号整体收一档（原 56/40/36 → 42/32/30），给 5 行色卡与底部按钮留出空间
  drawText(ctx, '本局结果', cx, 24, { size: 24, weight: FONT.semibold, color: PALETTE.inkSoft });
  drawText(ctx, `猜中 ${score} / ${total}`, cx, 70, { size: 42, weight: FONT.bold, color: PALETTE.ink });
  if (r.newBest) {
    fillRoundRect(ctx, cx - 50, 100, 100, 32, 16, PALETTE.cinnabar);
    drawText(ctx, '新纪录！', cx, 117, { size: 22, weight: FONT.bold, color: PALETTE.paperText });
  }
  drawText(ctx, rank.title, cx, 170, { size: 32, weight: FONT.bold, color: PALETTE.cinnabar });
  const commentLines = wrapClauses(ctx, rank.comment, 24, VW - 48).slice(0, 2);
  commentLines.forEach((line, i) => {
    drawText(ctx, line, cx, 204 + i * 28, { size: 24, color: PALETTE.inkSoft });
  });

  const rowX = 24;
  const rowW = VW - rowX * 2;
  drawText(ctx, '本局色卡', rowX, 264, { size: 24, weight: FONT.semibold, color: PALETTE.inkSoft, align: 'left' });
  r.questions.forEach((qv, i) => {
    const y = 280 + i * 46;
    const correct = r.answers[i]?.correct ?? false;
    fillRoundRect(ctx, rowX, y, rowW, 42, 12, 'rgba(252, 247, 236, 0.86)');
    strokeRoundRect(ctx, rowX, y, rowW, 42, 12, PALETTE.line, 1);
    fillRoundRect(ctx, rowX + 6, y + 6, 30, 30, 8, qv.question.hex);
    strokeRoundRect(ctx, rowX + 6, y + 6, 30, 30, 8, 'rgba(43, 33, 24, 0.16)', 1);
    drawText(ctx, qv.question.name, rowX + 46, y + 22, { size: 24, weight: FONT.semibold, color: PALETTE.ink, align: 'left', maxWidth: rowW - 90 });
    ctx.beginPath();
    ctx.arc(rowX + rowW - 24, y + 21, 11, 0, Math.PI * 2);
    ctx.fillStyle = correct ? PALETTE.malachite : PALETTE.cinnabar;
    ctx.fill();
    if (correct) drawText(ctx, '✓', rowX + rowW - 24, y + 22, { size: 16, weight: FONT.bold, color: PALETTE.paperText });
    else drawCross(ctx, rowX + rowW - 24, y + 21.5, 11, PALETTE.paperText, 3);
  });

  drawText(ctx, `已见色卡 ${progress.seen.length}/${pool.length} · 最高分 ${progress.bestScore}/${progress.bestTotal || total}`, cx, 534, {
    size: 22,
    weight: FONT.semibold,
    color: PALETTE.inkSoft,
    maxWidth: VW - 56,
  });

  fillRoundRect(ctx, RESULT_SHARE.x, RESULT_SHARE.y, RESULT_SHARE.w, RESULT_SHARE.h, 44, PALETTE.cinnabar);
  drawText(ctx, '生成分享卡', cx, RESULT_SHARE.y + 46, { size: 30, weight: FONT.bold, color: PALETTE.paperText });

  strokeRoundRect(ctx, RESULT_AGAIN.x, RESULT_AGAIN.y, RESULT_AGAIN.w, RESULT_AGAIN.h, 44, PALETTE.indigo, 3);
  drawText(ctx, '再来一局', cx, RESULT_AGAIN.y + 46, { size: 30, weight: FONT.bold, color: PALETTE.indigo });

  drawText(ctx, '回到首页', cx, RESULT_HOME.y + 44, { size: 26, weight: FONT.semibold, color: PALETTE.inkSoft });
}

function drawShare(ctx: CanvasRenderingContext2D): void {
  const r = getRound();
  if (!r) return;
  const cx = VW / 2;
  const total = roundTotal();
  const score = roundScore();
  const rank = roundRank();

  // 分享卡本体
  fillRoundRect(ctx, 8, 8, 424, 738, 18, PALETTE.card);
  strokeRoundRect(ctx, 8, 8, 424, 738, 18, PALETTE.gold, 2);
  strokeRoundRect(ctx, 16, 16, 408, 722, 12, 'rgba(185, 139, 60, 0.42)', 1.2);

  drawText(ctx, '诗中有色', cx, 48, { size: 34, weight: FONT.bold, color: PALETTE.ink });
  drawText(ctx, '看古诗 · 猜中国传统色', cx, 86, { size: 28, weight: FONT.semibold, color: PALETTE.inkSoft });
  drawText(ctx, `猜中 ${score} / ${total}`, cx, 146, { size: 56, weight: FONT.bold, color: PALETTE.ink });
  drawText(ctx, rank.title, cx, 200, { size: 40, weight: FONT.bold, color: PALETTE.cinnabar });
  const commentLines = wrapClauses(ctx, rank.comment, 28, 376).slice(0, 2);
  commentLines.forEach((line, i) => {
    drawText(ctx, line, cx, 234 + i * 32, { size: 28, color: PALETTE.inkSoft });
  });

  r.questions.forEach((qv, i) => {
    const y = 282 + i * 62;
    const correct = r.answers[i]?.correct ?? false;
    fillRoundRect(ctx, 24, y, 392, 56, 12, 'rgba(255, 252, 244, 0.78)');
    strokeRoundRect(ctx, 24, y, 392, 56, 12, 'rgba(43, 33, 24, 0.10)', 1.2);
    fillRoundRect(ctx, 34, y + 10, 36, 36, 9, qv.question.hex);
    strokeRoundRect(ctx, 34, y + 10, 36, 36, 9, 'rgba(43, 33, 24, 0.16)', 1);
    drawText(ctx, qv.question.name, 86, y + 29, { size: 30, weight: FONT.semibold, color: PALETTE.ink, align: 'left', maxWidth: 180 });
    drawText(ctx, qv.question.hex, 376, y + 29, { size: 28, color: PALETTE.inkFaint, align: 'right' });
    ctx.beginPath();
    ctx.arc(398, y + 28, 13, 0, Math.PI * 2);
    ctx.fillStyle = correct ? PALETTE.malachite : PALETTE.cinnabar;
    ctx.fill();
    if (correct) drawText(ctx, '✓', 398, y + 29, { size: 19, weight: FONT.bold, color: PALETTE.paperText });
    else drawCross(ctx, 398, y + 28.5, 12, PALETTE.paperText, 3);
  });

  drawText(ctx, formatDate(), cx, 616, { size: 28, color: PALETTE.inkSoft });
  const creditLines = wrapText(ctx, CREDIT_TEXT, 26, 372, FONT.regular);
  creditLines.forEach((line, i) => {
    drawText(ctx, line, cx, 652 + i * 32, { size: 26, color: PALETTE.inkFaint });
  });

  // 操作按钮
  strokeRoundRect(ctx, SHARE_BACK.x, SHARE_BACK.y, SHARE_BACK.w, SHARE_BACK.h, 44, PALETTE.indigo, 3);
  drawText(ctx, '返回结算', SHARE_BACK.x + SHARE_BACK.w / 2, SHARE_BACK.y + 46, {
    size: 30,
    weight: FONT.bold,
    color: PALETTE.indigo,
  });
  fillRoundRect(ctx, SHARE_AGAIN.x, SHARE_AGAIN.y, SHARE_AGAIN.w, SHARE_AGAIN.h, 44, PALETTE.cinnabar);
  drawText(ctx, '再来一局', SHARE_AGAIN.x + SHARE_AGAIN.w / 2, SHARE_AGAIN.y + 46, {
    size: 30,
    weight: FONT.bold,
    color: PALETTE.paperText,
  });
}

// ---------------- 场景导出 ----------------

export function createScene(): Scene {
  let app: SceneApp | null = null;
  let press: { id: number; cx: number; cy: number; time: number; moved: boolean; action: string } | null = null;

  function activate(action: string): void {
    if (!app) return;
    if (action === 'start') {
      startFromCover();
      app.vibrate();
    } else if (action === 'again' || action === 'share-again') {
      newRound();
      app.vibrate();
    } else if (action.startsWith('block-')) {
      if (detailChoose(Number(action.slice('block-'.length)))) app.vibrate();
    } else if (action === 'next') {
      detailNext();
    } else if (action === 'share') {
      const r = getRound();
      if (r) r.screen = 'share';
    } else if (action === 'back') {
      const r = getRound();
      if (r) r.screen = 'result';
    } else if (action === 'home') {
      backToCover();
    }
    press = null;
    app.invalidate();
  }

  return {
    mount(hostApp) {
      app = hostApp;
      press = null;
      ensureRound(app.startedInDetail);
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
      const r = getRound();
      if (r && r.screen === 'play' && r.revealed && r.reveal < 1) {
        r.reveal = Math.min(1, r.reveal + dt / REVEAL_SECONDS);
        return r.reveal < 1;
      }
      return false;
    },

    onPointer(type, p, e) {
      if (!app || !app.box) return;
      const fit = fitBox(app.box, VW, VH);
      if (type === 'pointerdown') {
        if (press) return;
        const action = hitAt(toVirtual(p, fit));
        if (!action) return;
        press = { id: e.pointerId, cx: e.clientX, cy: e.clientY, time: e.timeStamp, moved: false, action };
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
          // 安全区可能变化：按当前 box 重新确认命中同一控件
          if (hitAt(toVirtual(p, fit)) === press.action) activate(press.action);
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
      const r = getRound();
      if (!r) return;
      const fit = fitBox(app.box, VW, VH);
      applyVirtual(ctx, fit);
      if (r.screen === 'cover') drawCover(ctx);
      else if (r.screen === 'play') drawPlay(ctx);
      else if (r.screen === 'result') drawResult(ctx);
      else drawShare(ctx);
      ctx.restore();
    },
  };
}
