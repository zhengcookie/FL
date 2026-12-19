/**
 * `v-for` 下标 key 全仓棘轮 —— 全仓 `.uvue` 源码守护（2026-12-19 用户裁定：走 diff 棘轮，存量不一次改完）。
 *
 * 为什么需要它：`code-standards.md` 只写了一句软话「`v-for` 必须带 key、**避免用 `index`**」，
 * 「避免」没有红线，所以 52 个文件里 102 处「拿循环序号当 key」合法地长到今天；同时全仓没有
 * 任何机器检查这条（`utils/` 下 331 个守护套件没有一个扫得到它）。软话 + 零机检 = 规则不存在。
 *
 * 判据（棘轮，两个方向都红 —— 缺一条就会长成假锁，先例 `legacyPrimaryColorRatchetContract`）：
 *   · 每个文件实测数 **≤ 基线**（`utils/vForKeyBaseline.json`）—— 新写入判红；
 *   · 基线 **≥** 实测的文件也要红（基线高于实测 = 有人清了却没改账 ⇒ 防「基线只加不减」）。
 *   ⇒ 两向合起来是「逐文件相等」：任何一侧变化都必须显式改基线，PR diff 里看得见。
 *
 * 计数口径（写实，不藏着）：
 *   · 只扫 `<template>` 里的**开标签**：从 `<` 走到引号感知的 `>`，注释 `<!-- … -->` 整段跳过。
 *     走引号感知是因为本仓真有一行里嵌两层 `v-for` 的形态
 *     （`components/markdown/markdown-blocks.uvue:32`），朴素正则吃标签会漏掉内层的。
 *   · **`v-for` 单参数形态也算**（`v-for="it in list"`）：这类只可能是「整个 item 的对象身份当 key」，
 *     没有序号可当 —— 它缺 key 就是缺，不因写法短而放过。上午那版只认 `(a, b) in` 括号形态，
 *     33 处单参数写法整体逃逸出检测面（它们自身已带非序号 key、并不违规，但检测器看不见它们
 *     就是瞎的 —— 将来有人往这些 `<view>` 上删掉 `:key`，老版本是绿的），这是本套件重写的直接原因。
 *   · **下标 key 判定 = `:key` 绑定值恰好是 `v-for` 的第二个别名**（`(item, idx) in list` → `:key="idx"`）。
 *     绑成 `opt.value` / `section.key` / `itemTitleSegments(seg)` 一律**不算**下标 key ——
 *     那是对象身份或派生值，是 ADR-0025 要的写法，不是本规则打击面。
 *   · 整文件计数，不剥 script / style：模板之外不存在 `v-for`，多扫无害。
 *
 * 排除面（每条都有真实样本对着）：
 *   · `node_modules` · `docs`（文档里的代码样例）· `unpackage`（构建产物）
 *   · `uni_modules`（第三方插件面，不属于本仓源码）· `.ci-verify`（①a 术前备份）/ 点目录
 *   · `prototypes`（原型导出的静态页，不是运行时面）· `static`
 *
 * 反重言自检：临时树里逐形态注入（下标 key / 缺 key / 单参数 / 对象身份 key / 派生 key），
 * 先断言检测器**精确**数得出来，再对真实树断言棘轮两向零命中。注入走 `os.tmpdir()` 的
 * mkdtemp 唯一目录，不碰真实树（本仓 `-i` 纪律）。
 *
 * 归腿：接线守护 —— 只读文件文本断言字面量与基线，不起子进程、不 loadUts、无动态 import()；
 * `scripts/lib/guard-split.js` 的判据会自动把它落进 `test:unit` 腿（分类器是唯一真源）。
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

/** 读源码一律经共享读者归一 EOL（ADR-0019）：Windows CRLF 与 ubuntu 结果必须一致。 */
const { readText } = require('./utsHarness');

const ROOT = path.join(__dirname, '..');
const BASELINE_PATH = 'utils/vForKeyBaseline.json';
const BASELINE = require('./vForKeyBaseline.json');

/** 排除目录（都不递归进去；理由见文件头「排除面」） */
const SKIP_DIRS = new Set(['node_modules', 'docs', 'unpackage', 'uni_modules', '.ci-verify', 'prototypes', 'static']);

/* ------------------------------------------------------------------ 扫描 */

/** 递归收集仓内 `.uvue`（点目录 + 排除目录一律跳过），返回绝对路径（消费方排序） */
function collectUvue(dir, acc = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name.startsWith('.')) continue; // .git / .scratch / .ci-verify 同族
      if (SKIP_DIRS.has(e.name)) continue;
      collectUvue(full, acc);
    } else if (e.name.endsWith('.uvue')) {
      acc.push(full);
    }
  }
  return acc;
}

/** 切出所有开标签（引号感知，注释整段跳过）；返回标签原文数组 */
function openTags(src) {
  const out = [];
  for (let i = 0; i < src.length; i++) {
    if (src[i] !== '<') continue;
    if (src.startsWith('<!--', i)) {
      const end = src.indexOf('-->', i);
      i = end === -1 ? src.length : end + 2;
      continue;
    }
    let j = i + 1;
    let quote = null;
    for (; j < src.length; j++) {
      const c = src[j];
      if (quote) {
        if (c === quote) quote = null;
        continue;
      }
      if (c === '"' || c === "'") {
        quote = c;
        continue;
      }
      if (c === '>') break;
    }
    out.push(src.slice(i, j + 1));
    i = j;
  }
  return out;
}

const VFOR_RE = /\bv-for\s*=\s*"([^"]*)"/;
const KEY_ATTR_RE = /(?::key|v-bind:key)\s*=\s*"([^"]*)"/;
/** `(item, idx)` / `(item, idx, i)` 的第二个别名；`(item)` 或 `item` 无别名 */
const INDEX_ALIAS_RE = /\(\s*[^,()]+\s*,\s*([A-Za-z_$][\w$]*)\s*(?:,[^)]*)?\)/;

/**
 * 纯函数：单文件 → 命中清单。每条 `{ why, expr, tag }`：
 *   · `no-key` —— 有 `v-for` 但整个开标签里没有 `:key`；
 *   · `index-key` —— `:key` 绑的正是 `v-for` 的序号别名。
 */
function scanSource(src) {
  const hits = [];
  for (const tag of openTags(src)) {
    const vf = VFOR_RE.exec(tag);
    if (!vf) continue;
    const expr = vf[1].trim();
    const km = KEY_ATTR_RE.exec(tag);
    if (!km) {
      hits.push({ why: 'no-key', expr, tag: tag.slice(0, 80) });
      continue;
    }
    const idx = INDEX_ALIAS_RE.exec(expr);
    if (idx && km[1].trim() === idx[1]) hits.push({ why: 'index-key', expr, tag: km[1] });
  }
  return hits;
}

/** 纯函数：扫描根 → `{ '<POSIX 相对路径>': 命中数 }`（只收录 ≥1 的文件，键排序 ⇒ PR diff 稳定） */
function scanCounts(rootDir) {
  const counts = {};
  for (const abs of collectUvue(rootDir)) {
    const n = scanSource(readText(abs)).length;
    if (n > 0) counts[path.relative(rootDir, abs).split(path.sep).join('/')] = n;
  }
  const out = {};
  for (const k of Object.keys(counts).sort()) out[k] = counts[k];
  return out;
}

/* ------------------------------------------------------------ 棘轮判定 */

/**
 * 纯函数：实测 vs 基线 → 两个方向的红清单。
 *   · `increases` —— 实测 > 基线（含基线没有的新文件）：新写入 / 基线只加不减的对面；
 *   · `decreases` —— 基线 > 实测（含文件被删 / 条目指向不存在文件时实测按 0 算）：
 *     清了没改账 ⇒ 逼着清退 PR 同批下调基线，防这张表长成豁免册。
 */
function ratchetFindings(counts, baseline) {
  const increases = [];
  const decreases = [];
  const keys = new Set([...Object.keys(counts), ...Object.keys(baseline)]);
  for (const k of keys) {
    const actual = counts[k] || 0;
    const base = baseline[k] || 0;
    if (actual > base) {
      increases.push(
        k + ' —— 现测 ' + actual + ' 处，基线 ' + base + ' 处：v-for 下标 key 只减不增。'
        + '把 :key 从序号别名换成对象身份（如 :key="item.id" / :key="opt.value"）；'
        + '确属存量清退的，在本 PR 内同批清掉并下调 ' + BASELINE_PATH
      );
    } else if (base > actual) {
      decreases.push(
        k + ' —— 基线 ' + base + ' 处，现测 ' + actual + ' 处：基线高于实测 = 清了没改账。'
        + '把 ' + BASELINE_PATH + ' 里该条目下调到实测数（清到 0 就删条目），禁止让基线虚挂着'
      );
    }
  }
  return { increases, decreases };
}

/* ------------------------------------------------------------------ 测试 */

describe('v-for 下标 key 全仓棘轮', () => {
  /* ---------------- ① 检测器自检：逐形态注入必须判红（防空跑假绿） ---------------- */
  describe('① 反重言自检：合成树上的四种形态与排除面', () => {
    let tmpRoot;
    let fixtureCounts;
    beforeAll(() => {
      tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vfor-key-'));
      const put = (rel, content) => {
        const abs = path.join(tmpRoot, rel);
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.writeFileSync(abs, content);
      };
      // 形态 A：下标 key（2 处）
      put('a.uvue', [
        '<template>',
        '  <view v-for="(item, idx) in list" :key="idx">{{ item.name }}</view>',
        '  <view v-for="(row, ri) in rows" :key="ri">{{ row }}</view>',
        '</template>',
        '',
      ].join('\n'));
      // 形态 B：缺 key 的两种写法（括号形态 + 单参数形态）
      put('dir/b.uvue', [
        '<template>',
        '  <view v-for="(item, i) in list" class="x">{{ item }}</view>',
        '  <view v-for="it in list" class="y">{{ it }}</view>',
        '</template>',
        '',
      ].join('\n'));
      // 形态 C：合规（对象身份 key / 派生 key / 无 v-for）—— 必须计 0
      put('dir/c.uvue', [
        '<template>',
        '  <view v-for="(item, idx) in list" :key="item.id">{{ item.name }}</view>',
        '  <view v-for="kw in history" :key="kw">{{ kw }}</view>',
        '  <view v-for="(seg, tIdx) in segsOf(item)" :key="seg.text">{{ seg.text }}</view>',
        '  <view class="plain">无循环</view>',
        '</template>',
        '',
      ].join('\n'));
      // 排除面样本：每条分支一个真命中文件
      put('docs/sample.uvue', '<view v-for="(a, i) in l" :key="i"></view>');
      put('node_modules/pkg/x.uvue', '<view v-for="(a, i) in l" :key="i"></view>');
      put('unpackage/dist/y.uvue', '<view v-for="(a, i) in l" :key="i"></view>');
      put('uni_modules/p/z.uvue', '<view v-for="(a, i) in l" :key="i"></view>');
      put('.ci-verify/before.uvue', '<view v-for="(a, i) in l" :key="i"></view>');
      put('prototypes/p.uvue', '<view v-for="(a, i) in l" :key="i"></view>');
      put('.scratch/s.uvue', '<view v-for="(a, i) in l" :key="i"></view>');
      fixtureCounts = scanCounts(tmpRoot);
    });
    afterAll(() => {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    });

    it('注入的四种形态被**精确**数出来（不是空转，也不是多计）', () => {
      expect(fixtureCounts['a.uvue']).toBe(2); // 两个下标 key
      expect(fixtureCounts['dir/b.uvue']).toBe(2); // 缺 key：括号形态 + 单参数形态
      // C 档合规样本一处分都不计 —— 对象身份 / 派生 key 不是打击面
      expect(fixtureCounts['dir/c.uvue']).toBeUndefined();
      // 除 A / B 外全仓无第三键 —— 排除面整体没漏
      expect(Object.keys(fixtureCounts)).toEqual(['a.uvue', 'dir/b.uvue']);
    });

    it('排除面逐支都有真实样本：七条分支各自在本机造出来，漏跳过规则哪条哪条红', () => {
      const excluded = [
        'docs/sample.uvue',
        'node_modules/pkg/x.uvue',
        'unpackage/dist/y.uvue',
        'uni_modules/p/z.uvue',
        '.ci-verify/before.uvue',
        'prototypes/p.uvue',
        '.scratch/s.uvue',
      ];
      for (const rel of excluded) {
        expect([rel, fixtureCounts[rel] || 0]).toEqual([rel, 0]);
      }
    });

    it('单参数形态不逃逸：`v-for="it in list"` 缺 key 必须计 1（上午那版的漏洞）', () => {
      const hits = scanSource('<view v-for="it in list">{{ it }}</view>');
      expect(hits).toHaveLength(1);
      expect(hits[0].why).toBe('no-key');
      expect(hits[0].expr).toBe('it in list');
    });

    it('一行两层 v-for 都数得到（引号感知切标签；朴素正则会漏内层）', () => {
      const src = '<text :class="x"><text v-for="(t, ri) in row.texts" :key="ri">{{ t }}</text></text>'
        + '<view v-for="(row, idx) in rows" :key="idx"></view>';
      const hits = scanSource(src);
      expect(hits).toHaveLength(2);
      expect(hits.map((h) => h.expr)).toEqual(['(t, ri) in row.texts', '(row, idx) in rows']);
    });

    it('注释里的 v-for 不算（模板注释整段跳过）', () => {
      const src = '<!-- <view v-for="(a, i) in l" :key="i"></view> --><view class="x"></view>';
      expect(scanSource(src)).toEqual([]);
    });

    it('注入一处而基线没有该条 → increases 判红（反重言主判据）', () => {
      const { increases, decreases } = ratchetFindings(fixtureCounts, {});
      expect(increases).toHaveLength(2);
      expect(increases[0]).toContain('a.uvue');
      expect(increases[0]).toContain('现测 2 处');
      expect(increases[0]).toContain(':key');
      expect(decreases).toEqual([]);
    });

    it('实测与基线逐文件一致 → 双向都绿（必不红的一半）', () => {
      expect(ratchetFindings(fixtureCounts, fixtureCounts)).toEqual({ increases: [], decreases: [] });
    });

    it('清掉一处而基线没跟着降 → decreases 判红（防「基线只加不减」）', () => {
      const cleaned = { ...fixtureCounts, 'a.uvue': 1 };
      const { increases, decreases } = ratchetFindings(cleaned, fixtureCounts);
      expect(increases).toEqual([]);
      expect(decreases).toHaveLength(1);
      expect(decreases[0]).toContain('a.uvue');
      expect(decreases[0]).toContain(BASELINE_PATH);
    });

    it('文件被删而基线条目还在 → 按「基线 > 实测(0)」判红（条目自净，不留死键）', () => {
      expect(ratchetFindings({}, fixtureCounts).decreases).toHaveLength(2);
    });
  });

  /* ---------------- ② 真实文件：扫描面是活的 + 基线卫生 + 棘轮两向零命中 ---------------- */
  describe('② 真实文件（全仓 .uvue）', () => {
    const scannedRel = collectUvue(ROOT)
      .map((p) => path.relative(ROOT, p).split(path.sep).join('/'))
      .sort();

    it('扫描面是活的：文件数下界 + 具名钉住（扫描器坏掉 / 根错位时这里是红的）', () => {
      // 现测 150 个 .uvue（2026-12-19）；取 120 留余量
      expect(scannedRel.length).toBeGreaterThanOrEqual(120);
      const pinned = [
        'App.uvue',
        'pages/login/login.uvue',
        'components/markdown/markdown-blocks.uvue',
        'pages/search/search.uvue',
      ];
      for (const rel of pinned) {
        expect([rel, scannedRel.includes(rel)]).toEqual([rel, true]);
      }
    });

    it('基线数据卫生：键排序、值都是 ≥1 的整数、路径是 POSIX 且以 .uvue 结尾', () => {
      const keys = Object.keys(BASELINE);
      expect(keys).toEqual([...keys].sort());
      for (const k of keys) {
        expect([k, Number.isInteger(BASELINE[k]) && BASELINE[k] >= 1]).toEqual([k, true]);
        expect([k, /^[\w][\w/.-]*\.uvue$/.test(k) && !k.includes('\\')]).toEqual([k, true]);
      }
    });

    it('基线条目全部指向真实存在的文件（登记了却不在盘上 ⇒ 账本自净）', () => {
      const missing = Object.keys(BASELINE).filter((rel) => !fs.existsSync(path.join(ROOT, rel)));
      expect(missing.join('\n')).toBe('');
    });

    it('棘轮主判据：实测与基线逐文件相等（两向任何一侧非空即红）', () => {
      const { increases, decreases } = ratchetFindings(scanCounts(ROOT), BASELINE);
      expect(decreases.join('\n')).toBe('');
      expect(increases.join('\n')).toBe('');
    });
  });
});
