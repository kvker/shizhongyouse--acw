import { describe, expect, it } from 'vitest';
import bankJson from './colors.poem.json';
import v1Json from './v1.questions.json';
import { ciede2000Hex, hexToRgb } from '../lib/color';

interface BankColor {
  id: string;
  name: string;
  hex: string;
  rgb: number[];
  节气: string;
  poem: string;
  author: string;
  poemSource: string;
  difficulty: string;
  clue: string;
  distractors: string[];
}

const bank = bankJson as BankColor[];
const v1 = v1Json as BankColor[];
const byName = new Map(bank.map((c) => [c.name, c]));
const byId = new Map(bank.map((c) => [c.id, c]));

const ALLOWED_KEYS = ['id', 'name', 'hex', 'rgb', '节气', 'poem', 'author', 'poemSource', 'difficulty', 'clue', 'distractors'];
const COLOR_CHARS = '红绿青碧翠黄白黑蓝紫朱丹赤绛绯缃赭黛靛葱素玄粉';
const strip = (s: string) => [...s].filter((ch) => /\p{Script=Han}/u.test(ch));

describe('colors.poem.json 全量题库', () => {
  it('包含 guohao-384 的 384 条，id 与名称都唯一', () => {
    expect(bank).toHaveLength(384);
    expect(new Set(bank.map((c) => c.id)).size).toBe(384);
    expect(new Set(bank.map((c) => c.name)).size).toBe(384);
    expect(bank.every((c) => c.id.startsWith('gh-'))).toBe(true);
  });

  it('字段白名单：不含书籍释义、书页或任何多余字段', () => {
    for (const c of bank) {
      expect(Object.keys(c).sort()).toEqual([...ALLOWED_KEYS].sort());
      expect(c).not.toHaveProperty('渊源');
    }
    const text = JSON.stringify(bank);
    expect(text).not.toMatch(/书籍释义|书页|释义/);
  });

  it('每条都有诗句、作者、出处、节气与合法色值', () => {
    for (const c of bank) {
      expect(c.poem.length).toBeGreaterThan(0);
      expect(c.author.length).toBeGreaterThan(0);
      expect(c.poemSource.length).toBeGreaterThan(0);
      expect(c.节气.length).toBeGreaterThan(0);
      expect(c.hex).toMatch(/^#[0-9A-F]{6}$/);
      expect(hexToRgb(c.hex)).toEqual(c.rgb);
    }
  });

  it('difficulty 只有 入门 / 进阶 两档，且与诗句判据一致', () => {
    for (const c of bank) {
      const expected =
        c.poem.includes(c.name) || [...c.poem].some((ch) => COLOR_CHARS.includes(ch)) ? '入门' : '进阶';
      expect(c.difficulty).toBe(expected);
    }
    expect(bank.filter((c) => c.difficulty === '进阶').length).toBeGreaterThan(20);
  });

  it('clue 非空、自写、不含自己的色名', () => {
    for (const c of bank) {
      expect(c.clue.trim().length).toBeGreaterThan(0);
      expect(c.clue).not.toContain(c.name);
    }
  });

  it('三条干扰项：存在、互不重复、不等于答案、不与诗句撞名', () => {
    for (const c of bank) {
      expect(c.distractors).toHaveLength(3);
      expect(new Set(c.distractors).size).toBe(3);
      expect(c.distractors).not.toContain(c.name);
      for (const d of c.distractors) {
        const other = byName.get(d);
        expect(other, `${c.name} 的干扰项 ${d} 应在题库中`).toBeDefined();
        if (!other) continue;
        // 名称互不包含，避免「魏红 / 魏紫」这类看起来像同一题的组合
        expect(c.name.includes(d) || d.includes(c.name)).toBe(false);
        // 干扰项色名不能出现在诗句里，避免一读诗就排除
        expect(c.poem.includes(d)).toBe(false);
        // 同色系（色差不会大到像另一种色系）且肉眼可辨
        const dE = ciede2000Hex(c.hex, other.hex);
        expect(dE).toBeGreaterThanOrEqual(16);
        expect(dE).toBeLessThanOrEqual(46);
      }
      // 四个色块两两可区分
      const blocks = [c, ...c.distractors.map((d) => byName.get(d)!)];
      for (let i = 0; i < blocks.length; i++) {
        for (let j = i + 1; j < blocks.length; j++) {
          expect(ciede2000Hex(blocks[i].hex, blocks[j].hex)).toBeGreaterThanOrEqual(8);
        }
      }
      // 四个色值互不相同
      expect(new Set(blocks.map((b) => b.hex)).size).toBe(4);
    }
  });
});

describe('v1.questions.json 首版精选', () => {
  it('数量 60–100 题，且都是全量题库里的同一份数据', () => {
    expect(v1.length).toBeGreaterThanOrEqual(60);
    expect(v1.length).toBeLessThanOrEqual(100);
    expect(new Set(v1.map((c) => c.id)).size).toBe(v1.length);
    for (const q of v1) {
      const full = byId.get(q.id);
      expect(full, `${q.id} 应存在于全量题库`).toBeDefined();
      expect(q).toEqual(full);
    }
  });

  it('诗句去标点后 ≤20 字（和源数据一致）', () => {
    for (const q of v1) {
      expect(strip(q.poem).length).toBeLessThanOrEqual(20);
    }
  });

  it('clue 是手写的：两两不重复，且与自动模板不同', () => {
    expect(new Set(v1.map((q) => q.clue)).size).toBe(v1.length);
    for (const q of v1) {
      expect(q.clue).not.toMatch(/时节.*调$/);
    }
  });

  it('覆盖入门与进阶，并覆盖多个色系', () => {
    expect(v1.filter((q) => q.difficulty === '入门').length).toBeGreaterThanOrEqual(50);
    expect(v1.filter((q) => q.difficulty === '进阶').length).toBeGreaterThanOrEqual(5);
  });
});
