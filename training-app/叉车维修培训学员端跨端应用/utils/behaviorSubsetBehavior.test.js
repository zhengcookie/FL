/**
 * 行为腿「受影响子集」的接线与判据（#2034，ADR-0046 步骤 3）—— 行为守护。
 *
 * 为什么真执行：本票要的不是「源码里出现了 `--changed-json`」，而是
 *   ① 映射真能算出子集、两条结构性兜底边（page-set / gate-script）能把「结构性改动」放大成全跑，
 *      而 suite-set 边自 #2312 起只纳入读套件集合者（不再随改测试文件退化成全量）；
 *   ② 子集交给 `Invoke-BehaviorLeg -OnlySuites` 后**只起这几个套件**、且名字对不上时**当场判非绿**；
 *   ③ 子集跑法的机检行**不是** ③ 门全量那一行（`mode=changed` 独立首 token）；
 *   ④ 改动清单的取法能看见**未跟踪**文件（新写的 `.uts` 常常还没 `git add`）。
 * 这些每一条都能「源码写得对但行为不对」，所以：映射部分真跑 node 工具读 JSON，
 * 腿部分用假 jest + 真 `Invoke-BehaviorLeg`（与 #1994 的看门狗守护同一套夹具思路）。
 *
 * 不验的：真 jest 跑真套件的墙钟（那是收口取证，见票面「子集墙钟 vs 全量墙钟」），
 * 以及「子集是否覆盖了该跑的套件」这张映射表本身（由 `docs/design/2019-…报告.md` §6.2 承担）。
 */
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { withUtf8Discipline } = require('./probeSpawn.js');

const ROOT = path.resolve(__dirname, '..');
const TOOL = path.join(ROOT, 'scripts', 'behavior-suite-deps.mjs');
const GUARD_SPLIT = path.join(ROOT, 'scripts', 'lib', 'guard-split.js');
const SCRIPT = path.join(ROOT, 'scripts', 'dev-finish.ps1');
const SUBSET_LIB = path.join(ROOT, 'scripts', 'lib', 'behavior-subset.ps1');
// #2175：Invoke-BehaviorLeg 在函数体内 dot-source 采集层库；被 AST 抽取外置执行时那里 $PSScriptRoot 是空串
// ⇒ 由 harness 在脚本作用域先把**真实库**备好（写法沿用 utils/evidenceCaptureEncodingBehavior.test.js:61-68）。
const CAPTURE_LIB = path.join(ROOT, 'scripts', 'lib', 'process-capture.ps1');

jest.setTimeout(180000);

/** 跑一次映射工具（JSON 面）。改动清单走 stdin —— 与 dev-finish 里的调用形态一致。 */
function toolJson(changed) {
  const r = spawnSync(process.execPath, [TOOL, '--changed-json', '--changed-from', 'stdin'], {
    cwd: ROOT,
    input: changed.join('\n') + '\n',
    encoding: 'utf8',
  });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, json: r.status === 0 ? JSON.parse(r.stdout) : null };
}

// ⚠️ Windows-only：`Invoke-BehaviorLeg` 用 ComSpec 起子进程、`Get-ChangedPathsForSubset` 要 git；
//    ubuntu CI 上没有 pwsh ⇒ 整组 skip 并打印原因（映射部分的两条与平台无关，仍跑）。
const hasPwsh = (() => {
  if (process.platform !== 'win32') return false;
  try {
    execFileSync('pwsh', ['-NoProfile', '-NonInteractive', '-Command', withUtf8Discipline('exit 0')], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();
const describeWin = hasPwsh ? describe : describe.skip;
if (!hasPwsh) {
  // eslint-disable-next-line no-console
  console.warn('[#2034] 跳过子集接线守护：platform=' + process.platform + '（dev-finish.ps1 是 Windows 工具）');
}

const FAKE_JEST = [
  "'use strict';",
  "const fs = require('fs');",
  "const path = require('path');",
  'const dir = __dirname;',
  "if (process.argv.includes('--listTests')) {",
  "  fs.readdirSync(dir).filter((f) => f.endsWith('.test.js')).sort()",
  "    .forEach((f) => console.log(path.join(dir, f)));",
  '  process.exit(0);',
  '}',
  "const at = process.argv.indexOf('--runTestsByPath');",
  'const suite = process.argv[at + 1];',
  "fs.appendFileSync(path.join(dir, 'calls.log'), path.basename(suite) + '\\n');",
  "console.log('Test Suites: 1 passed, 1 total');",
  "console.log('Tests: 2 passed, 2 total');",
  "console.log('Time: 0.05 s');",
  'process.exit(0);',
  '',
].join('\n');

// 真映射的独立夹具：只复制映射器与它唯一的判据源，把仓库放进真实的
// `training-app/叉车维修培训学员端跨端应用/` 子目录，验证收集器交出的仓库相对路径
// 能被真工具消费。空执行器只记录被调起的套件，判「计划 = 实际」而不额外跑假用例。
const BASELINE_JEST = [
  "'use strict';",
  "const fs = require('node:fs');",
  "const path = require('node:path');",
  "const dir = path.join(__dirname, 'baseline-repo', 'training-app', '叉车维修培训学员端跨端应用', 'utils');",
  "if (process.argv.includes('--listTests')) {",
  "  fs.readdirSync(dir).filter((f) => f.endsWith('.test.js')).sort()",
  "    .forEach((f) => console.log(path.join(dir, f)));",
  '  process.exit(0);',
  '}',
  "const at = process.argv.indexOf('--runTestsByPath');",
  'const suite = process.argv[at + 1];',
  "fs.appendFileSync(path.join(__dirname, 'calls.log'), path.basename(suite) + '\\n');",
  "console.log('Test Suites: 1 passed, 1 total');",
  "console.log('Tests: 1 passed, 1 total');",
  "console.log('Time: 0.01 s');",
  'process.exit(0);',
  '',
].join('\n');

const ENTRY_JEST = [
  "const fs = require('node:fs');",
  "const path = require('node:path');",
  'const args = process.argv.slice(2);',
  "const config = args[args.indexOf('--config') + 1];",
  "if (!args.includes('-i') || !['jest.config.unit.js', 'jest.config.behavior.js'].includes(config)) process.exit(97);",
  "const unit = config === 'jest.config.unit.js';",
  'const mode = process.env.FL_CHANGED_FIXTURE;',
  "const suites = fs.readdirSync('utils').filter(f => unit ? f === 'wiringContract.test.js' : f.endsWith('Behavior.test.js'));",
  "if (args.includes('--listTests')) {",
  "  for (const suite of suites) if (mode !== 'empty' || unit) console.log(path.resolve('utils', suite));",
  '  process.exit(0);',
  '}',
  "const suite = unit ? suites[0] : path.basename(args[args.indexOf('--runTestsByPath') + 1]);",
  "fs.appendFileSync(process.env.FL_CHANGED_CALLS, suite + '\\n');",
  "const failed = unit ? mode === 'unit-fail' : mode === 'behavior-fail' && suite === 'alphaBehavior.test.js';",
  "if (failed) console.log('FAIL utils/' + suite);",
  "console.log('Test Suites: 1 ' + (failed ? 'failed' : 'passed') + ', 1 total');",
  "console.log('Tests: 1 ' + (failed ? 'failed' : 'passed') + ', 1 total');",
  "console.log('Time: 0.01 s');",
  'process.exit(failed ? (unit ? 3 : 4) : 0);',
].join('\n');

const FIXTURE_BEHAVIOR = (target) => [
  "'use strict';",
  "const path = require('node:path');",
  "require('child_process');",
  `module.exports = path.join(__dirname, '${target}');`,
  '',
].join('\n');
// 生成 PowerShell 源码列表时，只把夹具行为源的行原样嵌入单引号 here-string。
const fixtureBehaviorSource = FIXTURE_BEHAVIOR('delta.uts');
const fixtureBehaviorLines = fixtureBehaviorSource.trimEnd().split('\n');
if (fixtureBehaviorLines.some((line) => line.startsWith("'@"))) {
  throw new Error('夹具行为源不得包含单引号 here-string 终止符');
}

/**
 * 一次真跑四件事（同一个 harness 进程，省掉四次 pwsh 启动）：
 *   legSubset  —— 假 jest 列 3 个套件、只交 2 个 ⇒ 只这 2 个起进程、planned=2、退出码 0
 *   legMissing —— 交一个清单里没有的名字 ⇒ 非绿 + 逐点点名 + **一个套件都没起**
 *   resultLine —— `Write-UnitGateArtifacts -Mode changed` 的首 token / mode 字段；默认模式逐字不变
 *   subset     —— 真调 `Get-BehaviorSubset`（与 node 工具同源；改动清单固定一份，**不读工作树**）；工具路径不存在 ⇒ Ok=$false
 *   changedGit —— 临时 git 仓库：已跟踪改动 + **未跟踪** 文件都要在清单里
 *   baseline   —— 临时真 git 仓库逐状态取证：未暂存 / 已暂存 / 已提交 / 提交后再改无关文件 /
 *                 新源文件 + 相关行为测试 / 连续两次提交；每次都走真收集器、真映射、真调用协议
 */
function runHarness(root) {
  const legDir = path.join(root, 'leg');
  fs.mkdirSync(legDir, { recursive: true });
  fs.writeFileSync(path.join(legDir, 'fake-jest.cjs'), FAKE_JEST, 'utf8');
  for (const f of ['a.test.js', 'b.test.js', 'c.test.js']) fs.writeFileSync(path.join(legDir, f), 'OK\n', 'utf8');
  // #2179：一个「什么都列不出来」的执行器 —— 只为走 Invoke-BehaviorLeg 的 planned=0 早退路径（发现数如实 0）。
  fs.writeFileSync(path.join(legDir, 'empty-jest.cjs'), "'use strict';" + '\n' + 'process.exit(0);' + '\n', 'utf8');

  const inputPath = path.join(root, 'input.json');
  const resultPath = path.join(root, 'result.json');
  const harnessPath = path.join(root, 'harness.ps1');
  const fixtureRepo = path.join(root, 'baseline-repo');
  const mobileSeg = 'training-app/叉车维修培训学员端跨端应用';
  const fixtureMobile = path.join(fixtureRepo, ...mobileSeg.split('/'));
  fs.mkdirSync(path.join(fixtureMobile, 'scripts', 'lib'), { recursive: true });
  fs.mkdirSync(path.join(fixtureMobile, 'utils'), { recursive: true });
  fs.mkdirSync(path.join(fixtureMobile, 'docs'), { recursive: true });
  fs.copyFileSync(TOOL, path.join(fixtureMobile, 'scripts', 'behavior-suite-deps.mjs'));
  fs.copyFileSync(GUARD_SPLIT, path.join(fixtureMobile, 'scripts', 'lib', 'guard-split.js'));
  for (const name of ['alpha', 'gamma', 'unrelated']) {
    fs.writeFileSync(path.join(fixtureMobile, 'utils', `${name}.uts`), `export const ${name.toUpperCase()} = 1\n`, 'utf8');
  }
  fs.writeFileSync(
    path.join(fixtureMobile, 'utils', 'consumer.uts'),
    "import { ALPHA } from './alpha'\nexport const CONSUMER = ALPHA\n",
    'utf8'
  );
  for (const name of ['alpha', 'consumer', 'gamma', 'unrelated']) {
    fs.writeFileSync(path.join(fixtureMobile, 'utils', `${name}Behavior.test.js`), FIXTURE_BEHAVIOR(`${name}.uts`), 'utf8');
  }
  // 非空接线腿是 splitSuites 的前提；它不在行为腿映射里，不应被 -Changed 调起。
  fs.writeFileSync(
    path.join(fixtureMobile, 'utils', 'wiringContract.test.js'),
    "const fs = require('node:fs');\nconst path = require('node:path');\nmodule.exports = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');\n",
    'utf8'
  );
  fs.writeFileSync(path.join(fixtureMobile, 'README.md'), '# fixture\n', 'utf8');
  fs.writeFileSync(path.join(fixtureMobile, 'docs', 'notes.md'), '# notes\n', 'utf8');
  fs.writeFileSync(path.join(fixtureMobile, '.gitignore'), 'node_modules/\n.ci-verify/\n');
  fs.copyFileSync(path.join(ROOT, 'package.json'), path.join(fixtureMobile, 'package.json'));
  fs.copyFileSync(SCRIPT, path.join(fixtureMobile, 'scripts', 'dev-finish.ps1'));
  for (const name of ['behavior-subset', 'dev-finish-jest', 'dev-finish-artifacts', 'dev-finish-behavior', 'process-capture', 'gate-common', 'wt-bootstrap', 'level-detect', 'capability-surface']) {
    fs.copyFileSync(path.join(ROOT, 'scripts', 'lib', `${name}.ps1`), path.join(fixtureMobile, 'scripts', 'lib', `${name}.ps1`));
  }
  const modules = path.join(fixtureMobile, 'node_modules');
  fs.mkdirSync(path.join(modules, 'jest', 'bin'), { recursive: true });
  fs.mkdirSync(path.join(modules, '.bin'));
  fs.writeFileSync(path.join(modules, 'jest', 'bin', 'jest.js'), ENTRY_JEST);
  fs.writeFileSync(path.join(modules, '.bin', 'jest.cmd'), '@node "%~dp0..\\jest\\bin\\jest.js" %*\r\n');
  fs.writeFileSync(path.join(root, 'baseline-jest.cjs'), BASELINE_JEST, 'utf8');
  fs.writeFileSync(
    inputPath,
    JSON.stringify({
      script: SCRIPT,
      subsetLib: SUBSET_LIB,
      captureLib: CAPTURE_LIB,
      legDir,
      projectDir: ROOT,
      tmp: root,
      fixtureRepo,
      fixtureMobile,
      baselineRunner: `node "${path.join(root, 'baseline-jest.cjs')}"`,
    }),
    'utf8'
  );

  const body = [
    "$ErrorActionPreference = 'Stop'",
    "try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }",
    '$OutputEncoding = [System.Text.Encoding]::UTF8',
    'Set-StrictMode -Version Latest',
    `$spec = [System.IO.File]::ReadAllText('${inputPath}', [System.Text.Encoding]::UTF8) | ConvertFrom-Json`,
    '$src = [System.IO.File]::ReadAllText($spec.script, [System.Text.Encoding]::UTF8)',
    "foreach ($lib in @('dev-finish-jest.ps1', 'dev-finish-artifacts.ps1', 'dev-finish-behavior.ps1')) { $src += [Environment]::NewLine + [System.IO.File]::ReadAllText((Join-Path (Split-Path $spec.script) ('lib/' + $lib)), [System.Text.Encoding]::UTF8) }",
    '$tokens = $null',
    '$errors = $null',
    '$ast = [System.Management.Automation.Language.Parser]::ParseInput($src, [ref]$tokens, [ref]$errors)',
    "if (@($errors).Count -gt 0) { throw ('dev-finish.ps1 解析失败（行号）：' + ((@($errors) | ForEach-Object { $_.Extent.StartLineNumber }) -join ',')) }",
    '$fns = $ast.FindAll({ param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] }, $true)',
    "foreach ($name in @('Invoke-BehaviorLeg', 'Write-UnitGateArtifacts', 'New-TestFailureSummary')) {",
    "  if (@($fns | Where-Object { $_.Name -eq $name }).Count -ne 1) { throw \"$name 没有被抽到（被改名 / 被拆走 / 定义形态变了）\" }",
    '}',
    'foreach ($f in $fns) { Invoke-Expression $f.Extent.Text }',
    '. $spec.subsetLib',
    '. $spec.captureLib',   // #2175：真库先到位，函数体内的幂等加载才会跳过（不复制、不模拟库）
    '$runner = "node `"$(Join-Path $spec.legDir \'fake-jest.cjs\')`""',
    "$out = [ordered]@{}",
    '',
    '# ---- ① 只跑交给我的子集 ----',
    '$log = Join-Path $spec.legDir \'calls.log\'',
    "Remove-Item -LiteralPath $log -ErrorAction SilentlyContinue",
    '$r = Invoke-BehaviorLeg -ProjectDir $spec.legDir -Runner $runner -StallSeconds 30 -TotalTimeoutSeconds 0 -OnlySuites @(\'a.test.js\', \'c.test.js\')',
    "$calls = ''; if (Test-Path -LiteralPath $log) { $calls = ((Get-Content -LiteralPath $log) -join ',') }",
    '$out[\'legSubset\'] = @{ output = $r.Output; calls = $calls; planned = $r.Planned; completed = $r.Completed; discovered = $r.Discovered; exitCode = $r.ExitCode }',
    '',
    '# ---- ② 名字对不上就 fail-closed ----',
    "Remove-Item -LiteralPath $log -ErrorAction SilentlyContinue",
    '$r = Invoke-BehaviorLeg -ProjectDir $spec.legDir -Runner $runner -StallSeconds 30 -TotalTimeoutSeconds 0 -OnlySuites @(\'a.test.js\', \'zzz-missing.test.js\')',
    "$calls = ''; if (Test-Path -LiteralPath $log) { $calls = ((Get-Content -LiteralPath $log) -join ',') }",
    '$out[\'legMissing\'] = @{ output = $r.Output; calls = $calls; planned = $r.Planned; discovered = $r.Discovered; exitCode = $r.ExitCode }',
    '',
    '# ---- ②b 一个套件都发现不了 ⇒ planned=0 早退，但发现数如实（0 是异常形态，不是绿）----',
    "Remove-Item -LiteralPath $log -ErrorAction SilentlyContinue",
    "$runnerEmpty = 'node ' + (Join-Path $spec.legDir 'empty-jest.cjs')",
    '$rEmpty = Invoke-BehaviorLeg -ProjectDir $spec.legDir -Runner $runnerEmpty -StallSeconds 30 -TotalTimeoutSeconds 0',
    "$out['legEmpty'] = @{ output = $rEmpty.Output; planned = $rEmpty.Planned; discovered = $rEmpty.Discovered; exitCode = $rEmpty.ExitCode }",
    '',
    '# ---- ③ 机检行身份：changed 与默认门必须可判读地区分 ----',
    "$logPath = Join-Path $spec.tmp 'r.log'; $sumPath = Join-Path $spec.tmp 'r.txt'",
    '$text = "Test Suites: 2 passed, 2 total`r`nTests: 4 passed, 4 total`r`nTime: 0.4 s`r`n"',
    '# -Mode changed 时行为腿发 TEST_BEHAVIOR_CHANGED_RESULT + mode=changed；不给 Mode 的那次逐字仍是旧形态',
    "$artChanged = Write-UnitGateArtifacts -Output $text -LogPath $logPath -SummaryPath $sumPath -ExitCode 0 -Mode changed -Leg behavior -DurationSeconds 1 -PlannedSuites 2 -CompletedSuites 2 -DiscoveredSuites 3 -HeadSha 'a1b2c3d' -WorktreeState clean",
    "$artGate = Write-UnitGateArtifacts -Output $text -LogPath $logPath -SummaryPath $sumPath -ExitCode 0 -Leg behavior -DurationSeconds 1 -PlannedSuites 2 -CompletedSuites 2 -HeadSha 'a1b2c3d' -WorktreeState clean",
    '# #2179：双证两形 —— planned=0 只有同行带 discovered=N（N>0）才合法；discovered=0 是「配置失效」的形态，如实写出、不补 0',
    "$artZeroLegal = Write-UnitGateArtifacts -Output $text -LogPath $logPath -SummaryPath $sumPath -ExitCode 0 -Mode changed -Leg behavior -DurationSeconds 1 -PlannedSuites 0 -CompletedSuites 0 -DiscoveredSuites 3 -HeadSha 'a1b2c3d' -WorktreeState clean",
    "$artZeroFatal = Write-UnitGateArtifacts -Output $text -LogPath $logPath -SummaryPath $sumPath -ExitCode 0 -Mode changed -Leg behavior -DurationSeconds 1 -PlannedSuites 0 -CompletedSuites 0 -DiscoveredSuites 0 -HeadSha 'a1b2c3d' -WorktreeState clean",
    '# 取不到发现数 ⇒ 写问号（不补 0）；接线腿 changed 档跑的是全量 ⇒ planned 与 discovered 同值、两枚都在',
    "$artUnitChanged = Write-UnitGateArtifacts -Output $text -LogPath $logPath -SummaryPath $sumPath -ExitCode 0 -Mode changed -DurationSeconds 1 -DiscoveredSuites 158 -HeadSha 'a1b2c3d' -WorktreeState clean",
    "$artNoDisc = Write-UnitGateArtifacts -Output $text -LogPath $logPath -SummaryPath $sumPath -ExitCode 0 -Mode changed -Leg behavior -DurationSeconds 1 -PlannedSuites 2 -CompletedSuites 2 -HeadSha 'a1b2c3d' -WorktreeState clean",
    '$out[\'resultLine\'] = @{ changed = $artChanged.ResultLine; gate = $artGate.ResultLine; zeroLegal = $artZeroLegal.ResultLine; zeroFatal = $artZeroFatal.ResultLine; unitChanged = $artUnitChanged.ResultLine; noDisc = $artNoDisc.ResultLine }',
    '',
    '# ---- ④ 子集计算的接线（真调工具 / 工具缺失 fail-closed）----',
    '# 改动清单**写死一份**，不从工作树取：收口时工作树通常是干净的，而「此刻恰好有未提交改动」的守护',
    '# 在全量跑里必红、单跑时又恰好绿（2026-10-27 全量实测踩到，红在 @($real.Subset)[0] 越界）。',
    '# 取改动清单这条接线由 ⑤ 的临时仓库承担 —— 那里脏/未跟踪状态是自己造的，可控。',
    "$changed = @('utils/markdown.uts')",
    '$real = Get-BehaviorSubset -ProjectDir $spec.projectDir -Changed $changed',
    "$bogus = Get-BehaviorSubset -ProjectDir $spec.projectDir -Changed $changed -ToolRelative 'scripts/no-such-tool.mjs'",
    "$out['subset'] = @{ changedCount = $real.ChangedCount; ok = $real.Ok; total = $real.Total; subsetCount = @($real.Subset).Count; first = (@($real.Subset) | Select-Object -First 1); explainLines = @($real.Explain).Count; explainHead = (@($real.Explain) | Select-Object -First 1); bogusOk = $bogus.Ok; bogusError = $bogus.Error }",
    '',
    '# ---- ⑤ 改动清单要看见未跟踪文件 ----',
    "$repo = Join-Path $spec.tmp 'gitrepo'",
    'New-Item -ItemType Directory -Force -Path $repo | Out-Null',
    '& git -C $repo init -q 2>$null',
    '& git -C $repo config user.email a@b.c',
    '& git -C $repo config user.name t',
    "[System.IO.File]::WriteAllText((Join-Path $repo 'tracked.txt'), 'x')",
    '& git -C $repo add tracked.txt 2>$null',
    '& git -C $repo commit -qm init 2>$null',
    '& git -C $repo update-ref refs/remotes/origin/master HEAD',
    "[System.IO.File]::WriteAllText((Join-Path $repo 'tracked.txt'), 'y')",
    "[System.IO.File]::WriteAllText((Join-Path $repo '新页.uvue'), 'z')",
    '$gitPaths = @(Get-ChangedPathsForSubset -ProjectDir $repo)',
    "$out['changedGit'] = @{ paths = ($gitPaths -join '|') }",
    '',
    '# ---- ⑥ 真 Git 生命周期：收集器和真映射工具的总线 ----',
    '$repoGit = $spec.fixtureRepo',
    '$mobile = $spec.fixtureMobile',
    '$out[\'baseline\'] = [ordered]@{}',
    '& git -C $repoGit init -q -b main 2>$null',
    '& git -C $repoGit config user.email a@b.c',
    '& git -C $repoGit config user.name t',
    '& git -C $repoGit config core.autocrlf false',
    '& git -C $repoGit add -- . 2>$null',
    '& git -C $repoGit commit -qm base 2>$null',
    '& git -C $repoGit update-ref refs/remotes/origin/master HEAD',
    'function Invoke-FixtureGit([string[]]$GitArgs, [string]$What) {',
    '  Push-Location -LiteralPath $mobile',
    '  try {',
    '    $text = (& git -c core.quotepath=false @GitArgs 2>&1 | Out-String)',
    '    if ($LASTEXITCODE -ne 0) { throw "夹具 $What 失败（exit $LASTEXITCODE）：$text" }',
    '  } finally { Pop-Location }',
    '}',
    'Invoke-FixtureGit @(\'switch\', \'-c\', \'feat/p0\') \'create feature branch\'',
    'function Save-Baseline([string]$label) {',
    '  $paths = @(Get-ChangedPathsForSubset -ProjectDir $mobile)',
    '  $info = Get-BehaviorSubset -ProjectDir $mobile -Changed $paths',
    '  $reasons = [ordered]@{}',
    '  $lines = @($info.Explain)',
    '  for ($i = 0; $i -lt $lines.Count - 1; $i++) {',
    "    if ($lines[$i] -match '^  (utils/.+\\.test\\.js)$') { $reasons[$Matches[1]] = (($lines[$i + 1]) -replace '^\\s+← ', '').Trim() }",
    '  }',
    '  $callLog = Join-Path $spec.tmp \'calls.log\'',
    '  Remove-Item -LiteralPath $callLog -ErrorAction SilentlyContinue',
    '  $run = Invoke-BehaviorLeg -ProjectDir $mobile -Runner $spec.baselineRunner -StallSeconds 30 -TotalTimeoutSeconds 0 -OnlySuites @($info.Subset)',
    '  $calls = @()',
    '  if (Test-Path -LiteralPath $callLog) { $calls = @(Get-Content -LiteralPath $callLog | Where-Object { $_.Trim() }) }',
    "  $out['baseline'][$label] = @{ paths = @($paths); ok = $info.Ok; error = $info.Error; total = $info.Total; subset = @($info.Subset); reasons = $reasons; calls = @($calls); planned = $run.Planned; completed = $run.Completed; discovered = $run.Discovered; exitCode = $run.ExitCode; output = $run.Output }",
    '}',
    "$alphaPath = Join-Path $mobile 'utils/alpha.uts'",
    "$notesPath = Join-Path $mobile 'docs/notes.md'",
    "$deltaPath = Join-Path $mobile 'utils/delta.uts'",
    "$deltaTestPath = Join-Path $mobile 'utils/deltaBehavior.test.js'",
    "[System.IO.File]::WriteAllText($alphaPath, \"export const ALPHA = 2`n\")",
    "Save-Baseline 'A_unstaged'",
    'Invoke-FixtureGit @(\'add\', \'--\', \'utils/alpha.uts\') \'stage alpha\'',
    "Save-Baseline 'A_staged'",
    'Invoke-FixtureGit @(\'commit\', \'-m\', \'change alpha\') \'commit alpha\'',
    "Save-Baseline 'B_committed'",
    "[System.IO.File]::WriteAllText($notesPath, \"# notes (unrelated change)`n\")",
    "Save-Baseline 'C_after_commit_unrelated'",
    'Invoke-FixtureGit @(\'restore\', \'--\', \'docs/notes.md\') \'restore notes\'',
    "[System.IO.File]::WriteAllText($deltaPath, \"export const DELTA = 1`n\")",
    "[System.IO.File]::WriteAllText($deltaTestPath, @'",
    ...fixtureBehaviorLines,
    "'@)",
    "Save-Baseline 'D_new_source_and_behavior'",
    'Invoke-FixtureGit @(\'add\', \'--\', \'utils/delta.uts\', \'utils/deltaBehavior.test.js\') \'stage delta\'',
    'Invoke-FixtureGit @(\'commit\', \'-m\', \'add delta with its behavior suite\') \'commit delta\'',
    "Save-Baseline 'E_two_commits'",
    '',
    'ConvertTo-Json -InputObject $out -Depth 6 -Compress | Set-Content -LiteralPath \'' + resultPath + '\' -Encoding UTF8',
    "'DONE'",
  ].join('\n');
  fs.writeFileSync(harnessPath, body, 'utf8');

  let stdout = '';
  try {
    stdout = execFileSync('pwsh', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', harnessPath], {
      cwd: ROOT,
      encoding: 'utf8',
      timeout: 170000,
    });
  } catch (err) {
    throw new Error('子集接线驱动跑不起来（pwsh 不可用或脚本抛错，fail-closed 不跳过）：\n' + (err.stdout || '') + '\n' + (err.stderr || '') + '\n' + err.message);
  }
  // 产物缺失 = 驱动「跑过了但什么都没写」，比抛错更该被点名（fail-closed，不静默返回空对象）。
  if (!fs.existsSync(resultPath)) {
    throw new Error('harness 没产出 result.json（stdout=' + stdout + '）\nharness 原文：\n' + fs.readFileSync(harnessPath, 'utf8'));
  }
  const result = JSON.parse(fs.readFileSync(resultPath, 'utf8'));
  const entryCalls = path.join(root, 'entry-calls.log');
  function runEntry(mode, extra = '') {
    fs.writeFileSync(entryCalls, '');
    const r = spawnSync('pwsh', ['-NoProfile', '-NonInteractive', '-Command', withUtf8Discipline(`npm run test:unit:changed ${extra}; exit $LASTEXITCODE`)], {
      cwd: fixtureMobile,
      env: { ...process.env, npm_config_loglevel: 'error', FL_CHANGED_FIXTURE: mode, FL_CHANGED_CALLS: entryCalls },
      encoding: 'utf8', timeout: 60000,
    });
    if (r.error || r.status === null) throw new Error(`${mode}: ${r.error || r.signal}\n${r.stdout}\n${r.stderr}`);
    return { status: r.status, output: r.stdout + r.stderr, calls: fs.readFileSync(entryCalls, 'utf8').trim().split(/\r?\n/).filter(Boolean) };
  }
  return { ...result, runEntry, fixtureRepo };
}

describe('#2034 行为腿受影响子集：映射（node 工具真跑，JSON 面）', () => {
  test('M1: 单个 .uts ⇒ 子集严格小于全量，每条套件都带原因，且含「直接读到这个文件」的边', () => {
    const { status, json } = toolJson(['utils/markdown.uts']);
    expect(status).toBe(0);
    expect(json.total).toBeGreaterThan(0);
    expect(json.subset.length).toBeGreaterThan(0);
    // 不写死比例/数量：只钉「这是子集不是全量」（报告 §7.1 的 21–22 是当次读数，不是契约）
    expect(json.subset.length).toBeLessThan(json.total);
    // 头行是「应跑 x/y」的现测形态
    expect(json.explain[0]).toContain(`${json.subset.length}/${json.total}`);
    for (const s of json.subset) expect((json.reasons[s] || []).length).toBeGreaterThan(0);
    const flat = Object.values(json.reasons).flat();
    expect(flat.some((r) => r.includes('direct:markdown.uts') || r.includes('import-closure:markdown.uts'))).toBe(true);
  });

  test('纯页面只带直接相关测试和页面变异；未映射、工具夹具、混合输入仍保守回退', () => {
    const page = (dir, name) => `pages/${dir}/${name}.uvue`;
    const favorites = page('profile', 'favorites');
    const chapterSuite = 'utils/chapterNotFoundBehavior.test.js';
    const selected = (paths) => {
      const { status, json } = toolJson(paths);
      expect(status).toBe(0);
      return json;
    };
    const hasFallback = (result) => Object.values(result.reasons).flat().some((why) => why.startsWith('bprime-always:'));
    const targeted = selected([favorites.replaceAll('/', '\\')]);
    expect(targeted.subset).toEqual(expect.arrayContaining([
      'utils/favoritesLandingContract.test.js', 'utils/favoritesTagDrillContract.test.js',
      chapterSuite,
    ]));
    expect(targeted.reasons[chapterSuite]).toEqual([expect.stringMatching(/^bprime-page:/)]);
    expect(targeted.uncovered).toEqual([]);
    expect(hasFallback(targeted)).toBe(false);
    expect(targeted.subset).not.toContain('utils/mentionTailParityBehavior.test.js');
    const unknown = page('profile', 'not-mapped');
    const fallback = selected([favorites, unknown]);
    expect(fallback.uncovered).toContain(unknown);
    expect(hasFallback(fallback)).toBe(true);
    expect(hasFallback(selected([page('profile', 'settings')]))).toBe(true);
    expect(hasFallback(selected([favorites, ['utils/format', 'uts'].join('.')]))).toBe(true);
  });

  test('M2: 两条结构性兜底边逐条放大成全跑（pages.json / 门脚本），且原因行点名是哪条边', () => {
    const cases = [
      ['pages.json', 'page-set'],
      ['scripts/dev-finish.ps1', 'gate-script'],
    ];
    for (const [file, edge] of cases) {
      const { status, json } = toolJson([file]);
      expect(`${file}:${status}`).toBe(`${file}:0`);
      // 兜底边 = 全跑（不是「几乎全跑」）：少一个就是映射漏洞
      expect(`${file}:${json.subset.length}`).toBe(`${file}:${json.total}`);
      const flat = Object.values(json.reasons).flat();
      expect(`${file}:${flat.some((r) => r.startsWith(edge + ':'))}`).toBe(`${file}:true`);
    }
  });

  // #2312：旧 suite-set 边命中任何 utils/*.test.js 即全跑，令 -Changed 恒退化为全量
  // （审计 §5.1 回放 11/11 全量）。现改为只纳入「以套件集合为输入」的套件：
  //  ① 读集合的套件全部入选；② 子集严格小于全量（不再退化）；③ 子集非空（不以「没跑」当绿）；
  //  ④ bprime-always 仍在（防「关 b′ 换小子集」的假绿回归）。
  test('M2b: 改 utils/*.test.js ⇒ 只纳入读套件集合的套件，不再退化成全量（#2312）', () => {
    const { status, json } = toolJson(['utils/helpCenterContract.test.js']);
    expect(status).toBe(0);
    expect(json.total).toBeGreaterThan(0);
    expect(json.subset.length).toBeGreaterThan(0);          // 非空
    expect(json.subset.length).toBeLessThan(json.total);    // 不再全量
    const tagged = Object.entries(json.reasons)
      .filter(([, rs]) => rs.some((r) => r.startsWith('suite-set:')))
      .map(([s]) => s);
    expect(tagged.length).toBeGreaterThan(0);
    // 读集合者（现测名单，不写死数量）：两腿切分 / 子集映射 / 看门狗 / pattern / 接线契约 / 引导 / 套件集合枚举
    for (const s of tagged) expect(json.subset).toContain(s);
    // 每条 suite-set 理由都点名被改的那个文件，且被改文件本身不是读集合者时不进子集
    const flat = Object.values(json.reasons).flat();
    expect(flat.some((r) => r.startsWith('suite-set:helpCenterContract.test.js'))).toBe(true);
    expect(json.subset).not.toContain('utils/helpCenterContract.test.js');
    // b′ 常驻仍在（对照实验：关掉 b′ 会让某些改动集子集归零 ⇒ 假绿）
    expect(flat.some((r) => r.startsWith('bprime-always:'))).toBe(true);
  });

  test('M2c: 改读集合套件自身 ⇒ 它入选且仍不全量（名单由代码信号派生，不写死文件）', () => {
    const { status, json } = toolJson(['utils/jestSplitContract.test.js']);
    expect(status).toBe(0);
    expect(json.subset.length).toBeLessThan(json.total);
    expect(json.subset).toContain('utils/jestSplitContract.test.js');
    expect(json.subset.length).toBeGreaterThan(0);
  });

  test('改行为套件自身时，精确选中该套件而不扩大为全量', () => {
    const suite = 'utils/recruitDisplayBehavior.test.js';
    for (const changed of [suite, `training-app/叉车维修培训学员端跨端应用/${suite}`, suite.replace(/\//g, '\\')]) {
      const { status, json } = toolJson([changed]);
      expect(status).toBe(0);
      expect(json.subset).toContain(suite);
      expect(json.subset.length).toBeLessThan(json.total);
    }
  });

  test('行为套件绝对路径选中自身，Windows 下忽略大小写', () => {
    expect.hasAssertions();
    const suite = 'utils/recruitDisplayBehavior.test.js';
    const absolute = path.join(ROOT, suite);
    const { status, json } = toolJson([process.platform === 'win32' ? absolute.toLowerCase() : absolute]);
    expect(status).toBe(0);
    expect(json.subset).toContain(suite);
  });

  // 样例不是本套件的源码依赖，避免路径字面量被扫描成真实依赖。
  const recruitSource = ['utils/recruitDisplay', 'uts'].join('.');
  test('只改招聘源码应选中业务套件，不应选中映射测试自身', () => {
    const { status, json } = toolJson([recruitSource]);
    expect(status).toBe(0);
    expect(json.subset).toContain('utils/recruitDisplayBehavior.test.js');
    expect(json.subset).not.toContain('utils/behaviorSubsetBehavior.test.js');
    expect(json.uncovered).toEqual([]);
  });

  test('未映射的改动逐项提示，常驻套件和其他文件的命中不能掩盖它', () => {
    const unknown = 'training-app/叉车维修培训学员端跨端应用/DOES-NOT-EXIST.zzz';
    const suite = 'utils/recruitDisplayBehavior.test.js';
    const { status, json } = toolJson([unknown, recruitSource, suite]);
    expect(status).toBe(0);
    expect(json.subset).toContain(suite);
    expect(json.uncovered).toContain(unknown);
    expect(json.uncovered).not.toContain(recruitSource);
    expect(json.uncovered).not.toContain(suite);
    expect(json.explain.join('\n')).toContain(unknown);
  });

  test('父目录路径直接命中时不应同时提示未覆盖', () => {
    const file = ['dev-finish', 'ps1'].join('.');
    const changed = `../${file}`;
    const { status, json } = toolJson([changed]);
    expect(status).toBe(0);
    expect(json.subset.some((s) => json.reasons[s].includes(`direct:${file}`))).toBe(true);
    expect(json.uncovered).not.toContain(changed);
  });

  test('M3: 空改动清单 ⇒ 非零退出且 stdout 为空（0 套件不许长得像绿）', () => {
    const r = spawnSync(process.execPath, [TOOL, '--changed-json', '--changed-from', 'stdin'], {
      cwd: ROOT,
      input: '\n',
      encoding: 'utf8',
    });
    expect(r.status).not.toBe(0);
    expect(r.stdout.trim()).toBe('');
    expect(r.stderr).toContain('--changed');
  });

  test('M4: `--changed` 的人读文本与 `--changed-json` 的 explain 逐行同一份（尾行命令 = subset）', () => {
    const changed = ['docs/2034-note.md', 'utils/markdown.uts'];
    const human = spawnSync(process.execPath, [TOOL, '--changed', ...changed], { cwd: ROOT, encoding: 'utf8' });
    const { json } = toolJson(changed);
    expect(human.status).toBe(0);
    const lines = human.stdout.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n');
    expect(lines).toEqual(json.explain);
    expect(lines[lines.length - 1].trim()).toBe(
      `npx jest --config jest.config.behavior.js --runTestsByPath ${json.subset.join(' ')}`
    );
  });
});

describeWin('#2034 行为腿受影响子集：接线（假 jest / 真 Invoke-BehaviorLeg，真产物）', () => {
  let ctx;
  let root;
  const expectedCalls = ['wiringContract.test.js', 'alphaBehavior.test.js', 'consumerBehavior.test.js', 'deltaBehavior.test.js'];
  test('npm 增量入口跑接线全量和实际受影响的行为套件', () => {
    const run = ctx.runEntry('pass');
    expect(run).toMatchObject({ status: 0, calls: expectedCalls });
    expect(run.output).toMatch(/TEST_UNIT_CHANGED_RESULT .*mode=changed.*status=passed/);
    expect(run.output).toMatch(/TEST_BEHAVIOR_CHANGED_RESULT .*planned=3 .*completed=3/);
    expect(run.output).toMatch(/TEST_BEHAVIOR_CHANGED_RESULT .*discovered=5/);
    expect(run.output).not.toMatch(/^TEST_(UNIT|BEHAVIOR)_RESULT /m);
  });

  test.each([['unit-fail', 3, 'UNIT', 'wiringContract'], ['behavior-fail', 4, 'BEHAVIOR', 'alphaBehavior']])(
    'npm 增量入口在 %s 后仍执行两腿并报告失败', (mode, status, leg, suite) => {
      const run = ctx.runEntry(mode);
      expect(run.calls).toEqual(expectedCalls);
      expect(run.status).toBe(status);
      expect(run.output).toMatch(new RegExp(`TEST_${leg}_CHANGED_RESULT .*status=failed`));
      expect(run.output).toContain(`FAIL utils/${suite}.test.js`);
    }
  );

  test('Jest 发现零套件即使退出 0，增量入口也拒绝通过', () => {
    const run = ctx.runEntry('empty');
    expect(run).toMatchObject({ status: 1, calls: ['wiringContract.test.js'] });
    expect(run.output).toMatch(/TEST_BEHAVIOR_CHANGED_RESULT .*discovered=0/);
    expect(run.output).not.toMatch(/TEST_BEHAVIOR_CHANGED_RESULT .*status=passed/);
  });

  test('只续跑计划的一部分时，整轮不报绿', () => {
    const run = ctx.runEntry('pass', '-- -BehaviorResumeFrom 2');
    expect(run).toMatchObject({ status: 1, calls: ['wiringContract.test.js', 'consumerBehavior.test.js', 'deltaBehavior.test.js'] });
    expect(run.output).toMatch(/TEST_BEHAVIOR_CHANGED_RESULT .*status=incomplete/);
  });

  test('DryRun 优先；无改动时测试入口拒绝通过', () => {
    const dry = ctx.runEntry('pass', '-- -DryRun');
    expect(dry).toMatchObject({ status: 0, calls: [] });
    expect(dry.output).toContain('dev:finish 计划');
    const git = (...args) => execFileSync('git', args, { cwd: ctx.fixtureRepo, encoding: 'utf8' }).trim();
    const base = git('rev-parse', 'refs/remotes/origin/master');
    git('update-ref', 'refs/remotes/origin/master', 'HEAD');
    try {
      const run = ctx.runEntry('pass');
      expect(run).toMatchObject({ status: 2, calls: [] });
      expect(run.output).not.toContain('TEST_BEHAVIOR_CHANGED_RESULT');
    } finally {
      git('update-ref', 'refs/remotes/origin/master', base);
    }
  });

  beforeAll(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'fl-2034-'));
    ctx = runHarness(root);
  });
  afterAll(() => {
    if (root) fs.rmSync(root, { recursive: true, force: true });
  });

  test('S1: -OnlySuites 只起交给它的套件，planned 按子集算，退出码仍由 jest 给', () => {
    const s = ctx.legSubset;
    expect(s.calls).toBe('a.test.js,c.test.js'); // b 一次都没起
    expect(s.planned).toBe(2);
    expect(s.completed).toBe(2);
    expect(s.exitCode).toBe(0);
    expect(s.output).toMatch(/JEST_SUITE_SUBSET requested=2 listed=3 selected=2 missing=0/);
    // 汇总行按**本次子集**累加（2 个套件），不是按 --listTests 的 3 个
    expect(s.output).toMatch(/Test Suites: 2 passed, 2 total/);
    // #2179：发现数是**过滤前**的清单长度（3），不是本跑计划（2）—— 两件事混用就分不出「映射为空」与「配置失效」
    expect(s.discovered).toBe(3);
  });

  test('S2: 子集里的名字不在 --listTests 清单里 ⇒ 非绿 + 逐个点名 + 一个套件都不起', () => {
    const s = ctx.legMissing;
    expect(s.exitCode).not.toBe(0);
    expect(s.calls).toBe(''); // fail-closed：不跑「能跑的」那些来凑一个绿
    expect(s.planned).toBe(0);
    expect(s.output).toContain('JEST_SUITE_SUBSET_MISSING file=zzz-missing.test.js');
    expect(s.output).toMatch(/missing=1/);
    // 名字对不上 = 映射错，但发现过程本身健康：两枚读数必须能被分别读出
    expect(s.discovered).toBe(3);
  });

  test('S3: 机检行身份 —— changed 发独立首 token + mode=changed，默认门那行逐字仍是旧形态', () => {
    expect(ctx.resultLine.changed.split(' ')[0]).toBe('TEST_BEHAVIOR_CHANGED_RESULT');
    expect(ctx.resultLine.changed).toContain('mode=changed');
    // 成对腿：不给 -Mode 时既有读者读到的东西一个字都没变（不是「也带 mode=」）
    expect(ctx.resultLine.gate.split(' ')[0]).toBe('TEST_BEHAVIOR_RESULT');
    expect(ctx.resultLine.gate).not.toContain('mode=');
    expect(ctx.resultLine.gate).not.toContain('CHANGED');
    // 发现数是 changed 档的字段：默认门那行连字段名都不该出现
    expect(ctx.resultLine.gate).not.toContain('discovered=');
  });

  test('S6: 发现数进 changed 行 —— 取子集过滤前的清单长度；取不到写问号不补 0；接线腿两枚同值', () => {
    const c = ctx.resultLine.changed;
    expect(c).toContain('planned=2');
    expect(c).toContain('discovered=3'); // 计划 2 ≠ 发现 3：这两枚回答的是两个不同的问题
    // 取不到 ⇒ 问号（补 0 会被校验器读成「测试配置失效」这个结论）
    expect(ctx.resultLine.noDisc).toContain('discovered=?');
    // 接线腿在 changed 档跑的是全量、没有「计划子集」⇒ planned 与 discovered 同值、两枚都在（双证凑得齐）
    expect(ctx.resultLine.unitChanged.split(' ')[0]).toBe('TEST_UNIT_CHANGED_RESULT');
    expect(ctx.resultLine.unitChanged).toContain('planned=158');
    expect(ctx.resultLine.unitChanged).toContain('discovered=158');
  });

  test('S7: 双证两形可判读 —— planned=0 discovered=3 合法，planned=0 discovered=0 是失效形态', () => {
    const ok = ctx.resultLine.zeroLegal;
    expect(ok.split(' ')[0]).toBe('TEST_BEHAVIOR_CHANGED_RESULT');
    expect(ok).toContain('planned=0');
    expect(ok).toContain('discovered=3');
    const fatal = ctx.resultLine.zeroFatal;
    expect(fatal).toContain('planned=0');
    expect(fatal).toContain('discovered=0');
  });

  test('S8: 一个套件都发现不了 ⇒ planned=0 早退且发现数如实 0（异常形态不伪装成绿）', () => {
    const e = ctx.legEmpty;
    expect(e.exitCode).toBe(1);
    expect(e.planned).toBe(0);
    expect(e.discovered).toBe(0);
    expect(e.output).toContain('JEST_SUITE_PLAN total=0');
  });

  test('S4: Get-BehaviorSubset 的取数与工具同源；工具缺失 ⇒ Ok=$false 且 Error 点名（不静默 0 套件）', () => {
    const s = ctx.subset;
    expect(s.changedCount).toBe(1); // 交给它 1 条改动 ⇒ 工具回的 changedCount 就是 1（不是从工作树推的）
    expect(s.ok).toBe(true);
    expect(s.total).toBeGreaterThan(0);
    expect(s.subsetCount).toBeGreaterThan(0);
    expect(s.subsetCount).toBeLessThanOrEqual(s.total);
    expect(s.explainHead).toContain(`${s.subsetCount}/${s.total}`);
    expect(s.explainLines).toBeGreaterThan(s.subsetCount); // 每条套件两行 + 头尾，不是光秃秃一个列表
    expect(s.bogusOk).toBe(false);
    expect(s.bogusError).toContain('no-such-tool.mjs');
  });

  test('S5: 改动清单含未跟踪文件（新写的 .uts/.uvue 还没 git add 时不能被漏掉）', () => {
    const paths = ctx.changedGit.paths.split('|');
    expect(paths).toContain('tracked.txt'); // 已跟踪改动（merge-base 到工作树的 diff）
    expect(paths).toContain('新页.uvue'); // 未跟踪新增（git ls-files --others）
  });

  test('B1: 未暂存 / 已暂存 / 已提交都选同一受影响子集，实际只调用这些套件', () => {
    for (const state of ['A_unstaged', 'A_staged', 'B_committed']) {
      const s = ctx.baseline[state];
      expect(s.ok).toBe(true);
      expect(s.paths).toEqual(['training-app/叉车维修培训学员端跨端应用/utils/alpha.uts']);
      expect(s.subset).toEqual(['utils/alphaBehavior.test.js', 'utils/consumerBehavior.test.js']);
      expect(s.reasons['utils/alphaBehavior.test.js']).toContain('direct:alpha.uts');
      expect(s.reasons['utils/consumerBehavior.test.js']).toContain('import-closure:consumer.uts');
      expect(s.calls).toEqual(['alphaBehavior.test.js', 'consumerBehavior.test.js']);
      expect(s.planned).toBe(s.subset.length);
      expect(s.completed).toBe(s.planned);
      expect(s.discovered).toBe(5);
      expect(s.exitCode).toBe(0);
    }
  });

  test('B2: 提交后再改无关文件不会冲掉已提交改动引起的子集；受影响范围仍按净改动计算', () => {
    const s = ctx.baseline.C_after_commit_unrelated;
    expect(s.ok).toBe(true);
    expect(s.paths).toEqual([
      'training-app/叉车维修培训学员端跨端应用/docs/notes.md',
      'training-app/叉车维修培训学员端跨端应用/utils/alpha.uts',
    ]);
    expect(s.subset).toEqual(['utils/alphaBehavior.test.js', 'utils/consumerBehavior.test.js']);
    expect(s.calls).toEqual(['alphaBehavior.test.js', 'consumerBehavior.test.js']);
    expect(s.planned).toBe(2);
    expect(s.discovered).toBe(5);
    expect(s.exitCode).toBe(0);
  });

  test('B3: 新源文件 + 相关未跟踪行为套件都能被映射，并从新套件起执行', () => {
    const s = ctx.baseline.D_new_source_and_behavior;
    expect(s.ok).toBe(true);
    expect(s.paths).toEqual([
      'training-app/叉车维修培训学员端跨端应用/utils/alpha.uts',
      'training-app/叉车维修培训学员端跨端应用/utils/delta.uts',
      'training-app/叉车维修培训学员端跨端应用/utils/deltaBehavior.test.js',
    ]);
    expect(s.subset).toEqual([
      'utils/alphaBehavior.test.js',
      'utils/consumerBehavior.test.js',
      'utils/deltaBehavior.test.js',
    ]);
    expect(s.reasons['utils/deltaBehavior.test.js']).toContain('direct:delta.uts');
    expect(s.calls).toEqual(['alphaBehavior.test.js', 'consumerBehavior.test.js', 'deltaBehavior.test.js']);
    expect(s.planned).toBe(3);
    expect(s.discovered).toBe(6);
    expect(s.exitCode).toBe(0);
  });

  test('B4: 连续两次提交仍保留第一次的受影响套件；未命中的兄弟套件不调用', () => {
    const s = ctx.baseline.E_two_commits;
    expect(s.ok).toBe(true);
    expect(s.paths).toEqual([
      'training-app/叉车维修培训学员端跨端应用/utils/alpha.uts',
      'training-app/叉车维修培训学员端跨端应用/utils/delta.uts',
      'training-app/叉车维修培训学员端跨端应用/utils/deltaBehavior.test.js',
    ]);
    expect(s.subset).toEqual([
      'utils/alphaBehavior.test.js',
      'utils/consumerBehavior.test.js',
      'utils/deltaBehavior.test.js',
    ]);
    expect(s.calls).toEqual(['alphaBehavior.test.js', 'consumerBehavior.test.js', 'deltaBehavior.test.js']);
    expect(s.calls).not.toContain('gammaBehavior.test.js');
    expect(s.calls).not.toContain('unrelatedBehavior.test.js');
    expect(s.planned).toBe(3);
    expect(s.discovered).toBe(6);
    expect(s.exitCode).toBe(0);
  });
});
