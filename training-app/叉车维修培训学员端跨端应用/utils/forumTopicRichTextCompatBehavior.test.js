const path = require('path');
const { loadUts } = require('./utsHarness');
const { markdownModule, markdownInlineModule } = require('./forumChainHarness');

const RICH_UTS = path.join(__dirname, 'forumTopicRichText.uts');

function loadRich() {
  const md = markdownModule();
  const inline = markdownInlineModule();
  return loadUts(RICH_UTS, {
    parseMarkdown: md.parseMarkdown,
    SUBSET_FORUM: md.SUBSET_FORUM,
    splitInlineRuns: inline.splitInlineRuns,
    inlineRunsPlainText: inline.inlineRunsPlainText,
  });
}


describe('Markdown 历史内容兼容与转义保真', () => {
  const R = loadRich();

  it('历史 Markdown 帖（标题/列表/引用/代码/分割线）解析成对应富文本块，并可再保存回 Markdown', () => {
    const legacy = [
      '## 更换滤芯',
      '',
      '先断电，再拆护板。',
      '',
      '- 打开仓门',
      '- 取下旧滤芯',
      '',
      '> 注意密封圈方向',
      '',
      '```',
      'torque = 25',
      '```',
      '',
      '---',
      '',
      '完成后试车。',
    ].join('\n');
    const blocks = R.createRichDraft(legacy);
    expect(blocks.map(b => b.kind)).toEqual([
      R.RICH_HEADING, R.RICH_PARAGRAPH, R.RICH_LIST, R.RICH_LIST,
      R.RICH_QUOTE, R.RICH_CODE, R.RICH_DIVIDER, R.RICH_PARAGRAPH,
    ]);
    expect(blocks[0].level).toBe(2);
    expect(blocks[0].text).toBe('更换滤芯');
    expect(blocks[2].text).toBe('打开仓门');
    expect(blocks[3].text).toBe('取下旧滤芯');
    expect(blocks[4].text).toBe('注意密封圈方向');
    expect(blocks[5].text).toBe('torque = 25');
    expect(blocks[7].text).toBe('完成后试车。');
    const saved = R.serializeRichBlocks(blocks);
    const back = R.createRichDraft(saved);
    expect(back.map(b => b.kind)).toEqual(blocks.map(b => b.kind));
    expect(back.map(b => b.text)).toEqual(blocks.map(b => b.text));
  });

  it('普通正文里直接键入 Markdown 记号文字（#标题、- 项）不注入反斜杠：保存后文本原样保留、回编不丢字（行首记号会被既有 Markdown 语法视为块记号，属已知边界）', () => {
    const R2 = loadRich();
    let blocks = R2.createRichDraft('');
    const id = blocks[0].id;
    const r = R2.updateRichText(blocks, id, '普通段落\n# 后面这行不是标题\n- 后面这行不是列表');
    expect(r.blocks.map(b => b.kind)).toEqual([R2.RICH_PARAGRAPH, R2.RICH_PARAGRAPH, R2.RICH_PARAGRAPH]);
    const saved = R2.serializeRichBlocks(r.blocks);
    expect(saved).toBe('普通段落\n\n# 后面这行不是标题\n\n- 后面这行不是列表');
    expect(saved.indexOf('\\')).toBe(-1);
    const back = R2.createRichDraft(saved);
    expect(back.map(b => b.text)).toEqual(['普通段落', '后面这行不是标题', '后面这行不是列表']);
  });

  it('标题文字里含 Markdown 转发符也保持原样（不注入反斜杠）', () => {
    const R2 = loadRich();
    let blocks = R2.createRichDraft('');
    const id = blocks[0].id;
    blocks = R2.updateRichText(blocks, id, '5*3 怎么算').blocks;
    blocks = R2.formatRichBlocks(blocks, id, R2.RICH_HEADING).blocks;
    const saved = R2.serializeRichBlocks(blocks);
    expect(saved).toBe('## 5*3 怎么算');
    const back = R2.createRichDraft(saved);
    expect(back[0].kind).toBe(R2.RICH_HEADING);
    expect(back[0].text).toBe('5*3 怎么算');
  });

  it('历史行内记号（**粗体**）回编时保留其文字（当前富文本模型不带行内样式，不丢字）', () => {
    const legacy = '前文 **重点** 后文';
    const blocks = R.createRichDraft(legacy);
    expect(blocks[0].kind).toBe(R.RICH_PARAGRAPH);
    expect(blocks[0].text).toBe('前文 重点 后文');
  });

  it('新建时为空草稿；空标题块/空引用/空列表不产生空 Markdown 记号，只剩空正文时序列化为空串', () => {
    const R2 = loadRich();
    const empty = R2.createRichDraft('   ');
    expect(empty.length).toBe(1);
    expect(empty[0].kind).toBe(R2.RICH_PARAGRAPH);
    let blocks = R2.createRichDraft('');
    const id = blocks[0].id;
    blocks = R2.formatRichBlocks(blocks, id, R2.RICH_HEADING).blocks;
    expect(R2.serializeRichBlocks(blocks)).toBe('');
    const div = R2.insertRichDivider(blocks, id);
    expect(R2.serializeRichBlocks(div.blocks)).toBe('---');
    // 只有分割线 + 空段时内容非空（纯空白不算）
    expect(R2.richPlainLength(div.blocks)).toBe(0);
  });
});

describe('历史纯文本帖（content_format=text）：原样编辑、原样保存，不走 Markdown 解析/转义', () => {
  const R = loadRich();

  it('createRichPlainDraft 整段原样成单个正文段，含换行与 Markdown 记号都不被拆块', () => {
    const raw = '# 旧纯文本标题\n\n- 就这么写的\n  **带缩进**';
    const blocks = R.createRichPlainDraft(raw);
    expect(blocks.length).toBe(1);
    expect(blocks[0].kind).toBe(R.RICH_PARAGRAPH);
    expect(blocks[0].text).toBe(raw);
  });

  it('serializeRichPlainBlocks 原样返回原文：不 trim、不转义、不增删空行', () => {
    const raw = '# 旧纯文本标题\n\n- 就这么写的\n  **带缩进**';
    const blocks = R.createRichPlainDraft(raw);
    expect(R.serializeRichPlainBlocks(blocks)).toBe(raw);
  });

  it('纯文本输入改写整段（不按回车拆块），再保存仍是原文', () => {
    const raw = '第一行\n第二行 # 不是标题';
    let blocks = R.createRichPlainDraft('');
    const next = R.cloneRichBlocks(blocks);
    next[0].text = raw;
    blocks = next;
    expect(R.serializeRichPlainBlocks(blocks)).toBe(raw);
  });
});

describe('撤销 / 重做：快照恢复块与聚焦块，不产生新的可撤销步骤', () => {
  const R = loadRich();

  function snap(blocks, activeId) {
    return { blocks: R.cloneRichBlocks(blocks), activeId: activeId };
  }

  it('每次格式操作前记录快照；撤销回到操作前（旧格式旧文字），重做回到操作后', () => {
    const R2 = loadRich();
    let blocks = R2.createRichDraft('');
    const id = blocks[0].id;
    let h = R2.createRichHistory();
    let active = id;
    // 键入文字
    h = R2.recordRichHistory(h, snap(blocks, active), 'type:' + id, 1000);
    blocks = R2.updateRichText(blocks, active, '检查制动').blocks;
    // 点标题（不同 key 必记快照）
    h = R2.recordRichHistory(h, snap(blocks, active), 'format:heading:1', 2000);
    const fmt = R2.formatRichBlocks(blocks, active, R2.RICH_HEADING);
    blocks = fmt.blocks;
    expect(blocks[0].kind).toBe(R2.RICH_HEADING);
    expect(h.past.length).toBe(2);
    // 撤销 → 回到正文段但有文字
    const undo1 = R2.stepRichHistory(h, snap(blocks, active), false);
    expect(undo1.changed).toBe(true);
    expect(undo1.blocks[0].kind).toBe(R2.RICH_PARAGRAPH);
    expect(undo1.blocks[0].text).toBe('检查制动');
    expect(undo1.history.past.length).toBe(1);
    expect(undo1.history.future.length).toBe(1);
    // 撤销 → 回到空正文
    const undo2 = R2.stepRichHistory(undo1.history, snap(undo1.blocks, undo1.activeId), false);
    expect(undo2.blocks[0].text).toBe('');
    expect(undo2.history.past.length).toBe(0);
    // 已经到头：再撤销不变
    const noop = R2.stepRichHistory(undo2.history, snap(undo2.blocks, undo2.activeId), false);
    expect(noop.changed).toBe(false);
    // 重做两次恢复
    const redo1 = R2.stepRichHistory(undo2.history, snap(undo2.blocks, undo2.activeId), true);
    expect(redo1.blocks[0].text).toBe('检查制动');
    expect(redo1.blocks[0].kind).toBe(R2.RICH_PARAGRAPH);
    const redo2 = R2.stepRichHistory(redo1.history, snap(redo1.blocks, redo1.activeId), true);
    expect(redo2.blocks[0].kind).toBe(R2.RICH_HEADING);
    expect(redo2.blocks[0].text).toBe('检查制动');
    const noopRedo = R2.stepRichHistory(redo2.history, snap(redo2.blocks, redo2.activeId), true);
    expect(noopRedo.changed).toBe(false);
  });

  it('同一块连续键入（同 key，间隔 <800ms）合并成一次撤销；停顿超过阈值或换块后另记一步', () => {
    const R2 = loadRich();
    let blocks = R2.createRichDraft('a');
    const id = blocks[0].id;
    let h = R2.createRichHistory();
    h = R2.recordRichHistory(h, snap(blocks, id), 'type:' + id, 1000);
    blocks = R2.updateRichText(blocks, id, 'ab').blocks;
    h = R2.recordRichHistory(h, snap(blocks, id), 'type:' + id, 1500);
    expect(h.past.length).toBe(1);
    // 距上一次键入（1500）超过 800ms → 另记一步，快照是「提交前的 ab」
    h = R2.recordRichHistory(h, snap(blocks, id), 'type:' + id, 2600);
    expect(h.past.length).toBe(2);
    blocks = R2.updateRichText(blocks, id, 'abc').blocks;
    // 快照记录的是「提交前的状态」：第二笔快照是 'ab'
    const undo = R2.stepRichHistory(h, snap(blocks, id), false);
    expect(undo.blocks[0].text).toBe('ab');
  });

  it('撤销栈上限 60：超出丢掉最旧快照', () => {
    const R2 = loadRich();
    let blocks = R2.createRichDraft('x');
    const id = blocks[0].id;
    let h = R2.createRichHistory();
    for (let i = 0; i < 70; i++) {
      h = R2.recordRichHistory(h, snap(blocks, id), 'k:' + i.toString(), 1000 + i * 2000);
    }
    expect(h.past.length).toBe(R2.RICH_HISTORY_LIMIT);
    expect(h.past.length).toBe(60);
  });

  it('新操作清空重做栈（future）', () => {
    const R2 = loadRich();
    let blocks = R2.createRichDraft('a');
    const id = blocks[0].id;
    let h = R2.createRichHistory();
    h = R2.recordRichHistory(h, snap(blocks, id), 'k1', 1000);
    blocks = R2.updateRichText(blocks, id, 'ab').blocks;
    h = R2.recordRichHistory(h, snap(blocks, id), 'k2', 3000);
    const undo = R2.stepRichHistory(h, snap(blocks, id), false);
    expect(undo.history.future.length).toBe(1);
    // 新操作记录快照后 future 清空
    const afterNew = R2.recordRichHistory(undo.history, snap(undo.blocks, id), 'k3', 5000);
    expect(afterNew.future.length).toBe(0);
  });

  it('撤销到被删块时 activeId 若已不在文档则回退第一个可编辑块', () => {
    const R2 = loadRich();
    const blocks = R2.createRichDraft('');
    let h = R2.createRichHistory();
    const snapshot = { blocks: R2.cloneRichBlocks(blocks), activeId: 'ghost-id' };
    h = R2.recordRichHistory(h, snapshot, 'k', 1000);
    const step = R2.stepRichHistory(h, snap(blocks, 'ghost-id'), false);
    expect(step.changed).toBe(true);
    expect(step.activeId).toBe(blocks[0].id);
  });
});
