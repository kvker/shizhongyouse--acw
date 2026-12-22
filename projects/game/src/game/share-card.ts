/** 竖版分享卡（720×1280）：一局结束后生成一张适合截图分享的图片。 */

import { drawCredit, drawText, fillRoundRect, paperTexture, strokeRoundRect, wrapText } from '../ui/draw';
import { FONT, PALETTE } from '../ui/theme';

export interface ShareCardRow {
  name: string;
  hex: string;
  correct: boolean;
}

export interface ShareCardData {
  score: number;
  total: number;
  rankTitle: string;
  rankComment: string;
  rows: ShareCardRow[];
  date: string;
}

export const SHARE_CARD_WIDTH = 720;
export const SHARE_CARD_HEIGHT = 1280;

export function renderShareCard(data: ShareCardData): HTMLCanvasElement {
  const W = SHARE_CARD_WIDTH;
  const H = SHARE_CARD_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.drawImage(paperTexture(W, H), 0, 0);

  // 画框：双线
  strokeRoundRect(ctx, 26, 26, W - 52, H - 52, 10, PALETTE.gold, 2);
  strokeRoundRect(ctx, 38, 38, W - 76, H - 76, 6, 'rgba(185, 139, 60, 0.45)', 1.2);

  // 眉题
  drawText(ctx, '诗中有色 · 看古诗猜中国传统色', W / 2, 96, { size: 28, weight: 600, color: PALETTE.inkSoft });

  // 大分数
  drawText(ctx, `猜中 ${data.score} / ${data.total}`, W / 2, 196, { size: 88, weight: 700, color: PALETTE.ink });

  // 评语称号
  drawText(ctx, data.rankTitle, W / 2, 282, { size: 56, weight: 700, color: PALETTE.cinnabar });
  const commentLines = wrapText(ctx, data.rankComment, 26, W - 180, FONT.regular).slice(0, 2);
  commentLines.forEach((line, i) => {
    drawText(ctx, line, W / 2, 342 + i * 38, { size: 26, color: PALETTE.inkSoft });
  });

  // 本局五张色卡
  const rowsTop = 440;
  const rowH = 104;
  const rowGap = 18;
  const left = 96;
  const width = W - left * 2;
  data.rows.forEach((row, i) => {
    const y = rowsTop + i * (rowH + rowGap);
    fillRoundRect(ctx, left, y, width, rowH, 18, 'rgba(255, 252, 244, 0.78)');
    strokeRoundRect(ctx, left, y, width, rowH, 18, 'rgba(43, 33, 24, 0.10)', 1.5);
    // 色块
    fillRoundRect(ctx, left + 16, y + 16, 72, 72, 14, row.hex);
    strokeRoundRect(ctx, left + 16, y + 16, 72, 72, 14, 'rgba(43, 33, 24, 0.18)', 1.5);
    // 色名与色值
    drawText(ctx, row.name, left + 112, y + rowH / 2 - 12, {
      size: 36,
      weight: 600,
      color: PALETTE.ink,
      align: 'left',
      maxWidth: width - 112 - 150,
    });
    drawText(ctx, row.hex.toUpperCase(), left + 112, y + rowH / 2 + 26, {
      size: 22,
      color: PALETTE.inkFaint,
      align: 'left',
    });
    // 对错徽记
    const bx = left + width - 54;
    const by = y + rowH / 2;
    ctx.beginPath();
    ctx.arc(bx, by, 22, 0, Math.PI * 2);
    ctx.fillStyle = row.correct ? PALETTE.malachite : PALETTE.cinnabar;
    ctx.fill();
    drawText(ctx, row.correct ? '对' : '错', bx, by + 1, { size: 24, weight: 700, color: PALETTE.paperText });
  });

  // 日期与号召语
  drawText(ctx, `${data.date} · 来测测你的中国色色感`, W / 2, 1128, { size: 24, color: PALETTE.inkSoft });

  // 版权来源
  drawCredit(ctx, W / 2, 1174, W - 120, 20);

  // 朱砂小印
  const seal = 54;
  const sx = W - 38 - seal - 22;
  const sy = 142;
  fillRoundRect(ctx, sx, sy, seal, seal, 8, PALETTE.cinnabar);
  drawText(ctx, '色', sx + seal / 2, sy + seal / 2 + 2, { size: 34, weight: 700, color: PALETTE.paperText });

  return canvas;
}
