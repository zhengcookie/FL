const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFileSync } = require('child_process');
const { readText } = require('./utsHarness');
const ROOT = path.join(__dirname, '..');
const SCRIPT_REL = 'scripts/dev-finish.ps1';
/** 字形用字符码拼，不放裸字形进源码（编辑链会吃掉；与脚本里 `\uXXXX` 同一条纪律）。 */
const BULLET = String.fromCharCode(0x25cf); // jest 默认 reporter 的失败用例标记
const VERBOSE_X = String.fromCharCode(0x2715); // verbose reporter 的失败标记
const SUIT = String.fromCharCode(0x203a); // 套件名与用例名之间的分隔符

const CASE_ZH = `签到日历契约 ${SUIT} 中文用例名：月末格子应落在本周`;
const SUITE_FAIL_LINE = 'FAIL utils/checkinCalendar.test.js (8.405 s)';
// 第七个场景（dupAndConsole）里被**重复两次**的那条 FAIL 行；提到模块作用域是让 S7 能拿同一串去数。
const DUP_FAIL_LINE = 'FAIL utils/contractTestPatternBehavior.test.js (6.565 s)';
const DUP_CASE_ONE = `Q-A 契约测试 pattern 唯一真源 ${SUIT} P1: 逐字一致`;
const TESTS_LINE = 'Tests:       22 failed, 979 passed, 1001 total';
const TIME_LINE = 'Time:        140.697 s';

function powershellExe() {
  return 'pwsh';
}

function psArgs(extra) {
  const args = ['-NoProfile', '-NonInteractive'];
  if (process.platform === 'win32') args.push('-ExecutionPolicy', 'Bypass', '-OutputFormat', 'Text');
  return args.concat(extra);
}

/** 七个场景的输入。**全部喂合成输出**（ADR-0019 §⑤：判据不读工作树真源），但形状取自
 *  真跑一次 jest 抓到的输出（`.ci-verify/unit-*.log`）：`FAIL <路径>` / `  ● <套件> › <用例>` /
 *  `Test Suites:` / `Tests:` / `Time:`，且实测**无 ANSI 转义**（非 TTY 下 jest 不上色）。
 *  第七个（`dupAndConsole`）的形状不是编的：它是 #1526 真链路必红那次抓到的输出形态 ——
 *  同一份输出里**一个套件的整块详情出现两遍**（`.scratch/1526/full-raw.txt` 第 15 与 189 行是同一条
 *  `FAIL` 行），而 `Tests: 2 failed` 只有一遍 ⇒ 去重前摘要会写「共 2 个失败套件 / 5 条失败用例」，
 *  同场还混进一条 `● Console`（来自**通过**的套件的日志块），去重/分流前被当成失败用例计数。 */
function scenarios(dir) {
  const failOutput = [
    SUITE_FAIL_LINE,
    `${BULLET} ${CASE_ZH}`,
    '      expect(received).toBe(expected) // Object.is equality',
    '      Expected: 31',
    `${BULLET} 另一个套件 ${SUIT} 另一条用例`,
    '',
    '      Expected: true',
    `${VERBOSE_X} 仅 verbose 形态的用例名`,
    'Test Suites: 1 failed, 96 passed, 97 total',
    TESTS_LINE,
    TIME_LINE,
  ].join('\r\n');

  const manyCases = [];
  for (let i = 1; i <= 60; i++) {
    manyCases.push(`${BULLET} 套件${i} ${SUIT} 第 ${i} 条失败用例，名字刻意取得很长以便把预算撑爆，看是否从尾部丢弃并明说`);
  }
  manyCases.push(TESTS_LINE, TIME_LINE);

  const manySuites = [];
  for (let i = 1; i <= 97; i++) {
    manySuites.push(`FAIL utils/someQuiteLongSuiteName${i}.test.js (${i}.${i} s)`);
  }
  manySuites.push('Test Suites: 97 failed, 97 total', TESTS_LINE, TIME_LINE);

  const oneCase = [`${BULLET} 某套件 ${SUIT} 某用例`, TESTS_LINE, TIME_LINE].join('\r\n');

  // 真链路抓到的形态：FAIL 行 + 一条 `● Console`（来自别的**通过**套件）+ 两条失败用例块，
  // 然后整块（FAIL 行与两个用例块，**不含** Console）再来一遍，最后汇总三行只有一遍。
  const dupFailLine = DUP_FAIL_LINE;
  const dupConsoleBlock = [
    `${BULLET} Console`,
    '      console.warn',
    '      [refreshGate] refresh runner failed: Error: boom',
  ];
  const dupCaseOne = [
    `${BULLET} ${DUP_CASE_ONE}`,
    '      expect(received).toBe(expected) // Object.is equality',
    '      Expected: "levelDetect|envCheck"',
  ];
  const dupCaseTwo = [
    `${BULLET} Q-A 契约测试 pattern 唯一真源 ${SUIT} P2: 无空格`,
    '      - Expected  - 1',
  ];
  const dupAndConsole = [
    dupFailLine, ...dupConsoleBlock, ...dupCaseOne, ...dupCaseTwo,
    dupFailLine, ...dupCaseOne, ...dupCaseTwo,
    'Test Suites: 1 failed, 31 passed, 32 total',
    TESTS_LINE,
    TIME_LINE,
  ].join('\r\n');

  // #1996：脏树关联场景。夹具取自 #1989 的真实形态（未提交的 AGENTS.md 让
  // agentsLayeringContract 的 L2 判红），外加一条「守护源码点名 dirty 文件」的规则样本：
  // fooGuard 与 config/widget.md 不共享 token，只靠「守护源码逐字点名」才能关联上。
  const dirtyProj = path.join(dir, 'dirty-assoc-proj');
  fs.mkdirSync(path.join(dirtyProj, 'utils'), { recursive: true });
  fs.writeFileSync(path.join(dirtyProj, 'utils', 'fooGuard.test.js'), '// 这个守护读 config/widget.md\n', 'utf8');
  const dirtyAssoc = [
    'FAIL utils/agentsLayeringContract.test.js (7.421 s)',
    `${BULLET} agentsLayeringContract ${SUIT} L2 不抄写（例外登记须精确）`,
    '      Expected: []',
    'FAIL utils/fooGuard.test.js (1.234 s)',
    `${BULLET} fooGuard ${SUIT} 读真实文件`,
    '      Expected: "config/widget.md"',
    'Test Suites: 2 failed, 0 passed, 2 total',
    'Tests: 2 failed, 2 total',
    TIME_LINE,
  ].join('\r\n');
  const spec = {
    green: { output: failOutput, exitCode: 0, maxBytes: 2048 },
    fail: { output: failOutput, exitCode: 1, maxBytes: 2048 },
    manyCases: { output: manyCases.join('\r\n'), exitCode: 1, maxBytes: 2048 },
    manySuites: { output: manySuites.join('\r\n'), exitCode: 1, maxBytes: 2048 },
    perSuite: { output: 'Test Suites: 1 passed, 1 total\nTests: 1 passed, 1 total\nTime: 1 s\n'.repeat(159) + '    at fail (utils/noise.test.js:12:3)\n' + failOutput, exitCode: 1, maxBytes: 2048 },
    noStructure: { output: `E${'x'.repeat(6000)}`, exitCode: 1, maxBytes: 2048 },
    tinyBudget: { output: oneCase, exitCode: 1, maxBytes: 160 },
    dupAndConsole: { output: dupAndConsole, exitCode: 1, maxBytes: 2048 },
    dirtyAssoc: {
      output: dirtyAssoc,
      exitCode: 1,
      maxBytes: 2048,
      dirtyFiles: [' M AGENTS.md', ' M config/widget.md', '?? unrelated/notes.txt'],
      projectDir: dirtyProj,
    },
  };
  for (const [name, sc] of Object.entries(spec)) {
    sc.path = path.join(dir, `${name}.txt`); // eslint-disable-line no-param-reassign
    // #1996：默认无未提交改动 / 无项目根 ⇒ 既有场景的产物形状逐字节不变。
    if (!sc.dirtyFiles) sc.dirtyFiles = []; // eslint-disable-line no-param-reassign
    if (!sc.projectDir) sc.projectDir = ''; // eslint-disable-line no-param-reassign
  }
  // 绿跑那条**故意**放进一个不存在的子目录：这样「不碰文件系统」是可断言的事实
  // （父目录有没有被建出来），而不是只靠「文件不在」这种目录本来就在的弱断言。
  spec.green.path = path.join(dir, 'green-dir-should-not-exist', 'green.txt');
  return spec;
}

/**
 * 一次性真跑七个场景：AST 抽函数定义 ⇒ 调 `New-TestFailureSummary` ⇒ 把返回对象**与落盘文件内容**
 * 写成 JSON 交给 node 断言。
 * 为什么一趟跑完而不是每条用例起一个 pwsh：③ 门是 `jest -i` 串行全量，进程启动成本按套件计更划算，
 * 而七个场景共享同一份 AST 抽取 ⇒ 判别力不变、白等的时间省掉。
 */
function runSummaryScenarios() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'devfinish-1526-'));
  const inputPath = path.join(dir, 'input.json');
  const resultPath = path.join(dir, 'result.json');
  const harness = path.join(dir, 'harness.ps1');
  fs.writeFileSync(inputPath, JSON.stringify({
    script: path.join(ROOT, SCRIPT_REL),
    cases: scenarios(dir),
  }), 'utf8');

  const body = [
    '$ErrorActionPreference = \'Stop\'',
    "try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }",
    '$OutputEncoding = [System.Text.Encoding]::UTF8',
    'Set-StrictMode -Version Latest',
    `$spec = [System.IO.File]::ReadAllText('${inputPath}', [System.Text.Encoding]::UTF8) | ConvertFrom-Json`,
    '$src = [System.IO.File]::ReadAllText($spec.script, [System.Text.Encoding]::UTF8)',
    '$tokens = $null',
    '$errors = $null',
    '$ast = [System.Management.Automation.Language.Parser]::ParseInput($src, [ref]$tokens, [ref]$errors)',
    'if (@($errors).Count -gt 0) { throw (\'dev-finish.ps1 解析失败（行号）：\' + ((@($errors) | ForEach-Object { $_.Extent.StartLineNumber }) -join \',\')) }',
    '$fns = $ast.FindAll({ param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] }, $true)',
    'if (@($fns | Where-Object { $_.Name -eq \'New-TestFailureSummary\' }).Count -ne 1) { throw \'New-TestFailureSummary 没有被抽到（被改名 / 被拆走 / 定义形态变了）\' }',
    'foreach ($f in $fns) { Invoke-Expression $f.Extent.Text }',
    '$out = [ordered]@{}',
    'foreach ($p in $spec.cases.PSObject.Properties) {',
    '  $sc = $p.Value',
    '  $r = $null',
    '  $thrown = $null',
    '  try {',
    '    $r = New-TestFailureSummary -Output $sc.output -Path $sc.path -ExitCode ([int]$sc.exitCode) -MaxBytes ([int]$sc.maxBytes) -DirtyFiles @($sc.dirtyFiles) -ProjectDir $sc.projectDir',
    '  } catch {',
    '    $thrown = $_.Exception.Message',
    '  }',
    '  $exists = Test-Path -LiteralPath $sc.path',
    '  $bytes = -1',
    '  $content = \'\'',
    '  if ($exists) { $bytes = ([System.IO.File]::ReadAllBytes($sc.path)).Length; $content = [System.IO.File]::ReadAllText($sc.path, [System.Text.Encoding]::UTF8) }',
    '  $out[$p.Name] = @{',
    '    thrown = $thrown',
    '    isNull = ($null -eq $r)',
    '    exists = $exists',
    '    fileBytes = $bytes',
    '    content = $content',
    '    bytes = $(if ($null -ne $r) { $r.Bytes } else { -1 })',
    '    truncated = $(if ($null -ne $r) { $r.Truncated } else { $false })',
    '    suiteCount = $(if ($null -ne $r) { $r.SuiteCount } else { -1 })',
    '    caseCount = $(if ($null -ne $r) { $r.CaseCount } else { -1 })',
    '    noteCount = $(if ($null -ne $r) { $r.NoteCount } else { -1 })',
    '    keptSuites = $(if ($null -ne $r) { $r.KeptSuites } else { -1 })',
    '    keptCases = $(if ($null -ne $r) { $r.KeptCases } else { -1 })',
    '    keptNotes = $(if ($null -ne $r) { $r.KeptNotes } else { -1 })',
    '    droppedSuites = $(if ($null -ne $r) { $r.DroppedSuites } else { -1 })',
    '    droppedCases = $(if ($null -ne $r) { $r.DroppedCases } else { -1 })',
    // 去重计数的**取值面**要在守护里可读：产品缺陷（同一 FAIL 块被算两遍）只有靠这两个数才能
    // 和「摘要写了几套几例」区分开 —— 只断言最终数字，就把「去重生效」和「夹具本来就只有一份」
    // 混成同一个读数了（S7 的判别力依赖这两项）。
    '    dupSuites = $(if ($null -ne $r) { $r.DupSuites } else { -1 })',
    '    dupEntries = $(if ($null -ne $r) { $r.DupEntries } else { -1 })',
    // Missing 走 `|` 连接的**字符串**而不是 JSON 数组：PowerShell 的 `ConvertTo-Json` 会把空数组
    // 序列化成 `null`（实测踩过 —— 于是断言 `toEqual([])` 对着 `null` 红，而红的是序列化形状、
    // 不是被测函数）。判据面要判「缺了哪几项」，就不该让判据依赖 JSON 数组形状这一层。
    '    missing = $(if ($null -ne $r) { (@($r.Missing) -join \'|\') } else { \'\' })',
    '  }',
    '}',
    `$json = ConvertTo-Json -InputObject $out -Depth 6 -Compress`,
    `[System.IO.File]::WriteAllText('${resultPath}', $json, [System.Text.UTF8Encoding]::new($false))`,
    '$out.Keys -join \',\'',
  ].join('\n');
  fs.writeFileSync(harness, body, 'utf8');

  try {
    execFileSync(powershellExe(), psArgs(['-File', harness]), {
      cwd: ROOT,
      timeout: 180000,
      windowsHide: true,
      maxBuffer: 32 * 1024 * 1024,
    });
  } catch (e) {
    // fail-closed：pwsh 不可用 / 驱动脚本抛错都不能 skip（skip = 本守护在 CI 上永不执行）
    throw new Error(
      'New-TestFailureSummary 驱动脚本跑不起来（pwsh 不可用或脚本抛错，fail-closed 不跳过）：\n'
      + `status=${e.status === undefined ? 'n/a' : e.status}\n`
      + `stdout=${String(e.stdout || '')}\nstderr=${String(e.stderr || e.message || '')}`
    );
  }
  if (!fs.existsSync(resultPath)) {
    throw new Error(`驱动脚本跑完了但没有产出 ${resultPath}（fail-closed：判据面不存在就等于没判）`);
  }
  const parsed = JSON.parse(readText(resultPath));
  return { dir, parsed };
}


module.exports = { runSummaryScenarios, CASE_ZH, SUIT, SUITE_FAIL_LINE, TESTS_LINE, TIME_LINE, DUP_CASE_ONE };
