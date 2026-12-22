import { describe, expect, it } from 'vitest';
import questions from '../data/v1.questions.json';
import { drawPoemLines, wrapPoem } from './draw';
import type { Ctx } from './draw';

interface Drawn {
  text: string;
  x: number;
  y: number;
  align: string;
}

/** 最小 Canvas 2D 替身：等宽字模型（每个字宽 = 字号），记录 fillText 调用。 */
function fakeCtx(): { ctx: Ctx; draws: Drawn[] } {
  const draws: Drawn[] = [];
  const state = { font: '', textAlign: 'center' };
  const ctx = {
    get font() {
      return state.font;
    },
    set font(v: string) {
      state.font = v;
    },
    get textAlign() {
      return state.textAlign;
    },
    set textAlign(v: string) {
      state.textAlign = v;
    },
    textBaseline: 'middle',
    fillStyle: '',
    globalAlpha: 1,
    save() {},
    restore() {},
    measureText(text: string) {
      const m = /(\d+(?:\.\d+)?)px/.exec(state.font);
      const size = m ? Number(m[1]) : 10;
      return { width: [...text].length * size } as TextMetrics;
    },
    fillText(text: string, x: number, y: number) {
      draws.push({ text, x, y, align: state.textAlign });
    },
  };
  return { ctx: ctx as unknown as Ctx, draws };
}

const questionsList = (questions as { id: string; poem: string }[]).map((q) => q.poem);

describe('wrapPoem', () => {
  it('保留句末句号：两行字数相同时不再被删成 5 格', () => {
    const { ctx } = fakeCtx();
    const lines = wrapPoem(ctx, '乘风游碧落，踏浪溯黄河。', 46, 532, 600);
    expect(lines).toEqual(['乘风游碧落，', '踏浪溯黄河。']);
    expect(lines.join('')).toBe('乘风游碧落，踏浪溯黄河。');
  });

  it('短句贪心拼行、不拆散分句', () => {
    const { ctx } = fakeCtx();
    // 392px / 30px = 13 字以内：6 + 6 = 12 字可拼一行
    const lines = wrapPoem(ctx, '桃之夭夭，灼灼其华。之子于归，宜其室家。', 30, 392, 600);
    expect(lines).toEqual(['桃之夭夭，灼灼其华。', '之子于归，宜其室家。']);
  });

  it('单句超宽时才逐字折行，且标点不落行首', () => {
    const { ctx } = fakeCtx();
    const lines = wrapPoem(ctx, '乃有春清缥酒，康狄所营，应化则变，感气而成。', 30, 200, 600);
    expect(lines.join('')).toBe('乃有春清缥酒，康狄所营，应化则变，感气而成。');
    for (const line of lines) {
      expect(line.startsWith('，')).toBe(false);
      expect([...line].length * 30).toBeLessThanOrEqual(200 + 30); // 仅允许避头尾的标点挤入
    }
  });

  it('全部 82 题诗句折行后文字与标点一字不丢', () => {
    for (const poem of questionsList) {
      for (const [size, maxWidth] of [
        [46, 532],
        [30, 392],
        [30, 388],
      ] as const) {
        const { ctx } = fakeCtx();
        const lines = wrapPoem(ctx, poem, size, maxWidth, 600);
        expect(lines.length).toBeGreaterThan(0);
        expect(lines.join('')).toBe(poem.trim());
      }
    }
  });
});

describe('drawPoemLines', () => {
  it('各行左对齐（同一左边界），整块水平居中', () => {
    const { ctx, draws } = fakeCtx();
    const lines = ['乘风游碧落，', '踏浪溯黄河。'];
    const left = drawPoemLines(ctx, lines, 360, 100, 68, { size: 46, weight: 600 });
    expect(draws).toHaveLength(2);
    expect(draws.every((d) => d.align === 'left')).toBe(true);
    expect(draws[0].x).toBe(left);
    expect(draws[1].x).toBe(left);
    expect(draws[0].y).toBe(100);
    expect(draws[1].y).toBe(168);
    // 最宽行 6 字 × 46 = 276，整块居中于 cx=360
    expect(left).toBe(360 - 138);
  });

  it('各行字数不同时起点仍一致，块中心等于 cx', () => {
    const { ctx, draws } = fakeCtx();
    const lines = ['桃之夭夭，灼灼其华。', '之子于归，宜其室家。'];
    const cx = 220;
    drawPoemLines(ctx, lines, cx, 130, 42, { size: 30, weight: 600 });
    const xs = new Set(draws.map((d) => d.x));
    expect(xs.size).toBe(1);
    const widest = Math.max(...lines.map((l) => [...l].length * 30));
    const left = draws[0].x;
    expect(left + widest / 2).toBeCloseTo(cx, 6);
  });
});
