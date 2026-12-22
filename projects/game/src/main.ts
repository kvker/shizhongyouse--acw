import './style.css';
import { APP_TITLE } from './app';
import bankJson from './data/colors.poem.json';
import poolJson from './data/v1.questions.json';
import { GameApp } from './game/app';
import type { ColorLite, Question } from './game/logic';

document.title = APP_TITLE;

const FONT_FAMILY = 'ShiZhongSerif';

/** 等本地字体的 3 个字重就绪再开始画（最多等 1.5 秒，超时用系统宋体兜底） */
async function waitFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  const loads = [400, 600, 700].map((w) =>
    document.fonts.load(`${w} 40px ${FONT_FAMILY}`, '诗中有色读一句古诗选一抹中国色').catch(() => undefined),
  );
  await Promise.race([Promise.all(loads), new Promise((resolve) => setTimeout(resolve, 1500))]);
}

function setupShareOverlay(app: GameApp): void {
  const overlay = document.getElementById('share-overlay');
  const img = document.getElementById('share-img') as HTMLImageElement | null;
  const saveBtn = document.getElementById('share-save');
  const closeBtn = document.getElementById('share-close');
  if (!overlay || !img || !saveBtn || !closeBtn) return;

  let currentDataUrl = '';
  let currentFilename = '';

  const hide = () => {
    overlay.hidden = true;
    img.removeAttribute('src');
    currentDataUrl = '';
    app.closeShare();
  };
  closeBtn.addEventListener('click', hide);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) hide();
  });
  saveBtn.addEventListener('click', () => {
    if (!currentDataUrl) return;
    const a = document.createElement('a');
    a.href = currentDataUrl;
    a.download = currentFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  });

  app.onShare = (dataUrl, filename) => {
    currentDataUrl = dataUrl;
    currentFilename = filename;
    img.src = dataUrl;
    overlay.hidden = false;
  };
}

async function boot(): Promise<void> {
  const canvas = document.getElementById('game') as HTMLCanvasElement | null;
  if (!canvas) return;
  await waitFonts();

  const app = new GameApp({
    canvas,
    pool: poolJson as Question[],
    bank: bankJson as ColorLite[],
  });
  setupShareOverlay(app);
  // 方便调试/自动化测试
  (window as unknown as { __szys?: GameApp }).__szys = app;
}

void boot();
