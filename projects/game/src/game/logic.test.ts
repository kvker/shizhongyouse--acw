import { describe, expect, it } from 'vitest';
import bankJson from '../data/colors.poem.json';
import v1Json from '../data/v1.questions.json';
import {
  ROUND_SIZE,
  buildQuestionView,
  formatDate,
  hashSeed,
  mulberry32,
  parseSeed,
  pickRoundQuestions,
  scoreRank,
  shuffle,
  type ColorLite,
  type Question,
} from './logic';

const bank = bankJson as ColorLite[];
const pool = v1Json as Question[];
const byName = new Map(bank.map((c) => [c.name, c]));

describe('随机与抽题（可复现）', () => {
  it('同一 seed 得到同一局题目，不同 seed 一般不同', () => {
    const a = pickRoundQuestions(pool, ROUND_SIZE, mulberry32(hashSeed('seed-a')));
    const b = pickRoundQuestions(pool, ROUND_SIZE, mulberry32(hashSeed('seed-a')));
    const c = pickRoundQuestions(pool, ROUND_SIZE, mulberry32(hashSeed('seed-b')));
    expect(a.map((q) => q.id)).toEqual(b.map((q) => q.id));
    expect(a.map((q) => q.id)).not.toEqual(c.map((q) => q.id));
  });

  it('一局 5 题不重复', () => {
    for (let i = 0; i < 50; i++) {
      const round = pickRoundQuestions(pool, ROUND_SIZE, mulberry32(i + 1));
      expect(round).toHaveLength(ROUND_SIZE);
      expect(new Set(round.map((q) => q.id)).size).toBe(ROUND_SIZE);
    }
  });

  it('shuffle 不改变原数组', () => {
    const src = [1, 2, 3, 4, 5];
    const out = shuffle(src, mulberry32(7));
    expect(src).toEqual([1, 2, 3, 4, 5]);
    expect(out.slice().sort()).toEqual(src);
  });
});

describe('选项生成', () => {
  it('4 个选项 = 正确答案 + 3 个干扰项，名字与色值都不重复，且恰好一个正确', () => {
    for (const q of pool) {
      const v = buildQuestionView(q, byName, mulberry32(hashSeed(q.id)));
      expect(v.options).toHaveLength(4);
      expect(new Set(v.options.map((o) => o.name)).size).toBe(4);
      expect(new Set(v.options.map((o) => o.hex)).size).toBe(4);
      expect(v.options.filter((o) => o.correct)).toHaveLength(1);
      expect(v.correctIndex).toBeGreaterThanOrEqual(0);
      expect(v.options[v.correctIndex].name).toBe(q.name);
      expect(v.options[v.correctIndex].hex).toBe(q.hex);
      expect(v.options.map((o) => o.name).slice().sort()).toEqual([q.name, ...q.distractors].sort());
    }
  });

  it('干扰项缺色时直接报错（防止静默出坏题）', () => {
    expect(() => buildQuestionView(pool[0], new Map(), mulberry32(1))).toThrow(/干扰项/);
  });
});

describe('结算评语', () => {
  it('5 档称号从低到高', () => {
    expect(scoreRank(0, 5).title).toBe('染坊学徒');
    expect(scoreRank(2, 5).title).toBe('配色伙计');
    expect(scoreRank(3, 5).title).toBe('调色先生');
    expect(scoreRank(4, 5).title).toBe('染坊掌柜');
    expect(scoreRank(5, 5).title).toBe('色中诗仙');
    expect(scoreRank(5, 5).comment.length).toBeGreaterThan(5);
  });
});

describe('杂项', () => {
  it('formatDate 用 UTC+8', () => {
    expect(formatDate(new Date('2026-12-22T15:59:00Z'))).toBe('2026.12.22');
    expect(formatDate(new Date('2026-12-22T16:01:00Z'))).toBe('2026.12.23');
  });

  it('parseSeed 读取 URL 里的 seed', () => {
    expect(parseSeed('?seed=abc')).toBe('abc');
    expect(parseSeed('?foo=1&seed=42&bar=2')).toBe('42');
    expect(parseSeed('')).toBeNull();
  });
});
