import { describe, expect, it } from 'vitest';
import { APP_TITLE } from './app';
import { computeView, nextButtonRect, NEXT_BTN_BOTTOM_CSS } from './game/app';

describe('app', () => {
  it('has the project title', () => {
    expect(APP_TITLE).toBe('诗中有色');
  });
});

describe('nextButtonRect', () => {
  const viewports: Array<[number, number]> = [
    [320, 568],
    [360, 640],
    [375, 667],
    [390, 844],
    [414, 896],
    [430, 932],
    [768, 1024],
    [844, 390], // 横屏兜底：画面被高度压缩时也要保证 16 CSS px
  ];

  it.each(viewports)('在 %ix%i 视口下按钮底边距画布底部 ≥16 CSS px', (cssW, cssH) => {
    const view = computeView(cssW, cssH, 2);
    const btn = nextButtonRect(view);
    const gapCss = (view.H - (btn.y + btn.h)) * view.scale;
    expect(gapCss).toBeGreaterThanOrEqual(NEXT_BTN_BOTTOM_CSS - 1e-6);
    // 不压底部四角饰线（距底 26 设计单位）
    expect(btn.y + btn.h).toBeLessThanOrEqual(view.H - 26);
    // 水平居中
    expect(btn.x + btn.w / 2).toBeCloseTo(view.W / 2, 6);
  });

  it('390×844（智深截图机型比例）留白约 21 CSS px，按钮完整在画布内', () => {
    const view = computeView(390, 844, 2);
    const btn = nextButtonRect(view);
    const gapCss = (view.H - (btn.y + btn.h)) * view.scale;
    expect(gapCss).toBeGreaterThanOrEqual(16);
    expect(gapCss).toBeLessThan(30);
    expect(btn.y).toBeGreaterThan(1362); // 仍在提示文字下方
  });
});
