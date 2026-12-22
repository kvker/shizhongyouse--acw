/**
 * 本地存档：最高分与已见色卡。
 * 只用 localStorage（按草案不做云存档）；存储层做异常封装：
 * localStorage 不可用、被禁用或读写抛错时，自动降级为内存态（本次会话内有效），不弹错、不影响继续玩。
 */

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export const STORAGE_KEY = 'shizhongyouse.progress.v1';

export interface Progress {
  /** 本地最高分（猜中题数） */
  bestScore: number;
  /** 最高分那一局的题数（固定 5） */
  bestTotal: number;
  /** 已见色卡（题目 id，去重） */
  seen: string[];
  /** 已游玩局数 */
  rounds: number;
}

export function emptyProgress(): Progress {
  return { bestScore: 0, bestTotal: 0, seen: [], rounds: 0 };
}

export interface SafeStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  /** persistent = 已写进 localStorage；memory = 已降级为本次会话内存态 */
  readonly mode: 'persistent' | 'memory';
}

/**
 * 包装任意存储：
 * - @param probe 返回底层存储；返回 null 或抛错都视为不可用（自动用内存）。
 * - get / set 内部全部 try/catch；任何一次抛错都会切到内存态并继续工作。
 */
export function createSafeStore(probe: () => KeyValueStorage | null | undefined): SafeStore {
  const memory = new Map<string, string>();
  let backend: KeyValueStorage | null = null;
  let degraded = false;
  try {
    const candidate = probe();
    if (candidate) {
      // 读写探针：有些环境 localStorage 存在但一写就抛 QuotaExceeded / SecurityError
      const probeKey = `${STORAGE_KEY}.__probe__`;
      candidate.setItem(probeKey, '1');
      candidate.getItem(probeKey);
      candidate.removeItem?.(probeKey);
      backend = candidate;
    }
  } catch {
    backend = null;
  }

  return {
    get mode() {
      return degraded || !backend ? 'memory' : 'persistent';
    },
    get(key: string): string | null {
      if (!degraded && backend) {
        try {
          const v = backend.getItem(key);
          if (v !== null && v !== undefined) return v;
        } catch {
          degraded = true;
        }
      }
      return memory.has(key) ? memory.get(key)! : null;
    },
    set(key: string, value: string): void {
      memory.set(key, value);
      if (!degraded && backend) {
        try {
          backend.setItem(key, value);
        } catch {
          degraded = true;
        }
      }
    },
  };
}

/** 默认存储：浏览器 localStorage；不可用（SSR、隐私模式、被禁用）则内存态。 */
export function createBrowserStore(): SafeStore {
  return createSafeStore(() => {
    if (typeof globalThis === 'undefined') return null;
    const ls = (globalThis as { localStorage?: KeyValueStorage }).localStorage;
    return ls ?? null;
  });
}

export function parseProgress(raw: string | null): Progress {
  const base = emptyProgress();
  if (!raw) return base;
  try {
    const data = JSON.parse(raw) as Partial<Progress> | null;
    if (!data || typeof data !== 'object') return base;
    const bestScore = Number.isFinite(data.bestScore) ? Math.max(0, Math.floor(Number(data.bestScore))) : 0;
    const bestTotal = Number.isFinite(data.bestTotal) ? Math.max(0, Math.floor(Number(data.bestTotal))) : 0;
    const rounds = Number.isFinite(data.rounds) ? Math.max(0, Math.floor(Number(data.rounds))) : 0;
    const seen = Array.isArray(data.seen) ? [...new Set(data.seen.filter((x): x is string => typeof x === 'string'))] : [];
    return { bestScore, bestTotal, seen, rounds };
  } catch {
    return base;
  }
}

export function loadProgress(store: SafeStore): Progress {
  return parseProgress(store.get(STORAGE_KEY));
}

export function saveProgress(store: SafeStore, progress: Progress): void {
  try {
    store.set(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // 任何意外都不影响继续玩
  }
}

/** 记一局：更新最高分、合并已见色卡、局数 +1。返回新对象。 */
export function recordRound(progress: Progress, score: number, total: number, seenIds: readonly string[]): Progress {
  const best = score > progress.bestScore || progress.bestTotal === 0 ? { bestScore: score, bestTotal: total } : { bestScore: progress.bestScore, bestTotal: progress.bestTotal };
  return {
    bestScore: best.bestScore,
    bestTotal: best.bestTotal,
    seen: [...new Set([...progress.seen, ...seenIds])],
    rounds: progress.rounds + 1,
  };
}
