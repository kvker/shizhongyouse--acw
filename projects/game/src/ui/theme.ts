/** 视觉主题：宣纸底、朱砂 / 石绿 / 靛青点缀。全部颜色与字体集中在这里。 */

export const PALETTE = {
  paper: '#f4ead8',
  paperDeep: '#ead9bd',
  card: '#fcf7ec',
  ink: '#2b2118',
  inkSoft: '#6f6152',
  inkFaint: '#9a8c7c',
  line: 'rgba(43, 33, 24, 0.16)',
  cinnabar: '#b23a2c',
  cinnabarDeep: '#8e2a20',
  malachite: '#3d7a63',
  indigo: '#2f4a6b',
  gold: '#b98b3c',
  paperText: '#fff9ee',
} as const;

export const FONT_FAMILY = 'ShiZhongSerif';

/** 运行时字体族覆盖：抖音小站用 dy.loadFont 拿到的字体族名时设置（H5 保持默认 @font-face 族名） */
let fontFamilyOverride: string | null = null;
export function setFontFamily(family: string | null): void {
  fontFamilyOverride = family;
}

/** 设计坐标：高度固定 1560，宽度按屏幕比例在 [640, 1040] 内浮动。 */
export const DESIGN = {
  height: 1560,
  minWidth: 640,
  maxWidth: 1040,
} as const;

export const FONT = {
  regular: 400,
  semibold: 600,
  bold: 700,
} as const;

export function font(weight: number, size: number): string {
  if (fontFamilyOverride) return `${weight} ${size}px ${fontFamilyOverride}, serif`;
  return `${weight} ${size}px ${FONT_FAMILY}, "Songti SC", "STSong", "Noto Serif SC", serif`;
}

/** 来源声明（措辞与投稿简介保持一致，发布前会 grep 产物核对） */
export const CREDIT_TEXT = '色值/色名来源：zhongguose 与《中国传统色：故宫里的色彩美学》整理';
