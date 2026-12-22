import { createScene } from "./scenes/feed.js";
import { A as FONT_FAMILY, M as setFontFamily } from "./chunks/session-BNo-XCiW.js";
// douyin/pointer-coordinates.js
function pointerToCanvasUV(event, canvas) {
	const rect = canvas.getBoundingClientRect();
	if (rect.width > 0 && rect.height > 0 && Number.isFinite(event.clientX) && Number.isFinite(event.clientY)) return {
		x: (event.clientX - rect.left) / rect.width,
		y: (event.clientY - rect.top) / rect.height
	};
	return null;
}
// \0vite/preload-helper.js
var scriptRel = /* @__PURE__ */ (function detectScriptRel() {
	const relList = typeof document !== "undefined" && document.createElement("link").relList;
	return relList && relList.supports && relList.supports("modulepreload") ? "modulepreload" : "preload";
})();
var assetsURL = function(dep, importerUrl) {
	return new URL(dep, importerUrl).href;
};
var seen = {};
var failedCssLinks = {};
var isCssPreloadUrl = function isCssPreloadUrl(url) {
	return url.pathname.endsWith(".css");
};
var preloadOnce = function preloadOnce(seen, href, preload) {
	if (href in seen) return seen[href];
	const promise = preload();
	if (!promise) {
		seen[href] = void 0;
		return;
	}
	const preloadPromise = promise.then(() => {
		seen[href] = void 0;
	}, (err) => {
		delete seen[href];
		throw err;
	});
	seen[href] = preloadPromise;
	return preloadPromise;
};
var __vitePreload = function preload(baseModule, deps, importerUrl) {
	let promise = Promise.resolve();
	if (deps && deps.length > 0) {
		let preloadedHrefs;
		const cspNonceMeta = document.querySelector("meta[property=csp-nonce]");
		const cspNonce = cspNonceMeta?.nonce || cspNonceMeta?.getAttribute("nonce");
		function allSettled(promises) {
			return Promise.all(promises.map((p) => Promise.resolve(p).then((value) => ({
				status: "fulfilled",
				value
			}), (reason) => ({
				status: "rejected",
				reason
			}))));
		}
		function importMetaResolve(specifier) {
			if (import.meta.resolve) return new URL(import.meta.resolve(specifier));
			return new URL(
				specifier,
				/** #__KEEP__ */
				import.meta.url
			);
		}
		promise = allSettled(deps.map((depString) => {
			depString = assetsURL(depString, importerUrl);
			const dep = importMetaResolve(depString);
			const isCss = isCssPreloadUrl(dep);
			return preloadOnce(seen, dep.href, () => {
				if (preloadedHrefs === void 0) {
					preloadedHrefs = {
						all: /* @__PURE__ */ new Set(),
						styles: /* @__PURE__ */ new Set()
					};
					const links = document.getElementsByTagName("link");
					for (let i = links.length - 1; i >= 0; i--) {
						const link = links[i];
						preloadedHrefs.all.add(link.href);
						if (link.rel === "stylesheet") preloadedHrefs.styles.add(link.href);
					}
				}
				const preloadedHrefSet = isCss ? preloadedHrefs.styles : preloadedHrefs.all;
				const failedCssLink = isCss ? failedCssLinks[dep.href] : void 0;
				if (!failedCssLink && preloadedHrefSet.has(dep.href)) return;
				const link = document.createElement("link");
				link.rel = isCss ? "stylesheet" : scriptRel;
				if (!isCss) link.as = "script";
				link.crossOrigin = "";
				link.href = dep.href;
				if (cspNonce) link.setAttribute("nonce", cspNonce);
				if (failedCssLink) delete failedCssLinks[dep.href];
				if (failedCssLink?.isConnected) failedCssLink.replaceWith(link);
				else document.head.appendChild(link);
				if (isCss) return new Promise((res, rej) => {
					const handleSettle = (e) => {
						link.removeEventListener("load", handleSettle);
						link.removeEventListener("error", handleSettle);
						if (e.type === "error") {
							failedCssLinks[dep.href] = link;
							rej(/* @__PURE__ */ new Error(`Unable to preload CSS for ${dep}`));
						} else res(e);
					};
					link.addEventListener("load", handleSettle);
					link.addEventListener("error", handleSettle);
				});
			});
		}).filter((p) => p !== void 0));
	}
	function handlePreloadError(err) {
		const e = new Event("vite:preloadError", { cancelable: true });
		e.payload = err;
		window.dispatchEvent(e);
		if (!e.defaultPrevented) throw err;
	}
	return promise.then((res) => {
		for (const item of res || []) {
			if (item.status !== "rejected") continue;
			handlePreloadError(item.reason);
		}
		return baseModule().catch(handlePreloadError);
	});
};
// douyin/src/main.ts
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
var ready = dy.deferFeedReady();
var TITLE = "诗中有色";
var W = 720;
var H = 1560;
var MIN_HIT = 88;
var FALLBACK = {
	left: 56,
	top: 196,
	right: W * .8,
	bottom: H * .75
};
var canvas = document.createElement("canvas");
document.body.appendChild(canvas);
var view = {
	dpr: 0,
	scale: 1,
	ox: 0,
	oy: 0
};
function applyCanvasSize() {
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
applyCanvasSize();
var maybeCtx = canvas.getContext("2d");
if (!maybeCtx) throw new Error("当前环境不支持 Canvas 2D");
var ctx = maybeCtx;
var snapshot = typeof dy.getSafeArea === "function" ? dy.getSafeArea() : null;
var box = layoutBox();
function toDesign(x, y) {
	return {
		x: (x * view.dpr - view.ox) / view.scale,
		y: (y * view.dpr - view.oy) / view.scale
	};
}
function pointerToDesign(e) {
	const point = pointerToCanvasUV(e, canvas);
	if (!point) return null;
	return {
		x: (point.x * canvas.width - view.ox) / view.scale,
		y: (point.y * canvas.height - view.oy) / view.scale
	};
}
function designRect(rect) {
	const a = toDesign(rect.left, rect.top);
	const b = toDesign(rect.right, rect.bottom);
	return {
		left: a.x,
		top: a.y,
		right: b.x,
		bottom: b.y
	};
}
function usable(rect) {
	return rect.right - rect.left >= 176 && rect.bottom - rect.top >= 264;
}
/** layoutBox 是能放按钮和文字的最大矩形：在 safeArea 里，避开每一块 avoidAreas；放不下时为 null */
function layoutBox() {
	if (!snapshot) return { ...FALLBACK };
	const safe = designRect(snapshot.safeArea);
	let candidates = [{
		left: Math.max(0, safe.left),
		top: Math.max(0, safe.top),
		right: Math.min(W, safe.right),
		bottom: Math.min(H, safe.bottom)
	}];
	for (const raw of snapshot.avoidAreas ?? []) {
		const avoid = designRect(raw);
		candidates = candidates.flatMap((r) => {
			const left = Math.max(r.left, avoid.left);
			const top = Math.max(r.top, avoid.top);
			const right = Math.min(r.right, avoid.right);
			const bottom = Math.min(r.bottom, avoid.bottom);
			if (left >= right || top >= bottom) return [r];
			return [
				{
					left: r.left,
					top: r.top,
					right: left,
					bottom: r.bottom
				},
				{
					left: right,
					top: r.top,
					right: r.right,
					bottom: r.bottom
				},
				{
					left: r.left,
					top: r.top,
					right: r.right,
					bottom: top
				},
				{
					left: r.left,
					top: bottom,
					right: r.right,
					bottom: r.bottom
				}
			];
		}).filter(usable);
	}
	if (candidates.length === 0) return null;
	return candidates.reduce((best, r) => (r.right - r.left) * (r.bottom - r.top) > (best.right - best.left) * (best.bottom - best.top) ? r : best);
}
var lastVibrateAt = 0;
var app = {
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
		if (typeof dy.vibrateShort !== "function") return;
		const now = performance.now();
		if (now - lastVibrateAt < 70) return;
		lastVibrateAt = now;
		try {
			dy.vibrateShort({});
		} catch {}
	}
};
function loadDetailModule() {
	return __vitePreload(() => import("./scenes/detail.js"), [], import.meta.url);
}
var loaded = { feed: createScene };
var active = null;
var activeName = "";
var wanted = "";
var switching = null;
var loadFailed = false;
var readyCalled = false;
var detailPreloaded = false;
var paused = true;
var last = 0;
var frameId = null;
function prefetchDetailIfFeed() {
	if (detailPreloaded || paused || activeName !== "feed" || wanted !== "feed") return;
	detailPreloaded = true;
	loadDetailModule().catch((err) => {
		detailPreloaded = false;
		console.warn("[scene] 详情分包预加载失败", err);
	});
}
function render() {
	if (paused) return;
	if (active) active.render(ctx);
	else {
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.fillStyle = "#ead9bd";
		ctx.fillRect(0, 0, canvas.width, canvas.height);
	}
	if (wanted !== "detail" || activeName === wanted || !box) return;
	app.applyDesignTransform(ctx);
	ctx.fillStyle = "#ead9bd";
	ctx.fillRect(box.left, box.bottom - MIN_HIT, box.right - box.left, MIN_HIT);
	ctx.fillStyle = "#2b2118";
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.font = "28px sans-serif";
	ctx.fillText(loadFailed ? "详情加载失败，点此重试" : "正在加载详情…", (box.left + box.right) / 2, box.bottom - MIN_HIT / 2);
}
function markReady() {
	if (readyCalled || paused || !active || activeName !== wanted || !box) return;
	readyCalled = true;
	ready();
	setTimeout(() => {
		prefetchDetailIfFeed();
		loadFonts();
	}, 0);
}
function switchScene(name) {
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
	switching = loadDetailModule().then((mod) => {
		loaded[name] = mod.createScene;
	}).catch((err) => {
		console.warn("[scene] 加载失败", name, err);
		if (wanted === name) {
			loadFailed = true;
			invalidate();
		}
	}).then(() => {
		switching = null;
		switchScene(wanted);
	});
}
function relayout(sizeChanged) {
	const nextBox = layoutBox();
	const sameBox = nextBox === box || !!nextBox && !!box && nextBox.left === box.left && nextBox.top === box.top && nextBox.right === box.right && nextBox.bottom === box.bottom;
	if (!sizeChanged && sameBox) return;
	box = nextBox;
	if (active && typeof active.onLayout === "function") active.onLayout(sizeChanged);
	render();
	markReady();
}
function resize() {
	const sizeChanged = applyCanvasSize();
	snapshot = typeof dy.getSafeArea === "function" ? dy.getSafeArea() : snapshot;
	relayout(sizeChanged);
}
[
	"pointerdown",
	"pointermove",
	"pointerup",
	"pointercancel"
].forEach((type) => {
	canvas.addEventListener(type, (ev) => {
		const e = ev;
		const point = pointerToDesign(e);
		if (paused || !point) return;
		if (loadFailed && wanted === "detail" && box && type === "pointerup" && point.x >= box.left && point.x <= box.right && point.y >= box.bottom - MIN_HIT && point.y <= box.bottom) {
			loadFailed = false;
			switchScene(wanted);
			invalidate();
		} else if (active && activeName === wanted) {
			active.onPointer(type, point, e);
			if (type !== "pointermove") invalidate();
		}
	});
});
window.addEventListener("resize", resize);
function onSafeArea(next) {
	snapshot = next ?? (typeof dy.getSafeArea === "function" ? dy.getSafeArea() : null);
	relayout(applyCanvasSize());
}
if (typeof dy.watchSafeArea === "function") dy.watchSafeArea((value) => onSafeArea(value));
else if (typeof dy.onSafeAreaChange === "function") dy.onSafeAreaChange((value) => onSafeArea(value));
function invalidate() {
	if (paused || frameId !== null) return;
	last = performance.now();
	frameId = requestAnimationFrame(frame);
}
function frame(now) {
	frameId = null;
	if (paused) return;
	const dt = Math.min(.05, Math.max(0, (now - last) / 1e3));
	last = now;
	const animating = active?.update ? active.update(dt) !== false : false;
	render();
	markReady();
	if (animating && frameId === null) frameId = requestAnimationFrame(frame);
}
var FONT_FILES = [
	[400, "fonts/shizhongyouse-serif-400.ttf"],
	[600, "fonts/shizhongyouse-serif-600.ttf"],
	[700, "fonts/shizhongyouse-serif-700.ttf"]
];
async function loadFonts() {
	let loadedAny = false;
	if (typeof FontFace === "function" && document.fonts) for (const [weight, path] of FONT_FILES) try {
		const loaded = await new FontFace(FONT_FAMILY, "url(" + path + ")", {
			weight: String(weight),
			style: "normal"
		}).load();
		document.fonts.add(loaded);
		loadedAny = true;
	} catch (err) {
		console.warn("[font] FontFace 加载失败", path, err);
	}
	if (!loadedAny && typeof dy.loadFont === "function") try {
		const family = dy.loadFont("fonts/shizhongyouse-serif-600.ttf");
		if (family) {
			setFontFamily(JSON.stringify(family));
			loadedAny = true;
		}
	} catch (err) {
		console.warn("[font] dy.loadFont 失败", err);
	}
	if (loadedAny) invalidate();
}
if (typeof dy.setPreferredFramesPerSecond === "function") dy.setPreferredFramesPerSecond(60);
var firstLifecycle = true;
dy.onLifecycleChange((state) => {
	if (firstLifecycle) {
		firstLifecycle = false;
		app.startedInDetail = state.scene === "detail";
	}
	paused = !state.visible;
	if (paused) {
		active?.cancelPress?.();
		if (frameId !== null) cancelAnimationFrame(frameId);
		frameId = null;
		return;
	}
	switchScene(state.scene ?? "feed");
	if (readyCalled && state.type === "show") setTimeout(prefetchDetailIfFeed, 0);
	if (frameId === null) {
		last = performance.now();
		frameId = requestAnimationFrame(frame);
	}
});
