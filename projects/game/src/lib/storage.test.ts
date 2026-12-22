import { describe, expect, it } from 'vitest';
import {
  STORAGE_KEY,
  createSafeStore,
  emptyProgress,
  loadProgress,
  parseProgress,
  recordRound,
  saveProgress,
  type KeyValueStorage,
} from './storage';

function memoryBackend(initial: Record<string, string> = {}): KeyValueStorage & { data: Record<string, string> } {
  const data: Record<string, string> = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = v;
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

describe('存档存储层异常降级', () => {
  it('正常情况下读写 localStorage（persistent）', () => {
    const backend = memoryBackend();
    const store = createSafeStore(() => backend);
    expect(store.mode).toBe('persistent');
    store.set('k', 'v');
    expect(store.get('k')).toBe('v');
    expect(backend.data.k).toBe('v');
  });

  it('底层存储不存在（null）时降级为内存态，读写仍可用', () => {
    const store = createSafeStore(() => null);
    expect(store.mode).toBe('memory');
    store.set('k', 'v');
    expect(store.get('k')).toBe('v');
  });

  it('getItem 抛错（如隐私模式）时降级为内存态，不抛出', () => {
    const broken: KeyValueStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {},
    };
    const store = createSafeStore(() => broken);
    expect(store.mode).toBe('memory');
    expect(store.get(STORAGE_KEY)).toBeNull();
    store.set(STORAGE_KEY, 'x');
    expect(store.get(STORAGE_KEY)).toBe('x');
  });

  it('setItem 抛错（如配额已满）时游戏内仍保留内存值，不抛出', () => {
    let failWrites = true;
    const backend: KeyValueStorage = {
      getItem: () => null,
      setItem: () => {
        if (failWrites) throw new Error('QuotaExceededError');
      },
    };
    const store = createSafeStore(() => backend);
    // 探针阶段就会写失败 → 直接内存态
    expect(store.mode).toBe('memory');
    failWrites = false;
    store.set('a', '1');
    expect(store.get('a')).toBe('1');
  });

  it('运行中途 setItem 抛错也会切到内存态并继续可读', () => {
    let fail = false;
    const data: Record<string, string> = {};
    const backend: KeyValueStorage = {
      getItem: (k) => (k in data ? data[k] : null),
      setItem: (k, v) => {
        if (fail) throw new Error('QuotaExceededError');
        data[k] = v;
      },
      removeItem: (k) => {
        delete data[k];
      },
    };
    const store = createSafeStore(() => backend);
    expect(store.mode).toBe('persistent');
    store.set('a', '1');
    fail = true;
    expect(() => store.set('a', '2')).not.toThrow();
    expect(store.mode).toBe('memory');
    expect(store.get('a')).toBe('2');
    fail = false;
    expect(() => store.set('a', '3')).not.toThrow();
    expect(store.get('a')).toBe('3');
  });

  it('probe 本身抛错时降级为内存态', () => {
    const store = createSafeStore(() => {
      throw new Error('blocked');
    });
    expect(store.mode).toBe('memory');
    store.set('x', 'y');
    expect(store.get('x')).toBe('y');
  });
});

describe('进度读写', () => {
  it('损坏的 JSON 或缺失字段回退到默认值', () => {
    expect(parseProgress(null)).toEqual(emptyProgress());
    expect(parseProgress('not json')).toEqual(emptyProgress());
    expect(parseProgress('{"bestScore":"x","seen":"oops"}')).toEqual(emptyProgress());
    expect(parseProgress('{"bestScore":3,"bestTotal":5,"seen":["gh-001","gh-001",1],"rounds":2}')).toEqual({
      bestScore: 3,
      bestTotal: 5,
      seen: ['gh-001'],
      rounds: 2,
    });
  });

  it('recordRound 更新最高分、合并已见色卡、局数 +1', () => {
    let p = emptyProgress();
    p = recordRound(p, 3, 5, ['a', 'b', 'c', 'd', 'e']);
    expect(p).toEqual({ bestScore: 3, bestTotal: 5, seen: ['a', 'b', 'c', 'd', 'e'], rounds: 1 });
    p = recordRound(p, 2, 5, ['c', 'f']);
    expect(p.bestScore).toBe(3);
    expect(p.seen).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(p.rounds).toBe(2);
    p = recordRound(p, 5, 5, ['g']);
    expect(p.bestScore).toBe(5);
    expect(p.rounds).toBe(3);
  });

  it('saveProgress + loadProgress 往返一致；内存态也能读回', () => {
    const store = createSafeStore(() => null);
    const progress = recordRound(emptyProgress(), 4, 5, ['gh-001']);
    saveProgress(store, progress);
    expect(loadProgress(store)).toEqual(progress);
  });
});
