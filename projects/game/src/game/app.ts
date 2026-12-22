/** 诗中有色 · Canvas 2D 游戏本体（竖屏，720×1560 设计坐标，宽度随屏幕比例浮动）。 */

import type { ColorLite, Question, QuestionView } from './logic';
import {
  ROUND_SIZE,
  buildQuestionView,
  formatDate,
  hashSeed,
  mulberry32,
  parseSeed,
  pickRoundQuestions,
  scoreRank,
  type Rng,
} from './logic';
import { renderShareCard } from './share-card';
import { createBrowserStore, loadProgress, recordRound, saveProgress, type Progress, type SafeStore } from '../lib/storage';
import { drawCredit, drawPoemLines, drawText, drawVerticalText, fillRoundRect, paperTexture, strokeRoundRect, wrapPoem, wrapText } from '../ui/draw';
import type { Ctx } from '../ui/draw';
import { DESIGN, FONT, PALETTE } from '../ui/theme';

type Scene = 'home' | 'question' | 'result';

interface Hit {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Answer {
  chosen: number;
  correct: boolean;
}

interface RoundState {
  questions: QuestionView[];
  index: number;
  answers: Answer[];
  revealed: boolean;
  revealedAt: number;
  chosen: number | null;
}

export interface View {
  cssW: number;
  cssH: number;
  dpr: number;
  W: number;
  H: number;
  scale: number;
  offX: number;
  offY: number;
}

/** 「下一题 →」按钮底边距画布底部至少留这么多 CSS 像素（真机上恒 ≥16px）。 */
export const NEXT_BTN_BOTTOM_CSS = 16;
/** 设计坐标下的最小底部留白：不压住底部四角饰线（距底 26）并再多留一点。 */
export const NEXT_BTN_BOTTOM_MIN = 40;

export function computeView(cssW: number, cssH: number, dpr = 1): View {
  const w = Math.max(1, cssW);
  const h = Math.max(1, cssH);
  const desiredW = (DESIGN.height * w) / h;
  const W = clamp(desiredW, DESIGN.minWidth, DESIGN.maxWidth);
  const scale = Math.min(w / W, h / DESIGN.height);
  const offX = (w - W * scale) / 2;
  const offY = (h - DESIGN.height * scale) / 2;
  return { cssW: w, cssH: h, dpr, W, H: DESIGN.height, scale, offX, offY };
}

/** 「下一题 →」按钮矩形：底边到画布底部至少 16 CSS px（按当前缩放换算成设计坐标）。 */
export function nextButtonRect(view: Pick<View, 'W' | 'H' | 'scale'>): { x: number; y: number; w: number; h: number } {
  const w = 340;
  const h = 86;
  const gap = Math.max(NEXT_BTN_BOTTOM_CSS / view.scale, NEXT_BTN_BOTTOM_MIN);
  return { x: view.W / 2 - w / 2, y: view.H - gap - h, w, h };
}

export interface GameAppOptions {
  canvas: HTMLCanvasElement;
  pool: Question[];
  bank: ColorLite[];
  store?: SafeStore;
  seed?: string | null;
  onShare?: (dataUrl: string, filename: string) => void;
}

const SWATCHES = ['#C8161D', '#D08635', '#4C8045', '#12507B', '#A4ABD6'];
const TAP_GUARD_MS = 180;
const REVEAL_ANIM_MS = 320;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

export class GameApp {
  private canvas: HTMLCanvasElement;
  private ctx: Ctx;
  private pool: Question[];
  private byName: Map<string, ColorLite>;
  private store: SafeStore;
  private seed: string | null;
  private rng: Rng = Math.random;
  private progress: Progress;
  onShare?: (dataUrl: string, filename: string) => void;

  private view: View = { cssW: 720, cssH: 1560, dpr: 1, W: 720, H: 1560, scale: 1, offX: 0, offY: 0 };
  private hits: Hit[] = [];
  private scene: Scene = 'home';
  private sceneAt = 0;
  private round: RoundState | null = null;
  private roundSeq = 0;
  private isNewBest = false;
  private shareDataUrl: string | null = null;
  private raf = 0;
  private teardown: Array<() => void> = [];

  constructor(opts: GameAppOptions) {
    this.canvas = opts.canvas;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('当前环境不支持 Canvas 2D');
    this.ctx = ctx;
    this.pool = opts.pool;
    this.byName = new Map(opts.bank.map((c) => [c.name, c]));
    this.store = opts.store ?? createBrowserStore();
    this.seed = opts.seed !== undefined ? opts.seed : parseSeed(typeof location !== 'undefined' ? location.search : '');
    this.onShare = opts.onShare;
    this.progress = loadProgress(this.store);
    this.sceneAt = performance.now();
    this.bindEvents();
    this.resize();
    this.loop();
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    for (const off of this.teardown) off();
    this.teardown = [];
  }

  // ── 事件与尺寸 ──

  private bindEvents(): void {
    const onResize = () => this.resize();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    this.teardown.push(() => window.removeEventListener('resize', onResize));
    this.teardown.push(() => window.removeEventListener('orientationchange', onResize));

    const onPointer = (e: PointerEvent) => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const cssX = e.clientX - rect.left;
      const cssY = e.clientY - rect.top;
      this.tapAt({ x: (cssX - this.view.offX) / this.view.scale, y: (cssY - this.view.offY) / this.view.scale });
    };
    this.canvas.addEventListener('pointerdown', onPointer);
    this.teardown.push(() => this.canvas.removeEventListener('pointerdown', onPointer));

    const onKey = (e: KeyboardEvent) => {
      if (this.shareDataUrl) {
        if (e.key === 'Escape') this.closeShare();
        return;
      }
      const now = performance.now();
      if (this.scene === 'home' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.safeTap('start', now);
      } else if (this.scene === 'question' && this.round) {
        if (!this.round.revealed && ['1', '2', '3', '4'].includes(e.key)) {
          this.safeTap(`option-${Number(e.key) - 1}`, now);
        } else if (this.round.revealed && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          this.safeTap('next', now);
        }
      } else if (this.scene === 'result' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.safeTap('share', now);
      }
    };
    window.addEventListener('keydown', onKey);
    this.teardown.push(() => window.removeEventListener('keydown', onKey));
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(1, rect.width || window.innerWidth);
    const cssH = Math.max(1, rect.height || window.innerHeight);
    const dpr = clamp(window.devicePixelRatio || 1, 1, 2.5);
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.view = computeView(cssW, cssH, dpr);
  }

  private tapAt(p: { x: number; y: number } | null): void {
    if (!p) return;
    const now = performance.now();
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i];
      if (p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h) {
        this.safeTap(h.id, now);
        return;
      }
    }
  }

  private safeTap(id: string, now: number): void {
    if (now - this.sceneAt < TAP_GUARD_MS) return;
    this.handleTap(id);
  }

  private handleTap(id: string): void {
    if (id === 'start') {
      this.startRound();
      return;
    }
    if (this.scene === 'question' && this.round) {
      if (id.startsWith('option-') && !this.round.revealed) {
        this.chooseOption(Number(id.slice('option-'.length)));
      } else if (id === 'next' && this.round.revealed) {
        this.next();
      }
      return;
    }
    if (this.scene === 'result') {
      if (id === 'share') this.openShare();
      else if (id === 'again') this.startRound();
      else if (id === 'home') this.goHome();
    }
  }

  // ── 流程 ──

  private startRound(): void {
    const seq = this.roundSeq++;
    const rng: Rng =
      this.seed !== null && this.seed !== '' ? mulberry32(hashSeed(`${this.seed}:${seq}`)) : Math.random;
    const qs = pickRoundQuestions(this.pool, ROUND_SIZE, rng).map((q) => buildQuestionView(q, this.byName, rng));
    this.round = { questions: qs, index: 0, answers: [], revealed: false, revealedAt: 0, chosen: null };
    this.scene = 'question';
    this.sceneAt = performance.now();
    this.shareDataUrl = null;
  }

  private chooseOption(i: number): void {
    const r = this.round;
    if (!r || r.revealed) return;
    const q = r.questions[r.index];
    if (i < 0 || i >= q.options.length) return;
    const correct = i === q.correctIndex;
    r.chosen = i;
    r.answers.push({ chosen: i, correct });
    r.revealed = true;
    r.revealedAt = performance.now();
  }

  private next(): void {
    const r = this.round;
    if (!r || !r.revealed) return;
    if (r.index < r.questions.length - 1) {
      r.index += 1;
      r.revealed = false;
      r.revealedAt = 0;
      r.chosen = null;
      this.sceneAt = performance.now();
      return;
    }
    this.finishRound();
  }

  private finishRound(): void {
    const r = this.round;
    if (!r) return;
    const score = r.answers.filter((a) => a.correct).length;
    const total = r.questions.length;
    const seenIds = r.questions.map((q) => q.question.id);
    const prevBest = this.progress.bestScore;
    const nextProgress = recordRound(this.progress, score, total, seenIds);
    this.isNewBest = total > 0 && score > prevBest && score > 0;
    this.progress = nextProgress;
    saveProgress(this.store, nextProgress);
    this.scene = 'result';
    this.sceneAt = performance.now();
    this.shareDataUrl = null;
  }

  private goHome(): void {
    this.scene = 'home';
    this.sceneAt = performance.now();
    this.shareDataUrl = null;
  }

  private openShare(): void {
    const r = this.round;
    if (!r) return;
    const score = r.answers.filter((a) => a.correct).length;
    const total = r.questions.length;
    const rank = scoreRank(score, total);
    const canvas = renderShareCard({
      score,
      total,
      rankTitle: rank.title,
      rankComment: rank.comment,
      rows: r.questions.map((q, i) => ({
        name: q.question.name,
        hex: q.question.hex,
        correct: r.answers[i]?.correct ?? false,
      })),
      date: formatDate(),
    });
    this.shareDataUrl = canvas.toDataURL('image/png');
    const filename = `诗中有色-${formatDate().replace(/\./g, '')}-${score}of${total}.png`;
    if (this.onShare) this.onShare(this.shareDataUrl, filename);
  }

  closeShare(): void {
    this.shareDataUrl = null;
  }

  // ── 渲染 ──

  private loop = (): void => {
    const now = performance.now();
    this.render(now);
    this.raf = requestAnimationFrame(this.loop);
  };

  private render(now: number): void {
    const { ctx, view } = this;
    const { dpr, scale, offX, offY, W, H } = view;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.paperDeep;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX, dpr * offY);
    ctx.save();
    ctx.drawImage(paperTexture(W, H), 0, 0, W, H);
    this.hits = [];
    if (this.scene === 'home') this.drawHome(now);
    else if (this.scene === 'question') this.drawQuestion(now);
    else this.drawResult(now);
    ctx.restore();
  }

  private sceneFade(now: number): number {
    return easeOutCubic(clamp((now - this.sceneAt) / 260, 0, 1));
  }

  private drawHome(now: number): void {
    const { ctx } = this;
    const W = this.view.W;
    const cx = W / 2;
    ctx.save();
    ctx.globalAlpha = this.sceneFade(now);

    // 右侧竖排标题
    const titleX = W - 130;
    drawVerticalText(ctx, '诗中有色', titleX, 268, 132, { size: 108, weight: 700, color: PALETTE.ink });
    // 朱砂小印
    const sealSize = 64;
    fillRoundRect(ctx, titleX - sealSize / 2, 812, sealSize, sealSize, 8, PALETTE.cinnabar);
    drawText(ctx, '色', titleX, 846, { size: 40, weight: 700, color: PALETTE.paperText });

    // 左侧副标题与说明
    const left = 60;
    const leftW = Math.max(280, titleX - 130 - left);
    drawText(ctx, '读一句古诗', left, 320, { size: 46, weight: 600, color: PALETTE.ink, align: 'left' });
    drawText(ctx, '选一抹中国色', left, 392, { size: 46, weight: 600, color: PALETTE.ink, align: 'left' });

    // 朱砂色短横线
    fillRoundRect(ctx, left, 448, 76, 6, 3, PALETTE.cinnabar);

    const intro = wrapText(ctx, '从四个色块里，猜出诗中写的中国传统色。', 28, leftW, FONT.regular);
    intro.forEach((line, i) => {
      drawText(ctx, line, left, 506 + i * 42, { size: 28, color: PALETTE.inkSoft, align: 'left' });
    });

    // 装饰：五枚色点（取自首版题库里的真实传统色）
    const dabY = 706;
    const dabR = Math.min(42, (leftW - 4 * 22) / 10);
    SWATCHES.forEach((hex, i) => {
      const dx = left + dabR + i * (dabR * 2 + 22);
      ctx.beginPath();
      ctx.arc(dx, dabY, dabR, 0, Math.PI * 2);
      ctx.fillStyle = hex;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(43, 33, 24, 0.12)';
      ctx.stroke();
    });

    // 玩法三步（左对齐，落在左栏）
    const steps = ['① 读诗', '② 从四个色块里点选答案', '③ 揭晓色名与色值'];
    const stepY = 800;
    steps.forEach((s, i) => {
      drawText(ctx, s, left, stepY + i * 48, { size: 27, weight: FONT.semibold, color: PALETTE.indigo, align: 'left' });
    });

    // 开始按钮
    const btn = { x: 60, y: 1010, w: W - 120, h: 118 };
    ctx.save();
    ctx.shadowColor = 'rgba(110, 40, 24, 0.28)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 10;
    fillRoundRect(ctx, btn.x, btn.y, btn.w, btn.h, 59, PALETTE.cinnabar);
    ctx.restore();
    fillRoundRect(ctx, btn.x + 8, btn.y + 8, btn.w - 16, btn.h - 16, 51, 'rgba(255, 240, 220, 0.08)');
    drawText(ctx, '开始猜色', cx, btn.y + btn.h / 2 + 2, { size: 46, weight: 700, color: PALETTE.paperText });
    this.hits.push({ id: 'start', ...btn });

    drawText(ctx, '一局 5 题 · 约 1 分钟', cx, 1172, { size: 26, color: PALETTE.inkSoft });

    // 本地成绩
    const best = this.progress.bestTotal > 0 ? `${this.progress.bestScore}/${this.progress.bestTotal}` : '—';
    const stats = `最高分 ${best} · 已见色卡 ${this.progress.seen.length}/${this.pool.length}`;
    drawText(ctx, stats, cx, 1296, { size: 29, weight: FONT.semibold, color: PALETTE.inkSoft });

    // 来源
    drawCredit(ctx, cx, 1466, W - 80, 21);

    // 四角小饰线
    this.drawCornerMarks();
    ctx.restore();
  }

  private drawCornerMarks(): void {
    const { ctx } = this;
    const W = this.view.W;
    const H = this.view.H;
    const m = 26;
    const len = 34;
    ctx.save();
    ctx.strokeStyle = 'rgba(185, 139, 60, 0.55)';
    ctx.lineWidth = 2;
    const corners: Array<[number, number, number, number]> = [
      [m, m, 1, 1],
      [W - m, m, -1, 1],
      [m, H - m, 1, -1],
      [W - m, H - m, -1, -1],
    ];
    for (const [x, y, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x + dx * len, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + dy * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawProgress(now: number): void {
    const { ctx } = this;
    const W = this.view.W;
    const r = this.round!;
    const cx = W / 2;
    // 题号
    drawText(ctx, `第 ${r.index + 1} / ${r.questions.length} 题`, 58, 84, {
      size: 31,
      weight: FONT.semibold,
      color: PALETTE.ink,
      align: 'left',
    });
    // 难度标签
    const diff = r.questions[r.index].question.difficulty;
    const tagW = 96;
    const tagH = 42;
    strokeRoundRect(ctx, W - 58 - tagW, 84 - tagH / 2, tagW, tagH, 21, PALETTE.inkFaint, 2);
    drawText(ctx, diff, W - 58 - tagW / 2, 85, { size: 24, weight: FONT.semibold, color: PALETTE.inkSoft });

    // 进度点
    const gap = 34;
    const startX = cx - ((r.questions.length - 1) * gap) / 2;
    r.questions.forEach((_, i) => {
      const x = startX + i * gap;
      const y = 146;
      const a = r.answers[i];
      if (a) {
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, Math.PI * 2);
        ctx.fillStyle = a.correct ? PALETTE.malachite : PALETTE.cinnabar;
        ctx.fill();
      } else if (i === r.index) {
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.ink;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y, 17, 0, Math.PI * 2);
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.strokeStyle = '#c7b79f';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    });
    void now;
  }

  private blockRects(): Array<{ x: number; y: number; w: number; h: number }> {
    const W = this.view.W;
    const gap = 22;
    const margin = 48;
    const bw = (W - margin * 2 - gap) / 2;
    const bh = 286;
    const top = 566;
    return [
      { x: margin, y: top, w: bw, h: bh },
      { x: margin + bw + gap, y: top, w: bw, h: bh },
      { x: margin, y: top + bh + gap, w: bw, h: bh },
      { x: margin + bw + gap, y: top + bh + gap, w: bw, h: bh },
    ];
  }

  private drawQuestion(now: number): void {
    const { ctx } = this;
    const W = this.view.W;
    const cx = W / 2;
    const r = this.round!;
    const q = r.questions[r.index];
    const fade = this.sceneFade(now);

    ctx.save();
    ctx.globalAlpha = fade;

    this.drawProgress(now);
    this.drawCornerMarks();

    // 诗句卡片
    const cardX = 48;
    const cardY = 182;
    const cardW = W - 96;
    const cardH = 304;
    ctx.save();
    ctx.shadowColor = 'rgba(90, 64, 32, 0.12)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    fillRoundRect(ctx, cardX, cardY, cardW, cardH, 22, PALETTE.card);
    ctx.restore();
    strokeRoundRect(ctx, cardX, cardY, cardW, cardH, 22, PALETTE.line, 1.5);

    const poemSize = 46;
    const lines = wrapPoem(ctx, q.question.poem, poemSize, cardW - 92, FONT.semibold);
    const lineH = 68;
    const totalH = lines.length * lineH;
    const authorH = 52;
    const blockTop = cardY + (cardH - authorH - totalH) / 2 + lineH / 2 - 4;
    drawPoemLines(ctx, lines, cx, blockTop, lineH, { size: poemSize, weight: FONT.semibold, color: PALETTE.ink });
    drawText(ctx, `—— ${q.question.author}《${q.question.poemSource}》`, cardX + cardW - 34, cardY + cardH - 36, {
      size: 25,
      color: PALETTE.inkSoft,
      align: 'right',
      maxWidth: cardW - 70,
    });

    // 提示 / 揭晓引导
    if (!r.revealed) {
      drawText(ctx, '点选诗中对应的那抹颜色', cx, 532, { size: 29, weight: FONT.semibold, color: PALETTE.inkSoft });
    } else {
      const correct = r.answers[r.index]?.correct ?? false;
      drawText(ctx, correct ? '猜对了！' : '没猜中，正确答案是', cx, 530, {
        size: 30,
        weight: FONT.semibold,
        color: correct ? PALETTE.malachite : PALETTE.cinnabar,
      });
    }

    // 四个色块
    const rects = this.blockRects();
    const revealT = r.revealed ? easeOutCubic(clamp((now - r.revealedAt) / REVEAL_ANIM_MS, 0, 1)) : 0;
    q.options.forEach((opt, i) => {
      const b = rects[i];
      const isCorrect = i === q.correctIndex;
      const isChosen = r.chosen === i;
      let scale = 1;
      if (r.revealed && isCorrect) scale = 1 + 0.035 * revealT;
      if (r.revealed && isChosen && !isCorrect) scale = 1 - 0.03 * revealT;
      const bx = b.x + (b.w * (1 - scale)) / 2;
      const by = b.y + (b.h * (1 - scale)) / 2;
      const bw = b.w * scale;
      const bh = b.h * scale;

      ctx.save();
      ctx.shadowColor = 'rgba(70, 48, 24, 0.22)';
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 8;
      fillRoundRect(ctx, bx, by, bw, bh, 22, opt.hex);
      ctx.restore();
      strokeRoundRect(ctx, bx, by, bw, bh, 22, 'rgba(43, 33, 24, 0.14)', 1.5);
      // 内描边，让浅色块在纸面上也有边界
      strokeRoundRect(ctx, bx + 6, by + 6, bw - 12, bh - 12, 17, 'rgba(255, 255, 255, 0.22)', 1.5);

      if (r.revealed) {
        // 未选中的块变淡，让答案更突出
        if (!isCorrect && !isChosen) {
          fillRoundRect(ctx, bx, by, bw, bh, 22, `rgba(244, 234, 216, ${0.34 * revealT})`);
        }
        if (isChosen && !isCorrect) {
          fillRoundRect(ctx, bx, by, bw, bh, 22, `rgba(43, 33, 24, ${0.5 * revealT})`);
          drawText(ctx, '✕', bx + bw / 2, by + bh / 2 + 4, {
            size: 96,
            weight: 700,
            color: `rgba(255, 249, 238, ${0.95 * revealT})`,
          });
        }
        if (isCorrect) {
          const pulse = 1 + 0.04 * Math.sin((now - r.revealedAt) / 140) * (1 - revealT);
          ctx.save();
          ctx.globalAlpha *= revealT;
          strokeRoundRect(ctx, bx - 3, by - 3, bw + 6, bh + 6, 25, PALETTE.gold, 9 * pulse);
          // 右上角对勾徽记
          const badgeX = bx + bw - 34;
          const badgeY = by + 34;
          ctx.beginPath();
          ctx.arc(badgeX, badgeY, 27, 0, Math.PI * 2);
          ctx.fillStyle = PALETTE.malachite;
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = PALETTE.paperText;
          ctx.stroke();
          drawText(ctx, '✓', badgeX, badgeY + 2, { size: 34, weight: 700, color: PALETTE.paperText });
          ctx.restore();
        }
      } else {
        this.hits.push({ id: `option-${i}`, x: b.x, y: b.y, w: b.w, h: b.h });
      }
    });

    // 底部：未揭晓时一句安心提示；揭晓后是答案面板
    if (!r.revealed) {
      drawText(ctx, '色块只显示颜色 · 选中后揭晓色名与色值', cx, 1276, { size: 25, color: PALETTE.inkFaint });
      drawText(ctx, '选错也没关系，记住它下次就会了', cx, 1322, { size: 25, color: PALETTE.inkFaint });
    } else {
      const reveal = easeOutCubic(clamp((now - r.revealedAt) / REVEAL_ANIM_MS, 0, 1));
      ctx.save();
      ctx.globalAlpha *= reveal;
      const hex = q.question.hex.toUpperCase();
      const rgb = q.question.rgb.join(', ');
      drawText(ctx, q.question.name, cx, 1216, { size: 62, weight: 700, color: PALETTE.ink, maxWidth: W - 120 });
      drawText(ctx, `${hex} · RGB ${rgb} · ${q.question.节气}`, cx, 1272, {
        size: 25,
        weight: FONT.semibold,
        color: PALETTE.inkSoft,
        maxWidth: W - 100,
      });
      const clueLines = wrapText(ctx, `提示：${q.question.clue}`, 26, W - 130, FONT.regular).slice(0, 2);
      clueLines.forEach((line, i) => {
        drawText(ctx, line, cx, 1324 + i * 38, { size: 26, color: PALETTE.inkSoft });
      });

      // 下一题按钮（底边距画布底部 ≥16 CSS px，见 nextButtonRect）
      const btn = nextButtonRect(this.view);
      fillRoundRect(ctx, btn.x, btn.y, btn.w, btn.h, btn.h / 2, PALETTE.indigo);
      const label = r.index < r.questions.length - 1 ? '下一题 →' : '查看结算 →';
      drawText(ctx, label, cx, btn.y + btn.h / 2 + 2, { size: 36, weight: 700, color: PALETTE.paperText });
      this.hits.push({ id: 'next', ...btn });
      ctx.restore();
    }

    ctx.restore();
  }

  private drawResult(now: number): void {
    const { ctx } = this;
    const W = this.view.W;
    const cx = W / 2;
    const r = this.round!;
    const total = r.questions.length;
    const score = r.answers.filter((a) => a.correct).length;
    const rank = scoreRank(score, total);
    const fade = this.sceneFade(now);

    ctx.save();
    ctx.globalAlpha = fade;
    this.drawCornerMarks();

    drawText(ctx, '本局结果', cx, 118, { size: 30, weight: FONT.semibold, color: PALETTE.inkSoft });

    // 大分数
    drawText(ctx, `猜中 ${score} / ${total}`, cx, 232, { size: 104, weight: 700, color: PALETTE.ink });
    if (this.isNewBest) {
      const w = 152;
      fillRoundRect(ctx, cx - w / 2, 312, w, 46, 23, PALETTE.cinnabar);
      drawText(ctx, '新纪录！', cx, 336, { size: 26, weight: 700, color: PALETTE.paperText });
    }

    // 称号与评语
    drawText(ctx, rank.title, cx, 414, { size: 58, weight: 700, color: PALETTE.cinnabar });
    const commentLines = wrapText(ctx, rank.comment, 27, W - 120, FONT.regular).slice(0, 2);
    commentLines.forEach((line, i) => {
      drawText(ctx, line, cx, 478 + i * 40, { size: 27, color: PALETTE.inkSoft });
    });

    // 本局五张色卡
    drawText(ctx, '本局色卡', 56, 580, { size: 27, weight: FONT.semibold, color: PALETTE.inkSoft, align: 'left' });
    const gap = 14;
    const margin = 56;
    const cardW = (W - margin * 2 - gap * 4) / 5;
    const cardTop = 612;
    const swatchH = 132;
    const cardH = swatchH + 62;
    r.questions.forEach((q, i) => {
      const x = margin + i * (cardW + gap);
      const correct = r.answers[i]?.correct ?? false;
      fillRoundRect(ctx, x, cardTop, cardW, cardH, 16, PALETTE.card);
      strokeRoundRect(ctx, x, cardTop, cardW, cardH, 16, PALETTE.line, 1.5);
      fillRoundRect(ctx, x + 6, cardTop + 6, cardW - 12, swatchH - 6, 12, q.question.hex);
      // 对错徽记
      const bx = x + cardW - 20;
      const by = cardTop + 20;
      ctx.beginPath();
      ctx.arc(bx, by, 15, 0, Math.PI * 2);
      ctx.fillStyle = correct ? PALETTE.malachite : PALETTE.cinnabar;
      ctx.fill();
      drawText(ctx, correct ? '✓' : '✕', bx, by + 1, { size: 20, weight: 700, color: PALETTE.paperText });
      // 色名（最多两行）
      const nameLines = wrapText(ctx, q.question.name, 19, cardW - 12, FONT.semibold).slice(0, 2);
      nameLines.forEach((line, li) => {
        drawText(ctx, line, x + cardW / 2, cardTop + swatchH + 14 + li * 24, {
          size: 19,
          weight: FONT.semibold,
          color: PALETTE.ink,
        });
      });
    });

    // 累计统计
    const seenText = `已见色卡 ${this.progress.seen.length} / ${this.pool.length} · 最高分 ${this.progress.bestScore} / ${this.progress.bestTotal || total}`;
    drawText(ctx, seenText, cx, 858, { size: 27, weight: FONT.semibold, color: PALETTE.inkSoft });

    // 按钮
    const btnM = 56;
    const btnW = W - btnM * 2;
    const shareBtn = { x: btnM, y: 936, w: btnW, h: 112 };
    ctx.save();
    ctx.shadowColor = 'rgba(110, 40, 24, 0.28)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 10;
    fillRoundRect(ctx, shareBtn.x, shareBtn.y, shareBtn.w, shareBtn.h, 56, PALETTE.cinnabar);
    ctx.restore();
    drawText(ctx, '生成分享卡', cx, shareBtn.y + shareBtn.h / 2 + 2, { size: 44, weight: 700, color: PALETTE.paperText });
    this.hits.push({ id: 'share', ...shareBtn });

    const againBtn = { x: btnM, y: 1078, w: btnW, h: 104 };
    strokeRoundRect(ctx, againBtn.x, againBtn.y, againBtn.w, againBtn.h, 52, PALETTE.indigo, 3.5);
    drawText(ctx, '再来一局', cx, againBtn.y + againBtn.h / 2 + 2, { size: 40, weight: 700, color: PALETTE.indigo });
    this.hits.push({ id: 'again', ...againBtn });

    const homeBtn = { x: cx - 130, y: 1206, w: 260, h: 72 };
    drawText(ctx, '回到首页', cx, homeBtn.y + homeBtn.h / 2, { size: 31, weight: FONT.semibold, color: PALETTE.inkSoft });
    this.hits.push({ id: 'home', ...homeBtn });

    // 底部装饰色点与来源
    const dabY = 1380;
    const r0 = 20;
    SWATCHES.forEach((hex, i) => {
      const dx = cx - 2 * (r0 * 2 + 18) + i * (r0 * 2 + 18);
      ctx.beginPath();
      ctx.arc(dx, dabY, r0, 0, Math.PI * 2);
      ctx.fillStyle = hex;
      ctx.globalAlpha = fade * 0.9;
      ctx.fill();
      ctx.globalAlpha = fade;
    });
    drawCredit(ctx, cx, 1456, W - 80, 21);

    ctx.restore();
  }
}
