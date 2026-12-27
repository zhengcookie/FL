/**
 * 新改造：发帖页正文编辑器为「所见即所得」富文本编辑器（forum-rich-editor.uvue）。
 *
 * 本文件是**接线守护**：只钉源码形态（模板在哪里、哪一支出现、哪套纯函数被接上），
 * 真行为由 forumTopicRichTextBehavior.test.js（纯函数）与 forumTopicRichText.test.js（保存/回编）承重。
 *
 * 与旧 forumMarkdownInputContract.test.js 的分工：后者继续守共享记号输入组件（回复浮层平台例外、
 * 资源投稿的简介输入、数据档位不再落盘等），发帖面的形态改由本文件守。
 */
const path = require('path');
const { readText } = require('./utsHarness');
const ROOT = path.join(__dirname, '..');
const read = (rel) => readText(path.join(ROOT, rel));

const EDITOR_REL = 'pages/forum/components/forum-rich-editor.uvue';
const CREATE_REL = 'pages/forum/forum-create.uvue';
const FORM_REL = 'pages/forum/composables/useForumCreateForm.uts';
const editor = read(EDITOR_REL);
const createPage = read(CREATE_REL);
const form = read(FORM_REL);
const script = (() => {
  const s = editor.indexOf('<script setup');
  const e = editor.indexOf('</script>');
  return s >= 0 && e > s ? editor.slice(s, e) : '';
})();
// 样式拆在同目录 forum-rich-editor.scss（首行文件闸 ≤ 20000 字节），由组件 style 块 @import 进来。
const STYLE_REL = 'pages/forum/components/forum-rich-editor.scss';
const styleScss = read(STYLE_REL);
const style = (() => {
  const s = editor.indexOf('<style');
  const e = editor.indexOf('</style>');
  return s >= 0 && e > s ? editor.slice(s, e) + '\n' + styleScss : '';
})();

describe('发帖页接入所见即所得富文本编辑器（不是隐藏预览 Tab）', () => {
  it('发帖/编辑单卡挂的是新富文本编辑器，而不是旧的编写/预览双模式输入组件', () => {
    expect(createPage).toContain("import ForumRichEditor from './components/forum-rich-editor.uvue'");
    expect(createPage).toMatch(/<ForumRichEditor[\s\S]*?:content="content"[\s\S]*?@update:content="onContentChange"/);
    // 资源投稿的简介输入仍保留旧共享组件（不越界改业务）
    expect(createPage).toContain("import ForumMarkdownInput from './components/forum-markdown-input.uvue'");
  });

  it('新编辑器里没有「编写 / 预览」双模式、没有 view-tabs、没有预览切换逻辑', () => {
    expect(editor).not.toContain('编写');
    expect(editor).not.toContain('预览');
    expect(editor).not.toContain('view-tabs');
    expect(editor).not.toContain('onSelectView');
    expect(editor).not.toContain('editView');
  });

  it('正文区域是多个原生 textarea 块，按块类型直接应用标题/列表/引用/代码样式', () => {
    const textareas = editor.match(/<textarea\b/g) || [];
    // 标题 + 列表 + 引用 + 代码 + 正文 = 5 个文本输入载体，另有分割线块
    expect(textareas.length).toBe(5);
    expect(editor).toContain(':value="block.text"');
    expect(editor).toContain(':auto-height="true"');
    expect(editor).toContain('block.kind == RICH_HEADING');
    expect(editor).toContain('block.kind == RICH_LIST');
    expect(editor).toContain('block.kind == RICH_QUOTE');
    expect(editor).toContain('block.kind == RICH_CODE');
    expect(editor).toContain('block.kind == RICH_DIVIDER');
  });

  it('五格式工具栏固定单行紧凑中文按钮：标题/列表/引用/代码/分割线 + 撤销/重做', () => {
    expect(editor).toContain("{ kind: RICH_HEADING, label: '标题' }");
    expect(editor).toContain("{ kind: RICH_LIST, label: '列表' }");
    expect(editor).toContain("{ kind: RICH_QUOTE, label: '引用' }");
    expect(editor).toContain("{ kind: RICH_CODE, label: '代码' }");
    expect(editor).toContain("{ kind: RICH_DIVIDER, label: '分割线' }");
    expect(editor).toContain('{{ btn.label }}');
    expect(editor).not.toContain("glyph: 'H'");
    expect(editor).not.toContain("glyph: '≡'");
    expect(editor).not.toContain("glyph: '❝'");
    expect(editor).not.toContain("glyph: '</>'");
    expect(editor).not.toContain("glyph: '—'");
    expect(editor).toContain('@click="onFormatTap(btn.kind)"');
    expect(editor).toContain('@click="onHistory(false)"');
    expect(editor).toContain('@click="onHistory(true)"');
    // 紧凑化：工具按钮不再是占满一格的 88rpx 方块；命中盒仍 ≥88rpx
    expect(style).toMatch(/\.rte-tool-hit\s*\{[^}]*width:\s*88rpx;\s*min-height:\s*88rpx;/);
    expect(style).toMatch(/\.rte-tool\s*\{[^}]*width:\s*72rpx;\s*min-height:\s*68rpx;/);
    expect(style).not.toContain('.toolbar-item');
  });

  it('编辑区白底/浅底，不是深灰禁用态；代码块用浅底圆角代码区', () => {
    expect(style).toMatch(/\.rte-canvas\s*\{[^}]*background-color:\s*\$text-color-inverse;/);
    expect(style).toMatch(/\.rte-text\s*\{[^}]*background-color:\s*transparent;/);
    expect(style).toMatch(/\.rte-code-wrap\s*\{[^}]*background-color:\s*\$md-code-bg;/);
    expect(style).toMatch(/\.rte-code\s*\{[^}]*font-family:\s*\$md-font-code;/);
  });

  it('字数统计放在编辑区域右下方（counter-row 右对齐）', () => {
    expect(editor).toContain('class="rte-counter-row"');
    expect(style).toMatch(/\.rte-counter-row\s*\{[^}]*justify-content:\s*flex-end;/);
    expect(editor).toContain('{{ contentLength }}');
  });

  it('输入/格式/撤销/图片事件接的是真实现纯函数，不留 stub', () => {
    expect(script).toContain('updateRichText(blocks.value, rowId, value)');
    expect(script).toContain('formatRichBlocks(blocks.value, activeId.value, kind)');
    expect(script).toContain('insertRichDivider(blocks.value, activeId.value)');
    expect(script).toContain('stepRichHistory(history.value, current, redo)');
    expect(script).toContain('recordRichHistory(history.value, snapshot, key, Date.now())');
    expect(script).not.toContain('void rowId');
    expect(editor).toContain('@input="onBlockInput(block.rowId, $event as InputEvent)"');
    expect(editor).toContain(':focus="block.focus"');
    expect(script).toContain("(e: 'update:content', value: string): void");
    expect(script).toContain("emit('add-image')");
    expect(script).toContain("emit('remove-image', index)");
    expect(script).toContain("emit('preview-image', index)");
  });

  it('历史纯文本帖不套格式工具栏，整段原样编辑、原样保存', () => {
    expect(script).toContain("const isPlain = computed<boolean>(() : boolean => props.format != 'markdown')");
    expect(editor).toContain('<view v-if="!isPlain" class="rte-toolbar">');
    expect(script).toContain('createRichPlainDraft(next)');
    expect(script).toContain('serializeRichPlainBlocks(blocks.value)');
    expect(script).toContain('const res : RichChangeResult = updateRichText');
  });

  it('位置保护：重新挂载只改样式不重建文档，focus 请求等原生回焦才生效、不盲目重发真值', () => {
    expect(script).toContain('const res : RichChangeResult = formatRichBlocks');
    expect(script).toContain('blocks.value = res.blocks');
    expect(script).toContain('focusTargetId.value = id');
    expect(script).toContain('onRowBlur');
    expect(script).toContain("if (focusedRowId.value != rowId) return");
    expect(script).toContain('onRowFocus');
    expect(script).toContain('nextTick(');
  });

  it('两条业务提示保留：属地披露 + Markdown 边界提示', () => {
    expect(script).toContain('FORUM_REGION_NOTICE');
    expect(script).toContain('FORUM_MARKDOWN_BOUNDARY_NOTICE');
    expect(editor).toContain('v-if="showRegionNotice"');
    expect(editor).toContain('rte-region-notice');
    expect(editor).toContain('rte-boundary-notice');
  });

  it('样式文件是 scss，且不踩 uvue-css 红线（无 gap/var/calc/transition/display:grid/currentColor）', () => {
    expect(editor).toContain('<style lang="scss">');
    expect(editor).toContain("@import './forum-rich-editor.scss';".replace(/'/g, '"'));
    expect(style).not.toContain('gap:');
    expect(style).not.toContain('var(');
    expect(style).not.toContain('calc(');
    expect(style).not.toContain('transition');
    expect(style).not.toContain('display: grid');
    expect(style).not.toContain('currentColor');
    // 共享按压样式后置导入（后写者胜）
    const imp = style.indexOf("@import '../../../styles/forum-press.scss';");
    expect(imp).toBeGreaterThan(style.indexOf('.rte-tool.active {'));
  });
});

describe('发帖页接线：原有发布业务不动', () => {
  it('帖子标题字段仍是独立 input，不混入正文格式', () => {
    expect(createPage).toContain('v-model="title"');
    expect(createPage).toContain('class="post-title"');
  });

  it('表单提交仍是新建 Markdown / 编辑按原格式回传', () => {
    expect(form).toContain('createForumTopicApi(title.value.trim(), content.value.trim(), images.value, selectedCategory.value, FORMAT_MARKDOWN)');
    expect(form).toContain('updateForumTopicApi(editTopicId.value, title.value.trim(), content.value.trim(), images.value, selectedCategory.value)');
    expect(form).toContain('editFormat.value = data.content_format');
  });
});
