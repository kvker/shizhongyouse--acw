/** 纯逻辑：随机、组题、选项、结算评语。可在 Node（Vitest）里直接测试。 */

export interface Question {
  id: string;
  name: string;
  hex: string;
  rgb: number[];
  节气: string;
  poem: string;
  author: string;
  poemSource: string;
  difficulty: '入门' | '进阶' | string;
  clue: string;
  distractors: string[];
}

export interface ColorLite {
  name: string;
  hex: string;
}

export type Rng = () => number;

export interface Option {
  name: string;
  hex: string;
  correct: boolean;
}

export interface QuestionView {
  question: Question;
  options: Option[];
  correctIndex: number;
}

export const ROUND_SIZE = 5;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Fisher–Yates 洗牌（返回新数组，不改变入参） */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 从 v1 题库里抽 count 道不重复的题；题目数不足时全部用上。 */
export function pickRoundQuestions(pool: readonly Question[], count: number, rng: Rng): Question[] {
  return shuffle(pool, rng).slice(0, Math.min(count, pool.length));
}

/** 为一题生成 4 个选项（正确答案 + 3 个干扰项），顺序随机。 */
export function buildQuestionView(q: Question, byName: ReadonlyMap<string, ColorLite>, rng: Rng): QuestionView {
  const distractors = q.distractors.map((name) => {
    const c = byName.get(name);
    if (!c) throw new Error(`干扰项 ${name} 不在题库中`);
    return { name: c.name, hex: c.hex, correct: false };
  });
  const options = shuffle([{ name: q.name, hex: q.hex, correct: true }, ...distractors], rng);
  const correctIndex = options.findIndex((o) => o.correct);
  return { question: q, options, correctIndex };
}

export interface ScoreRank {
  title: string;
  comment: string;
}

/** 结算评语：按猜中数给一个称号和一句话。 */
export function scoreRank(score: number, total: number): ScoreRank {
  const ratio = total > 0 ? score / total : 0;
  if (total > 0 && score === total) return { title: '色中诗仙', comment: '五色入诗，一眼便知其色，色感已入化境。' };
  if (ratio >= 0.8) return { title: '染坊掌柜', comment: '火候拿捏得准，再染一匹便成绝色。' };
  if (ratio >= 0.6) return { title: '调色先生', comment: '眼里已有色谱，再多读几首诗就更稳了。' };
  if (ratio >= 0.4) return { title: '配色伙计', comment: '能辨出几分冷暖，染坊里正缺你这样人手。' };
  return { title: '染坊学徒', comment: '传统色藏在诗句里，多染几回自然就熟了。' };
}

/** 分享卡/结算页的日期文字（UTC+8，形如 2026.12.22） */
export function formatDate(d: Date = new Date()): string {
  const utc8 = new Date(d.getTime() + 8 * 3600 * 1000);
  const y = utc8.getUTCFullYear();
  const m = String(utc8.getUTCMonth() + 1).padStart(2, '0');
  const day = String(utc8.getUTCDate()).padStart(2, '0');
  return `${y}.${m}.${day}`;
}

/** 解析运行种子：URL ?seed=xxx 时返回固定种子，否则 null（每局随机）。 */
export function parseSeed(search: string): string | null {
  const m = /[?&]seed=([^&#]+)/.exec(search);
  return m ? decodeURIComponent(m[1]) : null;
}
