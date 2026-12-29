const path = require('path');
const fs = require('fs');
const { runSummaryScenarios, CASE_ZH, SUIT, SUITE_FAIL_LINE, TESTS_LINE, TIME_LINE, DUP_CASE_ONE } = require('./devFinishSummaryFixture');
// ============================================================
// S 系列（#1526，2026-10-04）：`New-TestFailureSummary` 的**行为级**守护
//
// 为什么是行为守护而不是文本断言（本仓口径：docs/agents/guards.md）：
//   本票要守的是「打开那个文件看得见什么」—— 失败用例名、`Tests:` / `Time:` 行、≤2 KB 的承诺、
//   绿跑不产。这四件事**全都不体现在源码字面量上**：把 `^\s*Tests:` 那条 break 删掉、
//   把预算判断写反、把「绿跑直接返回」写成「照样落盘」，源码里该有的字一个都没少，
//   产物却已经不是那件东西。⇒ 只能**真执行它、真读它写出来的文件**。
//
// 怎么执行（先例：scripts/lib/process-capture.ps1 + utils/hxLaunchDetachBehavior.test.js）：
//   用 AST 把 `scripts/dev-finish.ps1` 里的**函数定义**抽出来 `Invoke-Expression` 进一个临时
//   驱动脚本，然后**直接调** `New-TestFailureSummary`。
//   ⚠️ 为什么不能像 capabilitySurfaceBehavior 的 H7 那样「跑真脚本」：H7 走的是 `-DryRun`，
//   它在单元测试那一步**之前**就 `exit 0`。真跑到那一步就会 `npx jest --testPathPattern <真源 pattern>`，
//   而 pattern 里有 `devFinish` ⇒ 嵌套 jest 会再跑**本文件** ⇒ 本守护再 spawn 一次 dev-finish ⇒
//   自递归直到超时。这不是「偷懒用 AST」，是这条路径**结构上不可用作守护**：
//   调用点（`exit 1` 之前落盘、`Write-Host` 出路径、绿跑不产）的端到端验收由本票的**成对人工取证**
//   承担（必红一次真跑到退出码 1 并留下摘要文件；必绿一次证明不落盘），见 PR 正文。
//
// 判别力：**逐条改坏被测物、跑本套件取红**，2026-10-04 三批实测（每批做完即还原，还原前后 sha256
// 逐字一致：一、二批针对去重前的文件形态，BASE=65E401B6…7206；第三批针对去重后的形态，
// BASE=0FD358B8…67F9；取证脚本 `.scratch/1526/mutation.ps1` / `mutation2.ps1` / `mutation3.ps1`）。
// 下面每行左边是被改坏的那一处，右边是**实际报红的用例**（不是推演）：
//   去掉 `$ExitCode -eq 0` 的提前返回        ⇒ S1 红（绿跑产出了文件）
//   删掉汇总行的那条 break                   ⇒ S2 红（`Tests:` 在文件里出现两次）
//   字节预算的 while 写死成假                 ⇒ S3 红（超预算且不吭声）
//   去掉「丢了多少条」的说明                  ⇒ S3 红（静默截断）
//   把 Missing 的第三项登记成空串             ⇒ S4 红（缺了什么不再有名有姓）
//   去掉超预算后的硬裁剪兜底                  ⇒ S5 红（预算承诺被破）
//   汇总段整段不产出                          ⇒ S2 / S3 / S6 同时红（总量面在三处被断言）
//   把汇总段挪到用例段之后（内容一字不动）      ⇒ **只有 S2 红**（顺序断言在 S2；S6 不红 ——
//     条目裁剪循环丢的是套件与用例，汇总段不在可丢集合里，所以「挪动」动不到 S6 的判据；
//     第三批随 assemble 结构改动**重跑过**这条，读数不变）
//   失败套件行不做去重                        ⇒ **只有 S7 红**（写成「共 2 个失败套件」）
//   失败用例条目不做去重                      ⇒ **只有 S7 红**（同块两份 ⇒ 5 条 vs `Tests: 2 failed`）
//   `● Console` 不分流、算进失败用例           ⇒ **只有 S7 红**（noteCount 归零、caseCount 变 3）
//   ⚠️ 一批里有一条**改不动语义**的变异（把 break 换成 continue）跑成全绿：夹具中汇总块之后
//     只剩空行，两种写法的采集结果相同 ⇒ 那是**等价变异**，不能算「守护漏了」，
//     但也说明「全绿」本身不证明变异生效 —— 所以每条都按名字取了红。
//   ⚠️ 反向的坑（改**脚本**时踩到，2026-10-04）：`dev-finish.ps1` 里任何注释写了「Step + 步骤号」
//     那个字面量，都会让**同文件的 F2**（判 `Step N` 串首次出现位置单调递增）报红，红因是
//     「步骤顺序错了」而实际只动了注释。⇒ 指代步骤请写步骤名（「单元测试」），别写字面量。
//
// 运行前提：需要 `pwsh`（PowerShell 7）。**不可用时 fail-closed 抛错，不 skip**。
// ============================================================

describe('New-TestFailureSummary 失败摘要（#1526，行为级：真执行被测函数、断言它写出的文件）', () => {
  let ctx;

  beforeAll(() => {
    ctx = runSummaryScenarios();
  }, 200000);

  afterAll(() => {
    // 常驻/句柄未释放时 rmSync 会 EPERM —— 这是测试自身的收尾问题，不该把用例判红（先例同文件）
    if (!ctx) return;
    try {
      fs.rmSync(ctx.dir, { recursive: true, force: true });
    } catch {
      // 留给 OS 临时目录清理
    }
  });

  test('S1: 绿跑不落盘（exit 0 ⇒ 返回空且**不碰文件系统**，连父目录都不建）', () => {
    const g = ctx.parsed.green;
    expect(g.thrown).toBe(null);
    expect(g.isNull).toBe(true);
    // 绿跑产文件 = 造一份「看起来像证据」的镜像，正是本仓防的形态
    expect(g.exists).toBe(false);
    expect(g.fileBytes).toBe(-1);
    // 父目录也没被建出来（`New-Item -Force` 只在真要落盘的那条路径上）
    expect(fs.existsSync(path.join(ctx.dir, 'green-dir-should-not-exist'))).toBe(false);
  });

  test('S2: 失败摘要里真有「哪个套件 / 哪条用例 / 为什么红」+ Tests: 行 + Time: 行', () => {
    const f = ctx.parsed.fail;
    expect(f.thrown).toBe(null);
    expect(f.isNull).toBe(false);
    expect(f.exists).toBe(true);
    expect(f.content).toContain(CASE_ZH); // 中文用例名整条活着（裁剪/编码链没把它变成乱码）
    // `›`（U+203A）是这条链上最容易被换码的一个字，单独钉一下**函数本体**的读写面：
    // 夹具从 node 写成 UTF-8 JSON ⇒ pwsh 按 UTF-8 读 ⇒ 函数按 UTF-8 无 BOM 写文件，三段里
    // 任何一段按本机代码页（gb2312）走，这里拿到的就是形近字而不是 `›`。
    // ⚠️ 这一条**守不到**脚本顶部那行 `[Console]::OutputEncoding` —— 它守的是**子进程输出进内存**
    // 那一刻的解码，而本守护是 AST 抽函数、输入来自 JSON 文件，不经过控制台码页。那一半由
    // 本票的**真链路人工取证**兜（真跑一次 dev-finish 到失败分支，摘要文件里的 `›` 与中文必须完好，
    // 产物随 PR 附上）；写在这里当已守 = 把没判的东西报成判了。
    expect(f.content).toContain(SUIT);
    expect(f.content).toContain(SUITE_FAIL_LINE);
    expect(f.content).toContain('Expected: 31'); // 「为什么红」那一层
    expect(f.content).toContain(TESTS_LINE);
    expect(f.content).toContain(TIME_LINE);
    // 汇总行**只能出现一次**：判据行的采集若把汇总块也吃掉，这里就是两次（S2 的变异面）
    expect((f.content.match(/Tests:/g) || []).length).toBe(1);
    expect(f.suiteCount).toBe(1);
    expect(f.caseCount).toBe(3); // 默认 reporter 两条 + verbose 一条
    expect(f.missing).toBe('');
    // 段落顺序是**判据**不是排版，两条机制各管一头：①条目裁剪循环（超预算时先丢用例、再丢套件，
    // 汇总段不在可丢集合里 ⇒ S6 用 97 个套件的洪水验这一端）；②硬裁剪兜底只保头不保尾
    // （汇总排在最前 ⇒ `Tests:` / `Time:` 不会被字节裁剪砍掉，S5 验这一端）。
    // 变异实测：把汇总段挪到用例段之后（内容一字不动）⇒ 本条红；S6 不红（机制①压根不看顺序）。
    expect(f.content.indexOf('汇总：')).toBeLessThan(f.content.indexOf('失败套件'));
    expect(f.content.indexOf('失败套件')).toBeLessThan(f.content.indexOf('失败用例'));
    // 落盘字节数 = 返回对象报的字节数（无 BOM、无编码链加的字）
    expect(f.bytes).toBe(f.fileBytes);
    expect(f.bytes).toBeLessThanOrEqual(2048);
    // #1996：干净树（未传 DirtyFiles / 没有未提交改动）⇒ 脏树关联段与 stash 首行提示都不出现。
    // 这一段只作可见性，没有脏树就不该给读者增加噪声（票面验收②的「不出现」那一支）。
    expect(f.content).not.toContain('可能相关');
    expect(f.content).not.toContain('git stash');
  });

  test('S3: 60 条长用例名 ⇒ 仍 ≤2 KB，且**明说**丢了多少条（静默截断＝换一种看不见）', () => {
    const m = ctx.parsed.manyCases;
    expect(m.caseCount).toBe(60);
    expect(m.bytes).toBeLessThanOrEqual(2048);
    expect(m.bytes).toBe(m.fileBytes);
    expect(m.keptCases).toBeLessThan(m.caseCount);
    expect(m.droppedCases).toBe(m.caseCount - m.keptCases);
    expect(m.truncated).toBe(false); // 是靠整条丢弃收敛的，不是硬裁字符
    expect(m.content).toContain('未列出');
    expect(m.content).toContain(`共 ${m.caseCount} 条`);
    // 被丢弃不能把总量面一起丢掉：Tests:/Time: 必须还在
    expect(m.content).toContain(TESTS_LINE);
    expect(m.content).toContain(TIME_LINE);
  });

  test('S4: 输出里没有可抓的结构 ⇒ 文件里就写着「没抓到什么」，不许静默产出一份空表头', () => {
    const n = ctx.parsed.noStructure;
    expect(n.exists).toBe(true);
    expect(n.suiteCount).toBe(0);
    expect(n.caseCount).toBe(0);
    expect(n.missing.split('|')).toEqual(['Tests 汇总行', 'Time 汇总行', '失败套件 / 失败用例名']);
    expect(n.content).toContain('警告');
    expect(n.content).toContain('没抓到');
  });

  test('S5: 预算小到连表头都装不下 ⇒ 硬裁剪保头不保尾，≤N 字节是承诺不是目标', () => {
    const t = ctx.parsed.tinyBudget;
    expect(t.exists).toBe(true);
    expect(t.truncated).toBe(true);
    expect(t.bytes).toBeLessThanOrEqual(160);
    expect(t.bytes).toBe(t.fileBytes);
    // 砍的是尾部：「这份文件在说什么」的表头必须还在，砍完剩一串用例碎片就没意义了
    expect(t.content).toContain('dev-finish 单元测试失败摘要');
  });

  test('S6b: 逐套件汇总超过预算，仍保留最终统计和失败信息', () => {
    const s = ctx.parsed.perSuite;
    expect(s.thrown).toBe(null);
    expect(s.content).toContain(TESTS_LINE);
    expect(s.content).not.toContain('Tests: 1 passed, 1 total');
    expect(s.keptSuites).toBe(1);
    expect(s.fileBytes).toBeLessThanOrEqual(2048);
  });

  test('S6: 97 个套件一起红（FAIL 行就 ≈4 KB）⇒ 汇总段不在可丢集合里，Tests:/Time: 必须活着', () => {
    const s = ctx.parsed.manySuites;
    expect(s.suiteCount).toBe(97);
    expect(s.bytes).toBeLessThanOrEqual(2048);
    expect(s.keptSuites).toBeLessThan(s.suiteCount);
    expect(s.content).toContain(TESTS_LINE);
    expect(s.content).toContain(TIME_LINE);
  });

  // S7：真链路抓到的那份输出里**同一个套件整块出现两遍**，还混着一条来自通过套件的 `● Console`。
  // 这一条守的是摘要的**计数诚实**：写出来的「共几个套件 / 几条用例」必须对得上 `Tests:` 行说的量，
  // 且 Console 不能被当失败用例 —— 二者都是 #1526 真链路必红那次的**实测缺陷**（去重前该场景报
  // 「共 2 个失败套件 / 5 条失败用例」，而同一份输出的 `Tests: 2 failed` 说只有两条）。
  test('S7: 同一块详情出现两遍 + 一条 Console ⇒ 套件/用例各计一次，Console 单列不进用例段', () => {
    const d = ctx.parsed.dupAndConsole;
    expect(d.thrown).toBe(null);
    expect(d.exists).toBe(true);
    // 采集面：重复的那一份要**被看见**（计数为 1），否则「去重生效」与「夹具只有一份」读不出区别
    expect(d.suiteCount).toBe(1);
    expect(d.dupSuites).toBe(1);
    expect(d.caseCount).toBe(2);
    expect(d.dupEntries).toBe(2);
    // Console 归到「套件级说明」，不占用例名额
    expect(d.noteCount).toBe(1);
    expect(d.keptNotes).toBe(1);
    // 产物面：整份文件里 FAIL 行与每条判据行都只剩一遍
    expect((d.content.match(/FAIL utils\/contractTestPatternBehavior\.test\.js/g) || []).length).toBe(1);
    expect((d.content.match(/Tests:/g) || []).length).toBe(1);
    expect((d.content.match(/levelDetect\|envCheck/g) || []).length).toBe(1);
    expect(d.content).toContain(DUP_CASE_ONE);
    // 写给人看的总量措辞用的是**去重后**的数
    expect(d.content).toContain('共 1 个');
    expect(d.content).toContain('共 2 条');
    // Console 那条的**说明行**还在（不是只剩个标题），且它排在用例段之后 ⇒ 用例段里没有它
    expect(d.content).toContain('[refreshGate] refresh runner failed: Error: boom');
    expect(d.content.indexOf('套件级说明')).toBeGreaterThan(d.content.indexOf('失败用例'));
    expect(d.content.indexOf('[refreshGate]')).toBeGreaterThan(d.content.indexOf('套件级说明'));
    expect(d.content.indexOf('套件级说明')).toBeGreaterThan(d.content.indexOf('失败套件'));
    expect(d.truncated).toBe(false);
    expect(d.bytes).toBe(d.fileBytes);
    expect(d.bytes).toBeLessThanOrEqual(2048);
    expect(d.missing).toBe('');
  });

  // #1996：脏树假红（#1989 的真实事故形态）——摘要要指认「失败套件 ↔ 未提交改动」，
  // 但**只作可见性**：措辞固定「可能相关，不作判据」，判定仍只看 exit code。
  // 两条命中规则各一条样本：① agentsLayeringContract ↔ AGENTS.md（camelCase token）；
  // ② fooGuard 源码点名 config/widget.md（套件名与文件名不共享 token，只靠「读真实文件的守护」规则）。
  test('S8: 脏树关联（#1996）：失败套件 ↔ 未提交改动 + 首行 stash 提示，措辞标「可能相关，不作判据」', () => {
    const d = ctx.parsed.dirtyAssoc;
    expect(d.thrown).toBe(null);
    expect(d.exists).toBe(true);
    // 首行提示：脏树假红的处置是 stash / 提交后复跑，不是改代码
    expect(d.content.startsWith('若为脏树所致')).toBe(true);
    expect(d.content).toContain('git stash');
    expect(d.content).toContain('不要当代码回归修');
    // 关联段：真实案例那一行必须整条活着（套件名 + dirty 文件 + 命中理由）
    expect(d.content).toContain('可能相关，不作判据');
    expect(d.content).toMatch(/utils\/agentsLayeringContract\.test\.js（1 个）：/);
    expect(d.content).toContain('- M AGENTS.md（套件名 token 命中：agents）');
    // 第二条命中规则：守护源码点名 dirty 文件
    expect(d.content).toMatch(/utils\/fooGuard\.test\.js（1 个）：/);
    expect(d.content).toContain('- M config/widget.md（守护源码点名该文件）');
    // 没关联上的脏文件也要可见（否则读者仍不知道树是脏的）
    expect(d.content).toContain('未匹配到失败套件的改动');
    expect(d.content).toContain('unrelated/notes.txt');
    // 体积承诺不破
    expect(d.bytes).toBe(d.fileBytes);
    expect(d.bytes).toBeLessThanOrEqual(2048);
  });
});
