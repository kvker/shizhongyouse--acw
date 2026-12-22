#!/usr/bin/env node
/**
 * 「诗中有色」题库生成脚本（可复现）。
 *
 * 输入：background/zhongguose.union.json（只取 source == "guohao-384"）
 * 输出：
 *   src/data/colors.poem.json   全量 384 色题库
 *   src/data/v1.questions.json  首版精选题目（手写 clue，见 scripts/curated.mjs）
 *
 * 字段白名单：id name hex rgb 节气 poem author poemSource difficulty clue distractors
 * 绝不读取/输出 渊源.书籍释义、渊源.书页。
 *
 * 用法：node scripts/build-bank.mjs           生成数据
 *       node scripts/build-bank.mjs --analyze 只打印分析
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CURATED } from './curated.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SOURCE = path.resolve(ROOT, '../../background/zhongguose.union.json');
const OUT_DIR = path.resolve(ROOT, 'src/data');

// ---------- 常量 ----------

/** 0.1 版本中用于界面的颜色字集合（难度=入门 的第二个判据） */
export const COLOR_CHARS = '红绿青碧翠黄白黑蓝紫朱丹赤绛绯缃赭黛靛葱素玄粉';
export const DIFFICULTY = { EASY: '入门', HARD: '进阶' };

/** 干扰项阈值（CIEDE2000，D65） */
export const THRESHOLDS = {
  minTargetDistractor: 16, // 正确答案与任一干扰项的最小色差
  maxTargetDistractor: 46, // 同色系内不至于脱离色系
  minPairwise: 12, // 四个色块两两最小色差
  ideal: 26, // 优先挑选接近该色差的干扰项
  relaxMin: 10,
  relaxPair: 8,
};

// ---------- 颜色换算：sRGB -> CIELAB (D65) / CIEDE2000 ----------

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function srgbToLinear(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

export function rgbToLab(rgb) {
  const [r, g, b] = rgb.map(srgbToLinear);
  const x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047;
  const y = r * 0.2126729 + g * 0.7151522 + b * 0.072175 + 0;
  const z = (r * 0.0193339 + g * 0.119192 + b * 0.9503041) / 1.08883;
  const f = (t) => (t > 0.008856451679035631 ? Math.cbrt(t) : t / 0.12841854934601665 + 4 / 29);
  const fx = f(x), fy = f(y), fz = f(z);
  return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

export function ciede2000(lab1, lab2) {
  const { L: L1, a: a1, b: b1 } = lab1;
  const { L: L2, a: a2, b: b2 } = lab2;
  const rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2);
  const Cbar = (C1 + C2) / 2;
  const Cbar7 = Cbar ** 7;
  const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + 25 ** 7)));
  const a1p = (1 + G) * a1, a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const hp = (a, b) => {
    if (a === 0 && b === 0) return 0;
    const h = Math.atan2(b, a) / rad;
    return h >= 0 ? h : h + 360;
  };
  const h1p = hp(a1p, b1), h2p = hp(a2p, b2);
  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp;
  if (C1p * C2p === 0) dhp = 0;
  else if (Math.abs(h2p - h1p) <= 180) dhp = h2p - h1p;
  else if (h2p - h1p > 180) dhp = h2p - h1p - 360;
  else dhp = h2p - h1p + 360;
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * rad);
  const Lbarp = (L1 + L2) / 2;
  const Cbarp = (C1p + C2p) / 2;
  let hbarp;
  if (C1p * C2p === 0) hbarp = h1p + h2p;
  else if (Math.abs(h1p - h2p) <= 180) hbarp = (h1p + h2p) / 2;
  else if (h1p + h2p < 360) hbarp = (h1p + h2p + 360) / 2;
  else hbarp = (h1p + h2p - 360) / 2;
  const T =
    1 -
    0.17 * Math.cos((hbarp - 30) * rad) +
    0.24 * Math.cos(2 * hbarp * rad) +
    0.32 * Math.cos((3 * hbarp + 6) * rad) -
    0.2 * Math.cos((4 * hbarp - 63) * rad);
  const dTheta = 30 * Math.exp(-(((hbarp - 275) / 25) ** 2));
  const Cbarp7 = Cbarp ** 7;
  const RC = 2 * Math.sqrt(Cbarp7 / (Cbarp7 + 25 ** 7));
  const L50 = (Lbarp - 50) ** 2;
  const SL = 1 + (0.015 * L50) / Math.sqrt(20 + L50);
  const SC = 1 + 0.045 * Cbarp;
  const SH = 1 + 0.015 * Cbarp * T;
  const RT = -Math.sin(2 * dTheta * rad) * RC;
  return Math.sqrt(
    (dLp / SL) ** 2 + (dCp / SC) ** 2 + (dHp / SH) ** 2 + RT * (dCp / SC) * (dHp / SH),
  );
}

// ---------- 色系与文字提示 ----------

/**
 * 按 CIELAB 色相/彩度给出 8 个色系（用于“同色系”约束与自动 clue）。
 * 传统色里“青”横跨青绿到蓝、“紫”横跨蓝紫到品红，这里把邻近色相合并成足够大的色系，
 * 保证每个颜色都能在同色系里找到 3 个无标记的干扰项。
 */
export function familyOf(lab) {
  const C = Math.hypot(lab.a, lab.b);
  if (C < 12) return { key: 'neutral', label: '黑白灰' };
  let h = Math.atan2(lab.b, lab.a) / (Math.PI / 180);
  if (h < 0) h += 360;
  // 注意：CIELAB 色相角（D65）与 HSL 不同：红≈40°、橙≈60°、黄≈103°、绿≈136°、青≈196°、蓝≈306°、品红≈328°
  if (h >= 345 || h < 45) return { key: 'red', label: '红' };
  if (h < 80) return { key: 'orange', label: '橙棕' };
  if (h < 115) return { key: 'yellow', label: '黄' };
  
  if (h < 195) return { key: 'green', label: '绿' };
  if (h < 305) return { key: 'cyanBlue', label: '青蓝' };
  return { key: 'purple', label: '紫' };
}

/** 全量题目的自动 clue（自写模板：节气 + 色系 + 明度/浓淡），不含色名 */
export function autoClue(lab, jieqi) {
  const C = Math.hypot(lab.a, lab.b);
  const { label } = familyOf(lab);
  let tone;
  if (C < 12) {
    if (lab.L >= 88) tone = '近白';
    else if (lab.L >= 70) tone = '浅灰';
    else if (lab.L >= 45) tone = '中灰';
    else if (lab.L >= 25) tone = '深灰';
    else tone = '近墨黑';
    return `${jieqi}时节的${tone}色，低饱和的中性色`;
  }
  if (lab.L >= 82) tone = C >= 40 ? '明快浅' : '柔浅';
  else if (lab.L >= 65) tone = C >= 45 ? '明亮' : '柔和';
  else if (lab.L >= 45) tone = C >= 45 ? '饱满' : '沉稳';
  else if (lab.L >= 28) tone = '深';
  else tone = '浓重暗';
  const sep = label === '橙棕' || label === '蓝紫' ? '' : '';
  return `${jieqi}时节的${tone}${label}${sep}调`;
}

// ---------- 题目难度 ----------

export function difficultyOf(poem, name) {
  if (poem.includes(name)) return DIFFICULTY.EASY;
  if ([...poem].some((ch) => COLOR_CHARS.includes(ch))) return DIFFICULTY.EASY;
  return DIFFICULTY.HARD;
}

export function stripPoem(poem) {
  return [...poem].filter((ch) => /\p{Script=Han}/u.test(ch));
}

// ---------- 读取与白名单映射 ----------

/** 显式白名单：只读取需要的字段，书籍释义/书页从不进入内存中的题目对象 */
export function loadSource(sourcePath = SOURCE) {
  const raw = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
  const colors = raw.colors.filter((c) => c.source === 'guohao-384');
  const bank = colors.map((c) => {
    const poem = String(c.渊源?.诗词 ?? '').trim();
    const hex = String(c.hex).toUpperCase();
    const show = {
      id: c.id,
      name: c.name,
      hex,
      rgb: [Number(c.rgb[0]), Number(c.rgb[1]), Number(c.rgb[2])],
      节气: c.节气,
      poem,
      author: String(c.渊源?.作者 ?? '').trim(),
      poemSource: String(c.渊源?.诗词出处 ?? '').trim(),
      flagged: Array.isArray(c.渊源?.数据标记) && c.渊源.数据标记.length > 0,
      // 标记仅为“RGB/CMYK 读法差异”的色，色名本身可靠，可作干扰项兜底
      benignFlag:
        Array.isArray(c.渊源?.数据标记) &&
        c.渊源.数据标记.length > 0 &&
        c.渊源.数据标记.every((f) => /^(RGB|CMYK)/.test(String(f))),
    };
    show.lab = rgbToLab(show.rgb);
    show.family = familyOf(show.lab);
    show.difficulty = difficultyOf(poem, show.name);
    show.strippedLen = stripPoem(poem).length;
    return show;
  });
  return bank;
}

// ---------- 干扰项选择 ----------

function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function namesConflict(a, b) {
  return a === b || a.includes(b) || b.includes(a);
}

/**
 * 为一道题挑选 3 个干扰项（同色系、肉眼可辨、不与诗句或正确答案撞名）。
 * 只在“无数据标记”的池子里挑；确定性（按 id 做种子）。
 * 返回 { names: string[], minD: number, minPair: number, relaxed: boolean }
 */
export function pickDistractors(target, pool) {
  const rd = mulberry32(hashString(target.id));
  const dTarget = new Map();
  for (const p of pool) {
    if (p.id === target.id) continue;
    if (p.family.key !== target.family.key) continue;
    if (namesConflict(target.name, p.name)) continue;
    if (target.poem.includes(p.name)) continue;
    if (p.poem.includes(target.name)) continue;
    dTarget.set(p.id, ciede2000(target.lab, p.lab));
  }
  // 穷举三元组：优先让四块之间“两两最小色差”尽量大（肉眼可辨），其次让各干扰项与答案的色差接近理想值。
  // 色块两两之间还要求颜色可区分（ΔE 下限）且名称/诗句不互相撞名。
  // 先只用无数据标记的色；个别小色系不够时才放宽色差/补充带标记的色。
  const tiers = [
    { min: THRESHOLDS.minTargetDistractor, max: THRESHOLDS.maxTargetDistractor, hard: THRESHOLDS.minPairwise, flagged: false },
    { min: THRESHOLDS.minTargetDistractor, max: THRESHOLDS.maxTargetDistractor, hard: THRESHOLDS.minPairwise, flagged: true },
    { min: THRESHOLDS.minTargetDistractor, max: THRESHOLDS.maxTargetDistractor, hard: THRESHOLDS.relaxPair, flagged: false },
    { min: THRESHOLDS.relaxMin, max: THRESHOLDS.maxTargetDistractor, hard: THRESHOLDS.relaxPair, flagged: false },
    { min: THRESHOLDS.relaxMin, max: THRESHOLDS.maxTargetDistractor, hard: THRESHOLDS.relaxPair, flagged: true },
    { min: THRESHOLDS.relaxMin, max: 70, hard: 5, flagged: true },
  ];
  for (let t = 0; t < tiers.length; t++) {
    const { min, max, hard, flagged } = tiers[t];
    const cands = pool
      .filter((p) => {
        if (!flagged && p.flagged) return false;
        if (flagged && p.flagged && !p.benignFlag) return false;
        const d = dTarget.get(p.id);
        return d !== undefined && d >= min && d <= max;
      })
      .map((p) => ({ p, d: dTarget.get(p.id), flagged: p.flagged }));
    // 候选按种子做稳定打散，避免总是挑到排在前面的色
    const jitter = new Map(cands.map((c) => [c.p.id, (rd() - 0.5) * 1.5]));
    const pairCache = new Map();
    const pairOf = (a, b) => {
      const k = a.p.id < b.p.id ? `${a.p.id}|${b.p.id}` : `${b.p.id}|${a.p.id}`;
      if (!pairCache.has(k)) pairCache.set(k, ciede2000(a.p.lab, b.p.lab));
      return pairCache.get(k);
    };
    let best = null;
    for (let i = 0; i < cands.length; i++) {
      const a = cands[i];
      for (let j = i + 1; j < cands.length; j++) {
        const b = cands[j];
        if (namesConflict(a.p.name, b.p.name) || a.p.poem.includes(b.p.name) || b.p.poem.includes(a.p.name)) continue;
        const dab = pairOf(a, b);
        if (dab < hard) continue;
        for (let k = j + 1; k < cands.length; k++) {
          const c = cands[k];
          if (namesConflict(a.p.name, c.p.name) || namesConflict(b.p.name, c.p.name)) continue;
          if (a.p.poem.includes(c.p.name) || c.p.poem.includes(a.p.name)) continue;
          if (b.p.poem.includes(c.p.name) || c.p.poem.includes(b.p.name)) continue;
          const dac = pairOf(a, c);
          const dbc = pairOf(b, c);
          const minPair = Math.min(dab, dac, dbc);
          if (minPair < hard) continue;
          const idealDev = (Math.abs(a.d - THRESHOLDS.ideal) + Math.abs(b.d - THRESHOLDS.ideal) + Math.abs(c.d - THRESHOLDS.ideal)) / 3;
          const jit = (jitter.get(a.p.id) ?? 0) + (jitter.get(b.p.id) ?? 0) + (jitter.get(c.p.id) ?? 0);
          // 主目标：两两色差（封顶 18 后不再加分）；次目标：接近理想色差；再按种子抖动
          const score = Math.min(minPair, 18) * 10 - idealDev * 0.6 + jit * 0.05;
          if (!best || score > best.score) {
            best = {
              score,
              chosen: [a, b, c],
              names: [a.p.name, b.p.name, c.p.name],
              minD: Math.min(a.d, b.d, c.d),
              minPair,
              relaxed: t > 0 || minPair < THRESHOLDS.minPairwise,
              usedFlagged: [a, b, c].some((x) => x.p.flagged),
            };
          }
        }
      }
    }
    if (best) return best;
  }
  return { names: [], minD: 0, minPair: 0, relaxed: true };
}

// ---------- 主流程 ----------

export function buildBank(sourcePath = SOURCE, curated = CURATED) {
  const bank = loadSource(sourcePath);
  const pool = bank.map((c) => ({ ...c }));
  const byName = new Map(pool.map((c) => [c.name, c]));
  const curatedIds = new Set(curated.map((c) => c.id));

  // 校验精选配置
  for (const c of curated) {
    const t = bank.find((b) => b.id === c.id);
    if (!t) throw new Error(`curated id 不存在: ${c.id}`);
    if (t.flagged) throw new Error(`curated 不能带数据标记: ${c.id} ${t.name}`);
    if (t.strippedLen > 20) throw new Error(`curated 诗句超过 20 字: ${c.id} ${t.name} (${t.strippedLen})`);
    if (!c.clue || !c.clue.trim()) throw new Error(`curated 缺 clue: ${c.id}`);
  }

  const entries = [];
  for (const t of pool) {
    const pick = pickDistractors(t, pool);
    if (pick.names.length !== 3) throw new Error(`干扰项不足: ${t.id} ${t.name} (${t.family.key})`);
    const cur = curated.find((c) => c.id === t.id);
    const clue = cur ? cur.clue.trim() : autoClue(t.lab, t.节气);
    entries.push({
      id: t.id,
      name: t.name,
      hex: t.hex,
      rgb: t.rgb,
      节气: t.节气,
      poem: t.poem,
      author: t.author,
      poemSource: t.poemSource,
      difficulty: t.difficulty,
      clue,
      distractors: pick.names,
      // 以下仅用于构建期统计，写出时剔除
      _meta: { family: t.family, minD: +pick.minD.toFixed(1), minPair: +pick.minPair.toFixed(1), relaxed: pick.relaxed, usedFlagged: !!pick.usedFlagged, flagged: t.flagged, strippedLen: t.strippedLen },
    });
  }
  const curatedEntries = curated.map((c) => {
    const e = entries.find((x) => x.id === c.id);
    return { ...e };
  });
  void curatedIds;
  void byName;
  return { entries, curatedEntries };
}

function stripMeta(arr) {
  return arr.map(({ _meta, ...rest }) => rest);
}

function main() {
  const analyze = process.argv.includes('--analyze');
  const { entries, curatedEntries } = buildBank();
  const relaxed = entries.filter((e) => e._meta.relaxed);
  const famCount = {};
  for (const e of entries) famCount[e._meta.family.label] = (famCount[e._meta.family.label] || 0) + 1;
  console.log(`bank=${entries.length} curated=${curatedEntries.length} relaxed=${relaxed.length}`);
  console.log('families:', JSON.stringify(famCount));
  console.log('difficulty:', JSON.stringify(entries.reduce((a, e) => ((a[e.difficulty] = (a[e.difficulty] || 0) + 1), a), {})));
  const minDs = entries.map((e) => e._meta.minD);
  console.log('min target-distractor ΔE:', Math.min(...minDs), 'median', minDs.sort((a, b) => a - b)[Math.floor(minDs.length / 2)]);
  if (relaxed.length) console.log('relaxed:', relaxed.map((e) => `${e.id} ${e.name} ${e._meta.family.key} minD=${e._meta.minD} pair=${e._meta.minPair}`).join('\n  '));
  if (analyze) return;
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, 'colors.poem.json'), JSON.stringify(stripMeta(entries), null, 2) + '\n');
  fs.writeFileSync(path.join(OUT_DIR, 'v1.questions.json'), JSON.stringify(stripMeta(curatedEntries), null, 2) + '\n');
  console.log('written to', OUT_DIR);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
