#!/usr/bin/env python3
"""把 Noto Serif SC（思源宋体，SIL OFL 1.1）按游戏实际用到的文字做子集，输出 .ttf 到 src/assets/fonts/。

依赖：fonttools（pip install fonttools）
用法：python3 scripts/subset-font.py <NotoSerifSC 源字体目录> [--out <输出目录>] [--all-bank]

源字体目录需包含：
  400Regular/NotoSerifSC_400Regular.ttf
  600SemiBold/NotoSerifSC_600SemiBold.ttf
  700Bold/NotoSerifSC_700Bold.ttf
  LICENSE_FONT
（来自 npm 包 @expo-google-fonts/noto-serif-sc；只把子集产物与 OFL 许可放进仓库。）

字符集 = 源码 src/**/*.ts、douyin/src/**/*.ts 与 src/data/v1.questions.json 里出现的全部字符 + ASCII 可见字符 + 常用中文标点；
加 --all-bank 时把 colors.poem.json 全量 384 题也纳入（后续开放全量题库时用）。
"""
import json
import sys
from pathlib import Path

from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src"

WEIGHTS = {
    "400": "400Regular/NotoSerifSC_400Regular.ttf",
    "600": "600SemiBold/NotoSerifSC_600SemiBold.ttf",
    "700": "700Bold/NotoSerifSC_700Bold.ttf",
}

EXTRA = "，。；、！？：（）《》〈〉「」『』【】“”‘’—…·～①②③✓✕→←↑↓·"


def collect_chars(include_all_bank: bool) -> str:
    files = list(SRC.rglob("*.ts")) + list(SRC.rglob("*.tsx")) + list((ROOT / "douyin" / "src").rglob("*.ts"))
    chars = set(chr(c) for c in range(0x20, 0x7F))
    chars.update(EXTRA)
    for f in files:
        chars.update(f.read_text(encoding="utf-8"))
    data_files = [SRC / "data" / "v1.questions.json"]
    if include_all_bank:
        data_files.append(SRC / "data" / "colors.poem.json")
    for df in data_files:
        data = json.loads(df.read_text(encoding="utf-8"))
        def walk(x):
            if isinstance(x, str):
                chars.update(x)
            elif isinstance(x, list):
                for y in x: walk(y)
            elif isinstance(x, dict):
                for k, v in x.items():
                    chars.update(k)
                    walk(v)
        walk(data)
    # 去掉控制字符
    return "".join(sorted(c for c in chars if ord(c) >= 0x20))


def main() -> None:
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    fonts_dir = Path(sys.argv[1])
    out_dir = ROOT / "src" / "assets" / "fonts"
    if "--out" in sys.argv:
        out_dir = Path(sys.argv[sys.argv.index("--out") + 1])
    include_all_bank = "--all-bank" in sys.argv
    out_dir.mkdir(parents=True, exist_ok=True)
    chars = collect_chars(include_all_bank)
    print(f"charset: {len(chars)} 字符 (all_bank={include_all_bank})")
    for weight, rel in WEIGHTS.items():
        src_font = fonts_dir / rel
        if not src_font.exists():
            raise SystemExit(f"缺少源字体: {src_font}")
        out_font = out_dir / f"shizhongyouse-serif-{weight}.ttf"
        args = [
            str(src_font),
            f"--text={chars}",
            f"--output-file={out_font}",
            "--layout-features=*",
            "--name-IDs=*",
            "--recalc-bounds",
            "--drop-tables+=DSIG",
        ]
        subset.main(args)
        print(f"{out_font.name}: {out_font.stat().st_size / 1024:.1f} KiB")
    lic = fonts_dir / "LICENSE_FONT"
    if lic.exists():
        (out_dir / "OFL.txt").write_text(
            "Noto Serif SC (subset for 诗中有色)\nSource: @expo-google-fonts/noto-serif-sc\n\n" + lic.read_text(encoding="utf-8"),
            encoding="utf-8",
        )
        print("OFL.txt written")


if __name__ == "__main__":
    main()
