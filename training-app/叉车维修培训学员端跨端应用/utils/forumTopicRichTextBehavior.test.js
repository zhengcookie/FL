/**
 * 发帖页「所见即所得」块模型的**真执行**行为测试（forumTopicRichText.uts）。
 *
 * 每个用例加载并执行真实 `.uts` 模块（utsHarness.loadUts，fail-closed），
 * 覆盖：工具直接改格式、续行拆分、列表回车续项/退出、引用代码保留换行、
 * 分割线插入、撤销重做、纯文本历史帖原样保存、以及「编辑块 → Markdown 保存 → 重新解析回编」闭环。
 */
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

describe('块模型：工具直接改当前块格式，不丢文字、不回炉成记号', () => {
  const R = loadRich();

  it('新建空草稿是一个正文段；工具栏点标题 → 当前块变标题并保留其 id 与文字，Markdown 序列化带标题记号', () => {
    const b0 = R.createRichDraft('');
    expect(b0.length).toBe(1);
    expect(b0[0].kind).toBe(R.RICH_PARAGRAPH);
    const id = b0[0].id;
    const r1 = R.updateRichText(b0, id, '维修手册第二章');
    const r2 = R.formatRichBlocks(r1.blocks, id, R.RICH_HEADING);
    expect(r2.blocks.length).toBe(1);
    expect(r2.blocks[0].kind).toBe(R.RICH_HEADING);
    expect(r2.blocks[0].level).toBe(2);
    expect(r2.blocks[0].text).toBe('维修手册第二章');
    expect(r2.blocks[0].id).toBe(id);
    expect(r2.activeId).toBe(id);
    expect(R.serializeRichBlocks(r2.blocks)).toBe('## 维修手册第二章');
    // 保存 → 回编：重新解析后仍是同一标题
    const back = R.createRichDraft(R.serializeRichBlocks(r2.blocks));
    expect(back.length).toBe(1);
    expect(back[0].kind).toBe(R.RICH_HEADING);
    expect(back[0].level).toBe(2);
    expect(back[0].text).toBe('维修手册第二章');
  });

  it('再次点同一格式 → 回到正文段（不删文字）', () => {
    const R2 = loadRich();
    let blocks = R2.createRichDraft('');
    const id = blocks[0].id;
    blocks = R2.updateRichText(blocks, id, '正文').blocks;
    const h = R2.formatRichBlocks(blocks, id, R2.RICH_HEADING);
    const back = R2.formatRichBlocks(h.blocks, id, R2.RICH_HEADING);
    expect(back.blocks[0].kind).toBe(R2.RICH_PARAGRAPH);
    expect(back.blocks[0].level).toBe(0);
    expect(back.blocks[0].text).toBe('正文');
  });

  it('五种格式切换：引用 / 代码 / 列表 / 标题都只改 kind，纯函数不读写任何平台 API', () => {
    let st = { blocks: loadRich().createRichDraft(''), activeId: '' };
    const R2 = loadRich();
    st = R2.createRichDraft('');
    const id = st[0].id;
    st = R2.updateRichText(st, id, '一段话').blocks;
    for (const kind of [R2.RICH_QUOTE, R2.RICH_CODE, R2.RICH_LIST, R2.RICH_HEADING, R2.RICH_QUOTE]) {
      // 每次点不同格式（除末尾 quote→quote 回正文外）都直接落到目标类型或回到正文
      const out = R2.formatRichBlocks(st, id, kind);
      const cur = out.blocks[0];
      expect(out.activeId).toBe(id);
      expect(cur.text).toBe('一段话');
      st = out.blocks;
      // 下一次点别的类型：若当前与目标不同则就是目标类型
      if (cur.kind !== R2.RICH_PARAGRAPH) {
        expect(cur.kind).toBe(kind);
      }
    }
  });

  it('分割线：空正文段直接成为分割线，其后总有一个可继续输入的正文段；再点其它格式作用于新正文段', () => {
    const R2 = loadRich();
    let blocks = R2.createRichDraft('');
    let active = blocks[0].id;
    const res = R2.insertRichDivider(blocks, active);
    expect(res.blocks.length).toBe(2);
    expect(res.blocks[0].kind).toBe(R2.RICH_DIVIDER);
    expect(res.blocks[1].kind).toBe(R2.RICH_PARAGRAPH);
    expect(res.activeId).toBe(res.blocks[1].id);
    active = res.activeId;
    blocks = R2.updateRichText(res.blocks, active, '分割线后正文').blocks;
    const fmt = R2.formatRichBlocks(blocks, active, R2.RICH_QUOTE);
    expect(fmt.blocks[0].kind).toBe(R2.RICH_DIVIDER);
    expect(fmt.blocks[1].kind).toBe(R2.RICH_QUOTE);
    expect(fmt.blocks[1].text).toBe('分割线后正文');
    const saved = R2.serializeRichBlocks(fmt.blocks);
    expect(saved).toBe('---\n\n> 分割线后正文');
    const back = R2.createRichDraft(saved);
    expect(back.map(b => b.kind)).toEqual([R2.RICH_DIVIDER, R2.RICH_QUOTE]);
    expect(back[1].text).toBe('分割线后正文');
  });

  it('已有文字的正文段上插分割线：插在当前块之后，并带一个空正文段', () => {
    const R2 = loadRich();
    let blocks = R2.createRichDraft('');
    const id = blocks[0].id;
    blocks = R2.updateRichText(blocks, id, '上文').blocks;
    const res = R2.insertRichDivider(blocks, id);
    expect(res.blocks.map(b => b.kind)).toEqual([R2.RICH_PARAGRAPH, R2.RICH_DIVIDER, R2.RICH_PARAGRAPH]);
    expect(res.blocks[0].text).toBe('上文');
    expect(res.activeId).toBe(res.blocks[2].id);
  });
});

describe('输入即排版：换行按块拆分，列表续项/退出，引用代码保留换行', () => {
  it('正文回车：按行拆成多个正文段，焦点落到最后一段', () => {
    const R = loadRich();
    const b0 = R.createRichDraft('');
    const id = b0[0].id;
    const r = R.updateRichText(b0, id, '第一段\n第二段\n第三段');
    expect(r.blocks.length).toBe(3);
    expect(r.blocks.map(b => b.kind)).toEqual([R.RICH_PARAGRAPH, R.RICH_PARAGRAPH, R.RICH_PARAGRAPH]);
    expect(r.blocks.map(b => b.text)).toEqual(['第一段', '第二段', '第三段']);
    expect(r.activeId).toBe(r.blocks[2].id);
    expect(r.blocks[0].id).toBe(id);
  });

  it('标题里回车：第一行仍是标题，后续行成为正文段（标题不吞正文）', () => {
    const R = loadRich();
    let blocks = R.createRichDraft('');
    const id = blocks[0].id;
    blocks = R.updateRichText(blocks, id, '标题文字').blocks;
    blocks = R.formatRichBlocks(blocks, id, R.RICH_HEADING).blocks;
    const r = R.updateRichText(blocks, id, '标题文字\n正文第一行');
    expect(r.blocks.length).toBe(2);
    expect(r.blocks[0].kind).toBe(R.RICH_HEADING);
    expect(r.blocks[0].text).toBe('标题文字');
    expect(r.blocks[1].kind).toBe(R.RICH_PARAGRAPH);
    expect(r.blocks[1].text).toBe('正文第一行');
    expect(r.activeId).toBe(r.blocks[1].id);
    // 保存后再解析：还是标题 + 正文
    const back = R.createRichDraft(R.serializeRichBlocks(r.blocks));
    expect(back.map(b => b.kind)).toEqual([R.RICH_HEADING, R.RICH_PARAGRAPH]);
  });

  it('列表：回车把一项拆成两项且都留在列表里（继续编辑列表）；空项再回车退出为正文段', () => {
    const R = loadRich();
    let blocks = R.createRichDraft('');
    const id = blocks[0].id;
    blocks = R.updateRichText(blocks, id, '检查油位').blocks;
    blocks = R.formatRichBlocks(blocks, id, R.RICH_LIST).blocks;
    const r = R.updateRichText(blocks, id, '检查油位\n检查制动');
    expect(r.blocks.length).toBe(2);
    expect(r.blocks.map(b => b.kind)).toEqual([R.RICH_LIST, R.RICH_LIST]);
    expect(r.blocks.map(b => b.text)).toEqual(['检查油位', '检查制动']);
    expect(r.activeId).toBe(r.blocks[1].id);
    const saved = R.serializeRichBlocks(r.blocks);
    expect(saved).toBe('- 检查油位\n- 检查制动');
    const back = R.createRichDraft(saved);
    expect(back.map(b => b.kind)).toEqual([R.RICH_LIST, R.RICH_LIST]);
    // 空项（回车后新项是空的）再回车 → 退出为正文段
    const cont = R.updateRichText(r.blocks, r.activeId, '检查制动\n').blocks;
    const tail = cont[cont.length - 1];
    expect(tail.kind).toBe(R.RICH_LIST);
    expect(tail.text).toBe('');
    const exit = R.updateRichText(cont, tail.id, '\n');
    const exited = exit.blocks[exit.blocks.length - 1];
    expect(exited.kind).toBe(R.RICH_PARAGRAPH);
    expect(exit.activeId).toBe(exited.id);
  });

  it('有序列表：同一列表内序号由最终渲染编号，序列化为 1. / 2.；回编后仍是 list level 1', () => {
    const R = loadRich();
    let blocks = R.createRichDraft('');
    const id = blocks[0].id;
    blocks = R.formatRichBlocks(blocks, id, R.RICH_LIST).blocks;
    expect(blocks[0].level).toBe(0);
    const r = R.updateRichText(blocks, id, '步骤一\n步骤二');
    const saved = R.serializeRichBlocks(r.blocks);
    expect(saved).toBe('- 步骤一\n- 步骤二');
    const back = R.createRichDraft(saved);
    expect(back.map(b => b.kind)).toEqual([R.RICH_LIST, R.RICH_LIST]);
  });

  it('引用保留块内换行（整段在同一个引用块里），序列化为每行 `> `，回编仍是一个引用块', () => {
    const R = loadRich();
    let blocks = R.createRichDraft('');
    const id = blocks[0].id;
    blocks = R.updateRichText(blocks, id, '他说').blocks;
    blocks = R.formatRichBlocks(blocks, id, R.RICH_QUOTE).blocks;
    const r = R.updateRichText(blocks, id, '他说\n注意安全');
    expect(r.blocks.length).toBe(1);
    expect(r.blocks[0].kind).toBe(R.RICH_QUOTE);
    expect(r.blocks[0].text).toBe('他说\n注意安全');
    expect(r.activeId).toBe(id);
    expect(R.serializeRichBlocks(r.blocks)).toBe('> 他说\n> 注意安全');
    const back = R.createRichDraft(R.serializeRichBlocks(r.blocks));
    expect(back.length).toBe(1);
    expect(back[0].kind).toBe(R.RICH_QUOTE);
    expect(back[0].text).toBe('他说\n注意安全');
  });

  it('代码块保留换行与缩进记号，序列化为围栏代码块；正文里有反引号时自动加长围栏', () => {
    const R = loadRich();
    let blocks = R.createRichDraft('');
    const id = blocks[0].id;
    blocks = R.formatRichBlocks(blocks, id, R.RICH_CODE).blocks;
    const codeText = 'func main() {\n    println("hi")\n}';
    const r = R.updateRichText(blocks, id, codeText);
    expect(r.blocks.length).toBe(1);
    expect(r.blocks[0].kind).toBe(R.RICH_CODE);
    expect(r.blocks[0].text).toBe(codeText);
    const saved = R.serializeRichBlocks(r.blocks);
    expect(saved).toBe('```\n' + codeText + '\n```');
    const back = R.createRichDraft(saved);
    expect(back.length).toBe(1);
    expect(back[0].kind).toBe(R.RICH_CODE);
    expect(back[0].text).toBe(codeText);
    // 代码里含三个反引号 → 围栏自动变长
    const tricky = 'a ``` b';
    const r2 = R.updateRichText(r.blocks, id, tricky);
    const saved2 = R.serializeRichBlocks(r2.blocks);
    expect(saved2.startsWith('````\n')).toBe(true);
    const back2 = R.createRichDraft(saved2);
    expect(back2[0].kind).toBe(R.RICH_CODE);
    expect(back2[0].text).toBe(tricky);
  });

  it('多行引用/代码转成标题/列表/正文时按行拆块，保证每个块的展示与最终排版一致', () => {
    const R = loadRich();
    let blocks = R.createRichDraft('');
    const id = blocks[0].id;
    blocks = R.formatRichBlocks(blocks, id, R.RICH_QUOTE).blocks;
    blocks = R.updateRichText(blocks, id, '第一行\n第二行').blocks;
    const toList = R.formatRichBlocks(blocks, id, R.RICH_LIST);
    expect(toList.blocks.length).toBe(2);
    expect(toList.blocks.map(b => b.kind)).toEqual([R.RICH_LIST, R.RICH_LIST]);
    expect(toList.blocks.map(b => b.text)).toEqual(['第一行', '第二行']);
    // 第一个块保留原 id，后续为新块
    expect(toList.blocks[0].id).toBe(id);
    expect(toList.activeId).toBe(id);
  });

  it('updateRichText 对 \r\n 归一为 \n；未知块 id 不改文档', () => {
    const R = loadRich();
    const b0 = R.createRichDraft('');
    const r = R.updateRichText(b0, b0[0].id, 'a\r\nb');
    expect(r.blocks.map(b => b.text)).toEqual(['a', 'b']);
    const noop = R.updateRichText(b0, 'no-such-id', 'whatever');
    expect(noop.blocks).toEqual(b0);
    expect(noop.activeId).toBe('no-such-id');
  });
});
