/**
 * 抖音小站两个场景（Feed / 详情页）共用的题库、进度与状态。
 * ES 模块只执行一次：Feed 与详情页拿到同一份进度；切页保留进度。
 * 所有随机都来自固定种子 FIXED_SEED（`shizhongyouse-v1`），每局题目与选项顺序可复现。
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

/** 固定种子：同一种子下 Feed 轮播、每局题目、选项顺序完全可复现 */
export const FIXED_SEED = 'shizhongyouse-v1';

export const pool = poolJson as Question[];
export const bank = bankJson as ColorLite[];
export const byName: ReadonlyMap<string, ColorLite> = new Map(bank.map((c) => [c.name, c]));

/** 本地存档：localStorage + 异常降级内存态（不接 dy 云存档，按负责人 2026-12-22 拍板） */
export const store: SafeStore = createBrowserStore();

let progressState: Progress = loadProgress(store);
export function getProgress(): Progress {
  return progressState;
}

function rngFrom(key: string): Rng {
  return mulberry32(hashSeed(`${FIXED_SEED}:${key}`));
}

// ---------------- Feed 预览（固定轮播，单击即时反馈，不接完整局） ----------------

export interface FeedView {
  /** 在题库中的固定下标（从 0 开始，点「换一题」+1） */
  index: number;
  view: QuestionView;
  revealed: boolean;
  chosen: number | null;
  /** 揭晓动画进度 0..1（由场景 update 推进） */
  reveal: number;
}

function makeFeedView(index: number): FeedView {
  const i = ((index % pool.length) + pool.length) % pool.length;
  return {
    index: i,
    view: buildQuestionView(pool[i], byName, rngFrom(`feed:${i}`)),
    revealed: false,
    chosen: null,
    reveal: 0,
  };
}

/** Feed 当前展示的题（模块级状态：从详情页返回 Feed 时保持原来的题与揭晓状态） */
export const feed: FeedView = makeFeedView(0);

/** Feed 点色块：立即揭晓（返回 true 表示这次点击产生了新反馈） */
export function feedChoose(i: number): boolean {
  if (feed.revealed) return false;
  if (i < 0 || i >= feed.view.options.length) return false;
  feed.revealed = true;
  feed.chosen = i;
  feed.reveal = 0;
  return true;
}

/** Feed 换一题：按题库固定顺序轮播 */
export function feedNext(): void {
  Object.assign(feed, makeFeedView(feed.index + 1));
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
  /** 首题是否接着 Feed 当前的诗开（Feed→详情 接续） */
  fromFeed: boolean;
}

let roundState: RoundState | null = null;
let seqCounter = 0;

export function getRound(): RoundState | null {
  return roundState;
}

function buildRoundQuestions(seq: number, first?: Question): QuestionView[] {
  const rng = rngFrom(`round:${seq}`);
  let picks: Question[];
  if (first) {
    const rest = shuffle(
      pool.filter((q) => q.id !== first.id),
      rng,
    );
    picks = [first, ...rest.slice(0, ROUND_SIZE - 1)];
  } else {
    picks = shuffle(pool, rng).slice(0, ROUND_SIZE);
  }
  return picks.map((q) => buildQuestionView(q, byName, rng));
}

/** 开一局新题（seq 递增：同一种子下第 1 局、第 2 局……都固定可复现） */
export function newRound(first?: Question): RoundState {
  const seq = seqCounter++;
  roundState = {
    questions: buildRoundQuestions(seq, first),
    index: 0,
    answers: [],
    revealed: false,
    chosen: null,
    reveal: 0,
    screen: 'play',
    roundSeq: seq,
    newBest: false,
    fromFeed: Boolean(first),
  };
  return roundState;
}

/**
 * 详情页挂载时调用：
 * - 没有进行中的局：从 Feed 当前的诗开一局（Feed→详情接续）；详情冷启动则先到封面页（showCover=true）；
 * - 已有一局正在进行：保留进度；
 * - 上一局已结算：用 Feed 当前的诗开新一局。
 */
export function ensureRound(showCover: boolean): RoundState {
  if (roundState && roundState.screen === 'play') return roundState;
  const next = newRound(feed.view.question);
  if (showCover) next.screen = 'cover';
  return next;
}

/** 封面页「开始猜色」：开一局新题并进入第 1 题 */
export function startFromCover(): RoundState {
  return newRound(feed.view.question);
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
