const path = require('path');
const { execFileSync } = require('child_process');
const { encodeCommand } = require('./probeSpawn.js');

const root = path.join(__dirname, '..');
const windowsTest = process.platform === 'win32' ? test : test.skip;

windowsTest('行为腿冷加载采集库后，对空套件判红', () => {
  const script = [
    '$ErrorActionPreference = "Stop"',
    '. (Join-Path $env:PROJECT_ROOT "scripts/lib/dev-finish-behavior.ps1")',
    'if (Get-Command Read-Utf8Chunk -ErrorAction SilentlyContinue) { throw "采集库已预加载" }',
    '$result = Invoke-BehaviorLeg -ProjectDir $env:PROJECT_ROOT -Runner "echo"',
    'if ($result.ExitCode -eq 0) { throw "空套件不得通过" }',
    'if ($result.Output -notmatch "JEST_SUITE_PLAN total=0") { throw ("未到达空套件判据: " + $result.Output) }',
    'Write-Output "COLD_LOAD_EMPTY_SUITE_REJECTED"',
  ].join('\n');
  const output = execFileSync('pwsh', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encodeCommand(script)], {
    encoding: 'utf8', timeout: 30000, windowsHide: true, env: { ...process.env, PROJECT_ROOT: root },
  });
  expect(output).toContain('COLD_LOAD_EMPTY_SUITE_REJECTED');
});
