/**
 * 抖音小站两个场景（Feed / 详情页）共用的题库、进度与状态。
 * ES 模块只执行一次：Feed 与详情页拿到同一份进度；切页保留进度。
 * 每次进入（模块加载）生成一个新的会话种子：Feed 首题、换一题、每局题目与选项顺序都随机且不可预测；
 * 同一局内题目不重复（shuffle 后取前 5 题）。不设固定种子/测试分支——无头自检用例只断言流程与画面变化，不依赖具体题目。
 */

import poolJson from '../../../src/data/v1.questions.json';
import bankJson from '../../../src/data/colors.poem.json';
import {
  ROUND_SIZE,
  buildQuestionView,
  hashSeed,
  mulberry32,
  scoreRank,
  shuffle,
  type ColorLite,
  type Question,
  type QuestionView,
  type Rng,
  type ScoreRank,
} from '../../../src/game/logic';
import {
  createBrowserStore,
  loadProgress,
  recordRound,
  saveProgress,
  type Progress,
  type SafeStore,
} from '../../../src/lib/storage';

/** 会话随机种子：优先 crypto.getRandomValues，退化为时间 + Math.random；仅本次加载有效 */
function newSessionSeed(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(2);
      crypto.getRandomValues(buf);
      return `${buf[0].toString(36)}${buf[1].toString(36)}`;
    }
  } catch {
    // 继续退化
  }
  return `${Date.now().toString(36)}-${Math.floor(Math.random() * 0x1_0000_0000).toString(36)}`;
}

const SESSION_SEED = newSessionSeed();
let rngSeq = 0;

export const pool = poolJson as Question[];
export const bank = bankJson as ColorLite[];
export const byName: ReadonlyMap<string, ColorLite> = new Map(bank.map((c) => [c.name, c]));

/** 本地存档：localStorage + 异常降级内存态（不接 dy 云存档，按负责人 2026-12-22 拍板） */
export const store: SafeStore = createBrowserStore();

let progressState: Progress = loadProgress(store);
export function getProgress(): Progress {
  return progressState;
}

/** 每次调用都给一个独立的随机流（计数器保证 feed 轮播 / 各局 / 选项之间不相关） */
function nextRng(tag: string): Rng {
  return mulberry32(hashSeed(`${SESSION_SEED}:${tag}:${rngSeq++}`));
}

// ---------------- Feed 场景（一排静态色卡 + 单击换整屏底色，不接完整局） ----------------

export interface FeedSwatch {
  id: string;
  name: string;
  hex: string;
  rgb: number[];
  poem: string;
  author: string;
  poemSource: string;
}

export interface FeedState {
  /** 一排静态色卡（每次进入随机挑 5 个，彼此色差足够大；不滚动） */
  palette: FeedSwatch[];
  /** 当前选中的色卡下标；null = 默认宣纸底 */
  selected: number | null;
}

export const FEED_SWATCH_COUNT = 5;

type BankRow = FeedSwatch;

/** 色卡候选：饱和度/明度适中的传统色（太浅的月白之类和宣纸底/mark 不清，留给详情猜色） */
function isSwatchCandidate(c: BankRow): boolean {
  const [r, g, b] = c.rgb.map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return s >= 0.24 && l >= 0.22 && l <= 0.78;
}

function rgbDist(a: BankRow, b: BankRow): number {
  const dr = a.rgb[0] - b.rgb[0];
  const dg = a.rgb[1] - b.rgb[1];
  const db = a.rgb[2] - b.rgb[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/** 随机挑一排色卡：贪心保证两两色差（RGB 欧氏距离 ≥ 阈值），挑不满再逐级放宽 */
function pickFeedPalette(): FeedSwatch[] {
  const rng = nextRng('feed-palette');
  const rows = // 384 色全量（含诗句/作者/出处；只用公版字段，不含书籍释义）
    bankJson as unknown as BankRow[];
  const candidates = shuffle(
    rows.filter((c) => c.poem && c.author && c.poemSource && isSwatchCandidate(c)),
    rng,
  );
  const picked: FeedSwatch[] = [];
  for (const threshold of [120, 90, 60, 0]) {
    for (const c of candidates) {
      if (picked.length >= FEED_SWATCH_COUNT) break;
      if (picked.includes(c)) continue;
      if (threshold === 0 || picked.every((p) => rgbDist(p, c) >= threshold)) picked.push(c);
    }
    if (picked.length >= FEED_SWATCH_COUNT) break;
  }
  return picked.slice(0, FEED_SWATCH_COUNT);
}

/** Feed 状态（模块级：从详情返回 Feed 时保留已选颜色与色卡；每次进入重新随机一组） */
export const feedState: FeedState = { palette: pickFeedPalette(), selected: null };

/** Feed 单击某个色卡：切换整屏底色（返回 true 表示这次点击产生了新反馈） */
export function feedSelect(i: number): boolean {
  if (i < 0 || i >= feedState.palette.length) return false;
  if (feedState.selected === i) return false;
  feedState.selected = i;
  return true;
}

// ---------------- 详情页完整一局（5 题） ----------------

export interface Answer {
  chosen: number;
  correct: boolean;
}

export type DetailScreen = 'cover' | 'play' | 'result' | 'share';

export interface RoundState {
  questions: QuestionView[];
  index: number;
  answers: Answer[];
  revealed: boolean;
  chosen: number | null;
  reveal: number;
  screen: DetailScreen;
  roundSeq: number;
  newBest: boolean;
}

let roundState: RoundState | null = null;
let seqCounter = 0;

export function getRound(): RoundState | null {
  return roundState;
}

function buildRoundQuestions(): QuestionView[] {
  const rng = nextRng('round');
  const picks = shuffle(pool, rng).slice(0, ROUND_SIZE); // 同一局不重复
  return picks.map((q) => buildQuestionView(q, byName, rng));
}

/** 开一局新题：每次都从当前会话随机流里重新抽 5 题（「再来一局」「开始猜色」都换题） */
export function newRound(): RoundState {
  const seq = seqCounter++;
  roundState = {
    questions: buildRoundQuestions(),
    index: 0,
    answers: [],
    revealed: false,
    chosen: null,
    reveal: 0,
    screen: 'play',
    roundSeq: seq,
    newBest: false,
  };
  return roundState;
}

/**
 * 详情页挂载时调用：
 * - 没有进行中的局：随机开一局（详情冷启动则先到封面页，showCover=true；从 Feed 进入直接进第 1 题）；
 * - 已有一局正在进行（且未结算）：保留进度；
 * - 上一局已结算：随机开新一局。
 */
export function ensureRound(showCover: boolean): RoundState {
  if (roundState && roundState.screen === 'play') return roundState;
  const next = newRound();
  if (showCover) next.screen = 'cover';
  return next;
}

/** 封面页「开始猜色」：随机开一局新题并进入第 1 题（不强绑定 Feed 当前诗，避免反复同一题开头） */
export function startFromCover(): RoundState {
  return newRound();
}

/** 详情页点色块 */
export function detailChoose(i: number): boolean {
  const r = roundState;
  if (!r || r.screen !== 'play' || r.revealed) return false;
  const qv = r.questions[r.index];
  if (i < 0 || i >= qv.options.length) return false;
  r.chosen = i;
  r.answers.push({ chosen: i, correct: i === qv.correctIndex });
  r.revealed = true;
  r.reveal = 0;
  return true;
}

/** 详情页「下一题 / 查看结算」 */
export function detailNext(): void {
  const r = roundState;
  if (!r || r.screen !== 'play' || !r.revealed) return;
  if (r.index < r.questions.length - 1) {
    r.index += 1;
    r.revealed = false;
    r.chosen = null;
    r.reveal = 0;
    return;
  }
  const score = roundScore();
  const total = roundTotal();
  const prevBest = progressState.bestScore;
  const next = recordRound(
    progressState,
    score,
    total,
    r.questions.map((q) => q.question.id),
  );
  r.newBest = total > 0 && score > prevBest && score > 0;
  progressState = next;
  saveProgress(store, next);
  r.screen = 'result';
}

export function roundScore(): number {
  return roundState ? roundState.answers.filter((a) => a.correct).length : 0;
}

export function roundTotal(): number {
  return roundState ? roundState.questions.length : 0;
}

export function roundRank(): ScoreRank {
  return scoreRank(roundScore(), roundTotal());
}

/** 结算页「回到首页」：切回封面（保留进度与已见色卡） */
export function backToCover(): void {
  if (roundState) roundState.screen = 'cover';
}
