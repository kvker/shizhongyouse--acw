import { C as drawText, D as strokeRoundRect, E as paperTexture, N as PALETTE, O as wrapPoem, P as font, T as measureText, a as feedSelect, b as paintBackground, g as applyVirtual, j as FONT, o as feedState, v as fitBox, w as fillRoundRect, x as toVirtual, y as inRect } from "../chunks/session-C12YgNuj.js";
// douyin/src/scenes/feed.ts
/**
* Feed 场景（抖音小站）：只用独立单击（平台规范禁横向滑动/拖动/长按）。
* 默认宣纸底；一排 5 个静态传统色色卡（每次进入随机挑一组，不滚动）；
* 单击色卡 → 整屏立即铺成该色，中间显示色名（大字）+ hex/RGB + 该色对应的一句公版古诗 + 出处；
* 再点另一个再换。标题/副标题白字 + 深色描边/阴影，深浅底色都清晰（浅色底再有上下暗角兜底）。
* Feed 不承载完整局：进详情走平台「进入详情」主按钮（宿主提供，本场景不自绘入口）。
*/
var VW = 440;
var VH = 800;
var TAP_SLOP = 22;
var TAP_TIME = 750;
var SWATCH_TOP = 606;
var SWATCH_W = 80;
var SWATCH_H = 96;
var SWATCH_X0 = (VW - (5 * SWATCH_W + 24)) / 2;
var SWATCHES = Array.from({ length: 5 }, (_, i) => ({
	x: SWATCH_X0 + i * 86,
	y: SWATCH_TOP,
	w: SWATCH_W,
	h: SWATCH_H
}));
var OUTLINE = "rgba(30, 22, 14, 0.82)";
/**
* Feed 用「整屏水平中线居中」的可用区：
* 右侧平台互动列（头像/赞/评/藏）会被 main.ts 从 box 里扣掉，导致 box 整体偏左；
* 这里以整屏中线为准，取左右对称的留白 = max(box.left, W - box.right)，右侧仍不越过 box.right（不压互动列）。
* 没有 avoidAreas（如详情页 / 模拟器）时与 box 完全相同。
*/
function feedBox(app) {
	const b = app.box;
	if (!b) return null;
	const side = Math.max(b.left, app.W - b.right);
	const left = side;
	const right = app.W - side;
	if (right - left < 200) return b;
	return {
		left,
		right,
		top: b.top,
		bottom: b.bottom
	};
}
function feedFit(app) {
	const b = feedBox(app);
	return b ? fitBox(b, VW, VH) : null;
}
function hitSwatch(p) {
	for (let i = 0; i < SWATCHES.length; i++) if (inRect(p, SWATCHES[i])) return i;
	return -1;
}
/** 白字 + 深色描边：深浅底色都清晰（不用 shadowBlur，避免 canvas2d 性能告警） */
function outlinedText(ctx, text, x, y, opts) {
	drawText(ctx, text, x, y, {
		size: opts.size,
		weight: opts.weight ?? FONT.semibold,
		color: "#FFFDF7",
		align: opts.align ?? "center",
		maxWidth: opts.maxWidth,
		alpha: opts.alpha,
		stroke: {
			color: OUTLINE,
			width: opts.strokeW
		}
	});
}
/** 整屏铺色：该色 + 轻微纸纹 + 上下暗角（浅色底上白字也清楚） */
function paintSelectedBg(ctx, app, hex) {
	ctx.fillStyle = hex;
	ctx.fillRect(0, 0, app.W, app.H);
	ctx.save();
	ctx.globalAlpha = .12;
	ctx.drawImage(paperTexture(720, 1560), 0, 0, app.W, app.H);
	ctx.restore();
	const g = ctx.createLinearGradient(0, 0, 0, app.H);
	g.addColorStop(0, "rgba(20, 14, 8, 0.24)");
	g.addColorStop(.32, "rgba(20, 14, 8, 0)");
	g.addColorStop(.72, "rgba(20, 14, 8, 0)");
	g.addColorStop(1, "rgba(20, 14, 8, 0.30)");
	ctx.fillStyle = g;
	ctx.fillRect(0, 0, app.W, app.H);
}
function drawInfo(ctx, sw) {
	const cx = VW / 2;
	outlinedText(ctx, sw.name, cx, 276, {
		size: 64,
		weight: FONT.bold,
		strokeW: 8,
		maxWidth: 368
	});
	outlinedText(ctx, `${sw.hex} · RGB ${sw.rgb.join(", ")}`, cx, 342, {
		size: 23,
		weight: FONT.semibold,
		strokeW: 4,
		maxWidth: 360
	});
	const lines = wrapPoem(ctx, sw.poem, 27, 356, FONT.semibold);
	const lineH = 38;
	const firstY = 408;
	const left = cx - lines.reduce((m, l) => Math.max(m, measureText(ctx, l, 27, FONT.semibold)), 0) / 2;
	ctx.save();
	ctx.font = font(FONT.semibold, 27);
	ctx.textAlign = "left";
	ctx.textBaseline = "middle";
	ctx.lineJoin = "round";
	ctx.lineWidth = 5;
	ctx.strokeStyle = OUTLINE;
	lines.forEach((line, i) => ctx.strokeText(line, left, firstY + i * lineH));
	ctx.restore();
	lines.forEach((line, i) => {
		drawText(ctx, line, left, firstY + i * lineH, {
			size: 27,
			weight: FONT.semibold,
			color: "#FFFDF7",
			align: "left"
		});
	});
	const authorY = firstY + (lines.length - 1) * lineH + 46;
	outlinedText(ctx, `—— ${sw.author}《${sw.poemSource}》`, cx, authorY, {
		size: 20,
		weight: FONT.regular,
		strokeW: 3,
		maxWidth: 360,
		alpha: .95
	});
}
function drawIntro(ctx) {
	const cx = VW / 2;
	drawText(ctx, "点一抹中国色", cx, 300, {
		size: 46,
		weight: FONT.bold,
		color: PALETTE.ink
	});
	drawText(ctx, "看看它的名字与诗句", cx, 360, {
		size: 26,
		color: PALETTE.inkSoft
	});
}
function drawSwatches(ctx) {
	feedState.palette.forEach((sw, i) => {
		const r = SWATCHES[i];
		const selected = feedState.selected === i;
		fillRoundRect(ctx, r.x, r.y, r.w, r.h, 16, sw.hex);
		strokeRoundRect(ctx, r.x, r.y, r.w, r.h, 16, "rgba(43, 33, 24, 0.18)", 1.5);
		strokeRoundRect(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, 14, "rgba(255, 253, 247, 0.55)", 1.5);
		if (!selected) return;
		strokeRoundRect(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 20, "rgba(255, 253, 247, 0.4)", 2);
		strokeRoundRect(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 18, "#FFFDF7", 3.5);
		ctx.beginPath();
		ctx.arc(r.x + r.w - 10, r.y + 10, 11, 0, Math.PI * 2);
		ctx.fillStyle = "#FFFDF7";
		ctx.fill();
		drawText(ctx, "✓", r.x + r.w - 10, r.y + 11, {
			size: 16,
			weight: FONT.bold,
			color: PALETTE.ink
		});
	});
}
function createScene() {
	let app = null;
	let press = null;
	function currentFit() {
		if (!app) return null;
		return feedFit(app);
	}
	return {
		mount(hostApp) {
			app = hostApp;
			press = null;
		},
		unmount() {
			press = null;
			app = null;
		},
		cancelPress() {
			press = null;
		},
		onLayout() {
			press = null;
		},
		update() {
			return false;
		},
		onPointer(type, p, e) {
			if (!app) return;
			const fit = currentFit();
			if (!fit) return;
			if (type === "pointerdown") {
				if (press) return;
				const index = hitSwatch(toVirtual(p, fit));
				if (index < 0) return;
				press = {
					id: e.pointerId,
					cx: e.clientX,
					cy: e.clientY,
					time: e.timeStamp,
					moved: false,
					index
				};
				app.invalidate();
				return;
			}
			if (!press || e.pointerId !== press.id) return;
			if (!press.moved && Math.hypot(e.clientX - press.cx, e.clientY - press.cy) > TAP_SLOP) {
				press.moved = true;
				app.invalidate();
			}
			if (type === "pointerup") {
				if (!press.moved && e.timeStamp - press.time <= TAP_TIME) {
					const fresh = hitSwatch(toVirtual(p, fit));
					if (fresh === press.index && feedSelect(fresh)) app.vibrate();
				}
				press = null;
				app.invalidate();
				return;
			}
			if (type === "pointercancel") {
				press = null;
				app.invalidate();
			}
		},
		render(ctx) {
			if (!app) return;
			paintBackground(ctx, app);
			const fit = feedFit(app);
			if (!fit) return;
			const selected = feedState.selected !== null ? feedState.palette[feedState.selected] : null;
			if (selected) paintSelectedBg(ctx, app, selected.hex);
			applyVirtual(ctx, fit);
			const cx = VW / 2;
			outlinedText(ctx, "诗中有色", cx, 60, {
				size: 58,
				weight: FONT.bold,
				strokeW: 8
			});
			outlinedText(ctx, "点色卡 · 换一抹中国色", cx, 112, {
				size: 26,
				weight: FONT.semibold,
				strokeW: 4,
				maxWidth: 392
			});
			if (selected) drawInfo(ctx, selected);
			else drawIntro(ctx);
			drawSwatches(ctx);
			ctx.restore();
		}
	};
}
export { createScene };
