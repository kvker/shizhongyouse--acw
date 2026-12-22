/// <reference path="../.dy/dy.d.ts" />
/**
 * 诗中有色 · 抖音小站入口（按互动内容容器规范 / 官方 Canvas 2D 参考模板改写）：
 *   - Feed 场景（scenes/feed.ts）与详情页场景（scenes/detail.ts）拆成两个文件；
 *     Feed 首屏上报后预加载详情分包，切到详情才挂载详情场景
 *   - 生命周期只用 dy.onLifecycleChange：注册时同步拿到当前场景，之后切页 / 切后台 / 回前台都走它
 *   - 布局按 dy.watchSafeArea 的快照（旧 SDK 回退 dy.getSafeArea + dy.onSafeAreaChange）：
 *     在 safeArea 里、避开 avoidAreas；没有快照时用保守留边
 *   - 同步初始化时先拿 dy.deferFeedReady() 的 ready，首个场景画出来、点按接好后调用它
 *   - 字体：随包字体 .ttf（400/600/700），用 FontFace 注册为 'ShiZhongSerif'（旧环境回退 dy.loadFont）
 */

import { pointerToCanvasUV } from '../pointer-coordinates.js';
import { createScene as createFeedScene } from './scenes/feed.js';
import { FONT_FAMILY, setFontFamily } from '../../src/ui/theme';
import type { Box, Scene, SceneApp } from './shared/host.js';

const ready = dy.deferFeedReady();

const TITLE = '诗中有色';
const W = 720;
const H = 1560;
const MIN_HIT = 88;
// 没有宿主快照时的保守留边（设计坐标，container.md「安全区」）
const FALLBACK: Box = { left: 56, top: 196, right: W * 0.8, bottom: H * 0.75 };

type SafeSnapshot = NonNullable<ReturnType<typeof dy.getSafeArea>>;

// ---------------- 画布和坐标 ----------------
const canvas = document.createElement('canvas');
document.body.appendChild(canvas);
const view = { dpr: 0, scale: 1, ox: 0, oy: 0 };

function applyCanvasSize(): boolean {
  const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
  const nextW = Math.max(1, Math.round(window.innerWidth * nextDpr));
  const nextH = Math.max(1, Math.round(window.innerHeight * nextDpr));
  if (view.dpr === nextDpr && canvas.width === nextW && canvas.height === nextH) return false;
  view.dpr = nextDpr;
  if (canvas.width !== nextW) canvas.width = nextW;
  if (canvas.height !== nextH) canvas.height = nextH;
  view.scale = Math.min(canvas.width / W, canvas.height / H);
  view.ox = (canvas.width - W * view.scale) / 2;
  view.oy = (canvas.height - H * view.scale) / 2;
  return true;
}

// 先确定主画布尺寸再取 2D 上下文，避免首屏重复重建底层 RenderBuffer。
applyCanvasSize();
const maybeCtx = canvas.getContext('2d');
if (!maybeCtx) throw new Error('当前环境不支持 Canvas 2D');
const ctx: CanvasRenderingContext2D = maybeCtx;

let snapshot: SafeSnapshot | null = typeof dy.getSafeArea === 'function' ? dy.getSafeArea() : null;
let box: Box | null = layoutBox();

// 逻辑像素（安全区快照）换成设计坐标 720×1560
function toDesign(x: number, y: number): { x: number; y: number } {
  return { x: (x * view.dpr - view.ox) / view.scale, y: (y * view.dpr - view.oy) / view.scale };
}

function pointerToDesign(e: PointerEvent): { x: number; y: number } | null {
  const point = pointerToCanvasUV(e, canvas);
  if (!point) return null;
  return { x: (point.x * canvas.width - view.ox) / view.scale, y: (point.y * canvas.height - view.oy) / view.scale };
}

function designRect(rect: { left: number; top: number; right: number; bottom: number }): Box {
  const a = toDesign(rect.left, rect.top);
  const b = toDesign(rect.right, rect.bottom);
  return { left: a.x, top: a.y, right: b.x, bottom: b.y };
}

function usable(rect: Box): boolean {
  return rect.right - rect.left >= MIN_HIT * 2 && rect.bottom - rect.top >= MIN_HIT * 3;
}

/** layoutBox 是能放按钮和文字的最大矩形：在 safeArea 里，避开每一块 avoidAreas；放不下时为 null */
function layoutBox(): Box | null {
  if (!snapshot) return { ...FALLBACK };
  const safe = designRect(snapshot.safeArea);
  let candidates: Box[] = [
    { left: Math.max(0, safe.left), top: Math.max(0, safe.top), right: Math.min(W, safe.right), bottom: Math.min(H, safe.bottom) },
  ];
  for (const raw of snapshot.avoidAreas ?? []) {
    const avoid = designRect(raw);
    candidates = candidates
      .flatMap((r) => {
        const left = Math.max(r.left, avoid.left);
        const top = Math.max(r.top, avoid.top);
        const right = Math.min(r.right, avoid.right);
        const bottom = Math.min(r.bottom, avoid.bottom);
        if (left >= right || top >= bottom) return [r];
        return [
          { left: r.left, top: r.top, right: left, bottom: r.bottom },
          { left: right, top: r.top, right: r.right, bottom: r.bottom },
          { left: r.left, top: r.top, right: r.right, bottom: top },
          { left: r.left, top: bottom, right: r.right, bottom: r.bottom },
        ];
      })
      .filter(usable);
  }
  if (candidates.length === 0) return null;
  return candidates.reduce((best, r) =>
    (r.right - r.left) * (r.bottom - r.top) > (best.right - best.left) * (best.bottom - best.top) ? r : best,
  );
}

// ---------------- 共享 app 对象（交给当前场景） ----------------
let lastVibrateAt = 0;

const app: SceneApp = {
  title: TITLE,
  W,
  H,
  canvas,
  get box() {
    return box;
  },
  startedInDetail: false,
  invalidate,
  applyDesignTransform(target) {
    target.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  },
  vibrate() {
    if (typeof dy.vibrateShort !== 'function') return;
    const now = performance.now();
    // 节流震动 IPC，避免高频连点塞满宿主队列
    if (now - lastVibrateAt < 70) return;
    lastVibrateAt = now;
    try {
      dy.vibrateShort({});
    } catch {
      // 震动失败不影响玩法
    }
  },
};

// ---------------- 场景按需加载和切换 ----------------
function loadDetailModule(): Promise<{ createScene: () => Scene }> {
  return import('./scenes/detail.js');
}

const loaded: Record<string, () => Scene> = { feed: createFeedScene };
let active: Scene | null = null;
let activeName = '';
let wanted = '';
let switching: Promise<void> | null = null;
let loadFailed = false;
let readyCalled = false;
let detailPreloaded = false;
let paused = true;
let last = 0;
let frameId: number | null = null;

function prefetchDetailIfFeed(): void {
  if (detailPreloaded || paused || activeName !== 'feed' || wanted !== 'feed') return;
  detailPreloaded = true;
  loadDetailModule().catch((err: unknown) => {
    detailPreloaded = false;
    console.warn('[scene] 详情分包预加载失败', err);
  });
}

function render(): void {
  if (paused) return;
  if (active) {
    active.render(ctx);
  } else {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#ead9bd';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  if (wanted !== 'detail' || activeName === wanted || !box) return;
  app.applyDesignTransform(ctx);
  ctx.fillStyle = '#ead9bd';
  ctx.fillRect(box.left, box.bottom - MIN_HIT, box.right - box.left, MIN_HIT);
  ctx.fillStyle = '#2b2118';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '28px sans-serif';
  ctx.fillText(loadFailed ? '详情加载失败，点此重试' : '正在加载详情…', (box.left + box.right) / 2, box.bottom - MIN_HIT / 2);
}

// 首个场景画出来、点按接好、有地方放按钮时调用 ready，只调一次
function markReady(): void {
  if (readyCalled || paused || !active || activeName !== wanted || !box) return;
  readyCalled = true;
  ready();
  setTimeout(() => {
    prefetchDetailIfFeed();
    void loadFonts();
  }, 0);
}

// switchScene 切到 name：加载中又来了切换时，加载完再切到最后要的那个
function switchScene(name: string): void {
  if (name !== wanted) {
    active?.cancelPress?.();
    loadFailed = false;
    invalidate();
  }
  wanted = name;
  if (switching || name === activeName || loadFailed) return;
  if (loaded[name]) {
    if (active) active.unmount();
    active = loaded[name]();
    activeName = name;
    active.mount(app);
    render();
    markReady();
    invalidate();
    return;
  }
  switching = loadDetailModule()
    .then((mod) => {
      loaded[name] = mod.createScene;
    })
    .catch((err: unknown) => {
      console.warn('[scene] 加载失败', name, err);
      if (wanted === name) {
        loadFailed = true;
        invalidate();
      }
    })
    .then(() => {
      switching = null;
      switchScene(wanted);
    });
}

function relayout(sizeChanged: boolean): void {
  const nextBox = layoutBox();
  const sameBox =
    nextBox === box ||
    (!!nextBox &&
      !!box &&
      nextBox.left === box.left &&
      nextBox.top === box.top &&
      nextBox.right === box.right &&
      nextBox.bottom === box.bottom);
  if (!sizeChanged && sameBox) return;
  box = nextBox;
  if (active && typeof active.onLayout === 'function') active.onLayout(sizeChanged);
  render();
  markReady();
}

function resize(): void {
  const sizeChanged = applyCanvasSize();
  snapshot = typeof dy.getSafeArea === 'function' ? dy.getSafeArea() : snapshot;
  relayout(sizeChanged);
}

// ---------------- 输入：只交给当前场景 ----------------
(['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const).forEach((type) => {
  canvas.addEventListener(type, (ev: Event) => {
    const e = ev as PointerEvent;
    const point = pointerToDesign(e);
    if (paused || !point) return;
    if (
      loadFailed &&
      wanted === 'detail' &&
      box &&
      type === 'pointerup' &&
      point.x >= box.left &&
      point.x <= box.right &&
      point.y >= box.bottom - MIN_HIT &&
      point.y <= box.bottom
    ) {
      loadFailed = false;
      switchScene(wanted);
      invalidate();
    } else if (active && activeName === wanted) {
      active.onPointer(type, point, e);
      // 场景在静止态（update 返回 false）停掉 RAF 后，非 move 输入保底唤醒一次重绘
      if (type !== 'pointermove') invalidate();
    }
  });
});
window.addEventListener('resize', resize);

function onSafeArea(next: SafeSnapshot | null): void {
  snapshot = next ?? (typeof dy.getSafeArea === 'function' ? dy.getSafeArea() : null);
  relayout(applyCanvasSize());
}

// 优先 watchSafeArea（同步收到初始快照并订阅变化）；旧 SDK 回退 onSafeAreaChange + getSafeArea
if (typeof dy.watchSafeArea === 'function') {
  dy.watchSafeArea((value) => onSafeArea(value));
} else if (typeof dy.onSafeAreaChange === 'function') {
  dy.onSafeAreaChange((value) => onSafeArea(value));
}

function invalidate(): void {
  if (paused || frameId !== null) return;
  last = performance.now();
  frameId = requestAnimationFrame(frame);
}

function frame(now: number): void {
  frameId = null;
  if (paused) return;
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  // update 返回 false 时场景已静止，等下一次输入或状态变化再画。
  const animating = active?.update ? active.update(dt) !== false : false;
  render();
  markReady();
  if (animating && frameId === null) frameId = requestAnimationFrame(frame);
}

// ---------------- 字体（随包 .ttf 子集） ----------------
const FONT_FILES: Array<[number, string]> = [
  [400, 'fonts/shizhongyouse-serif-400.ttf'],
  [600, 'fonts/shizhongyouse-serif-600.ttf'],
  [700, 'fonts/shizhongyouse-serif-700.ttf'],
];

async function loadFonts(): Promise<void> {
  let loadedAny = false;
  if (typeof FontFace === 'function' && document.fonts) {
    for (const [weight, path] of FONT_FILES) {
      try {
        const face = new FontFace(FONT_FAMILY, 'url(' + path + ')', { weight: String(weight), style: 'normal' });
        const loaded = await face.load();
        document.fonts.add(loaded);
        loadedAny = true;
      } catch (err) {
        console.warn('[font] FontFace 加载失败', path, err);
      }
    }
  }
  if (!loadedAny && typeof dy.loadFont === 'function') {
    try {
      const family = dy.loadFont('fonts/shizhongyouse-serif-600.ttf');
      if (family) {
        setFontFamily(JSON.stringify(family));
        loadedAny = true;
      }
    } catch (err) {
      console.warn('[font] dy.loadFont 失败', err);
    }
  }
  if (loadedAny) invalidate();
}

// ---------------- 启动 ----------------
if (typeof dy.setPreferredFramesPerSecond === 'function') dy.setPreferredFramesPerSecond(60);
let firstLifecycle = true;
dy.onLifecycleChange((state) => {
  if (firstLifecycle) {
    firstLifecycle = false;
    // 详情冷启动：初始场景就是 detail（不经过 Feed）
    app.startedInDetail = state.scene === 'detail';
  }
  paused = !state.visible;
  if (paused) {
    active?.cancelPress?.();
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    return;
  }
  switchScene(state.scene ?? 'feed');
  if (readyCalled && state.type === 'show') setTimeout(prefetchDetailIfFeed, 0);
  // 回到前台 / 切页后重新启动帧循环（切后台时上面已取消 RAF）
  if (frameId === null) {
    last = performance.now();
    frameId = requestAnimationFrame(frame);
  }
});
