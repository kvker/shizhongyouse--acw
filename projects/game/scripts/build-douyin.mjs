#!/usr/bin/env node
/**
 * 构建抖音小站独立子工程：以 Vite 作为 TS 打包器，把 douyin/src 下的
 * main.ts / scenes/feed.ts / scenes/detail.ts 打成普通 ES 模块，输出到 dist-douyin/。
 * 与 H5 工程（index.html → src/main.ts → dist/）互不影响。
 *
 * 产物（dist-douyin/）是 `douyin-interact-bridge-cli check / selftest / pack` 的输入目录：
 *   index.html  openplay.json  douyin-interact-bridge-sdk.js  main.js  scenes/feed.js  scenes/detail.js
 *   chunks/*.js  fonts/*.ttf + OFL.txt
 */
import { build } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcRoot = path.join(root, 'douyin', 'src');
const outDir = path.join(root, 'dist-douyin');

fs.rmSync(outDir, { recursive: true, force: true });

await build({
  configFile: false,
  root: srcRoot,
  base: './',
  publicDir: false,
  logLevel: 'warn',
  build: {
    outDir,
    emptyOutDir: true,
    target: 'es2020',
    minify: false,
    cssCodeSplit: false,
    sourcemap: false,
    modulePreload: false,
    rollupOptions: {
      input: {
        main: path.join(srcRoot, 'main.ts'),
        'scenes/feed': path.join(srcRoot, 'scenes', 'feed.ts'),
        'scenes/detail': path.join(srcRoot, 'scenes', 'detail.ts'),
      },
      output: {
        format: 'es',
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: 'assets/[name][extname]',
        preserveModules: false,
      },
    },
  },
});

function copy(fromRel, toRel) {
  const from = path.join(root, fromRel);
  const to = path.join(outDir, toRel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

copy('douyin/index.html', 'index.html');
copy('douyin/openplay.json', 'openplay.json');
copy('douyin/douyin-interact-bridge-sdk.js', 'douyin-interact-bridge-sdk.js');
// 字体与 H5 共用同一份子集（src/assets/fonts），不单独维护副本
for (const f of fs.readdirSync(path.join(root, 'src', 'assets', 'fonts'))) {
  if (f.endsWith('.ttf') || f === 'OFL.txt') copy(path.join('src', 'assets', 'fonts', f), path.join('fonts', f));
}

const required = [
  'index.html',
  'openplay.json',
  'douyin-interact-bridge-sdk.js',
  'main.js',
  'scenes/feed.js',
  'scenes/detail.js',
  'fonts/shizhongyouse-serif-400.ttf',
  'fonts/shizhongyouse-serif-600.ttf',
  'fonts/shizhongyouse-serif-700.ttf',
  'fonts/OFL.txt',
];
for (const rel of required) {
  if (!fs.existsSync(path.join(outDir, rel))) {
    console.error(`[build-douyin] 缺少产物：${rel}`);
    process.exit(1);
  }
}

console.log('[build-douyin] built ->', path.relative(process.cwd(), outDir));
