#!/usr/bin/env python3
"""生成「诗中有色」抖音小站封面草稿：9:16 1080x1920 + 3:4 居中裁切预览。

仅用于投稿材料封面（静态图），字体用系统 Songti SC 栅格化，不嵌入互动内容包。
用法：python3 make-cover.py  （输出到本目录）
"""
from PIL import Image, ImageDraw, ImageFont
import os

HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 1080, 1920
FONT = '/System/Library/Fonts/Supplemental/Songti.ttc'


def f(sz, idx=1):
    return ImageFont.truetype(FONT, sz, index=idx)


INK = (43, 36, 32)
MUTED = (122, 104, 88)
PAPER = (243, 234, 216)
CARD = (251, 246, 234)
BORDER = (224, 208, 180)
SEAL = (184, 46, 38)
BLUE = (70, 103, 138)


def center_text(d, y, text, font, fill):
    w = d.textlength(text, font=font)
    d.text(((W - w) / 2, y), text, font=font, fill=fill)


def rounded(d, box, r, fill=None, outline=None, width=1):
    d.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)


img = Image.new('RGB', (W, H), PAPER)
d = ImageDraw.Draw(img)
# 宣纸纹理：淡淡的横向纸纹
for y in range(0, H, 9):
    d.line([(0, y), (W, y)], fill=(239, 230, 213), width=1)
for x in range(0, W, 11):
    d.line([(x, 0), (x, H)], fill=(241, 232, 216), width=1)

# 标题 + 印章
title_font = f(156, 0)
tw = d.textlength('诗中有色', font=title_font)
tx = (W - tw) / 2 - 36
d.text((tx, 300), '诗中有色', font=title_font, fill=INK)
seal = (tx + tw + 14, 318, tx + tw + 118, 422)
rounded(d, seal, 14, fill=SEAL)
sw = d.textlength('色', font=f(74, 1))
d.text((seal[0] + (100 - sw) / 2, seal[1] + 6), '色', font=f(74, 1), fill=(255, 250, 240))

# 副标题
center_text(d, 520, '读一句古诗', f(62, 1), INK)
center_text(d, 600, '选一抹中国色', f(62, 1), INK)
# 短横线
d.rounded_rectangle(((W - 110) / 2, 690, (W + 110) / 2, 698), radius=4, fill=SEAL)
# 五色圆点
dots = ['#C8161D', '#DD6B4F', '#5B8E5A', '#2E5E7E', '#A99BC9']
r = 25
gap = 86
x0 = W / 2 - gap * 2
for i, c in enumerate(dots):
    cx = x0 + i * gap
    d.ellipse((cx - r, 760 - r, cx + r, 760 + r), fill=c)

# 诗句卡
rounded(d, (96, 815, W - 96, 1040), 26, fill=CARD, outline=BORDER, width=3)
center_text(d, 846, '桃之夭夭，灼灼其华。', f(54, 1), INK)
center_text(d, 916, '之子于归，宜其室家。', f(54, 1), INK)
center_text(d, 990, '—— 诗经《周南·桃夭》', f(32, 4), MUTED)

# 四个纯色色块（桃夭那题的四个选项）
blocks = [('#DD6B4F', '岱赭'), ('#76555D', '紫诰'), ('#F6BEC8', '桃夭'), ('#CB5C83', '琅玕紫')]
bx, by, bw, bh, bg = 126, 1078, 398, 182, 26
for i, (c, _name) in enumerate(blocks):
    col, row = i % 2, i // 2
    x = bx + col * (bw + bg)
    y = by + row * (bh + bg)
    rounded(d, (x, y, x + bw, y + bh), 26, fill=c, outline=(210, 194, 166) if c == '#F6BEC8' else None, width=2)

# 底部钩子
center_text(d, 1520, '看一句古诗，猜一种中国传统色', f(52, 1), INK)
center_text(d, 1598, '5 题一局 · 测测你的色感 · 试试你能猜中几个', f(34, 4), MUTED)

out = os.path.join(HERE, 'cover-1080x1920.png')
img.save(out, optimize=True)
# 3:4 居中裁切预览（1080x1440 → 缩放 540x720）
crop = img.crop((0, 240, 1080, 1680))
prev = crop.resize((540, 720), Image.LANCZOS)
prev.save(os.path.join(HERE, 'cover-3x4-preview.png'), optimize=True)
print('wrote', out)
