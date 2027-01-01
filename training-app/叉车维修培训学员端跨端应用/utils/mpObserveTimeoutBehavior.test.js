'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { spawn, spawnSync } = require('node:child_process');
const { readText } = require('./utsHarness');

const scriptsDir = path.resolve(__dirname, '../scripts');
const quote = (s) => "'" + s.replace(/'/g, "''") + "'";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const bounded = async (promise, ms) => {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('process did not exit in time')), ms);
    })]);
  } finally {
    clearTimeout(timer);
  }
};

const testWindows = process.platform === 'win32' ? test : test.skip;
testWindows.each(['timeout', 'exception'])('%s ends only the owned runner before the automation lock is released', async (scenario) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-observe-timeout-'));
  const project = path.join(dir, 'project');
  const moduleDir = path.join(dir, 'auto', 'node_modules', 'miniprogram-automator');
  const pidFile = path.join(dir, 'pid');
  const observerReady = path.join(dir, 'observer-ready');
  const allowException = path.join(dir, 'allow-exception');
  const waitEntered = path.join(dir, 'wait-entered');
  const verdictFile = path.join(dir, 'observer-verdict');
  const copiedScripts = path.join(dir, 'scripts');
  const mutexName = `Local\\mp-observe-test-${path.basename(dir)}`;
  let child;
  let completed;
  let sentinel;
  let sentinelCompleted;
  let observer;
  let observerCompleted;
  let server;
  let runnerSocket;
  let runnerDisconnected;
  let cleaningUp = false;
  try {
    fs.mkdirSync(path.join(project, 'pages'), { recursive: true });
    fs.mkdirSync(moduleDir, { recursive: true });
    fs.mkdirSync(path.join(copiedScripts, 'lib'), { recursive: true });
    const original = readText(path.join(scriptsDir, 'mp-observe.ps1'));
    const productionMutex = 'Local\\fl-mp-observe-automation';
    assert.equal(original.split(productionMutex).length, 2, 'expected one production mutex name');
    const script = path.join(copiedScripts, 'mp-observe.ps1');
    let isolated = original.replace(productionMutex, mutexName);
    if (scenario === 'exception') {
      const start = '$p = [System.Diagnostics.Process]::Start($psi)';
      assert.equal(isolated.split(start).length, 2);
      isolated = isolated.replace(start, `${start}\n        if ($Tag -eq 'observe') { while (-not (Test-Path -LiteralPath ${quote(allowException)})) { Start-Sleep -Milliseconds 50 }; throw 'injected post-start failure' }`);
    } else {
      const wait = '$p.WaitForExit(30000)';
      assert.equal(isolated.split(wait).length, 2);
      isolated = isolated.replace(wait, `$(if (-not (Test-Path -LiteralPath ${quote(waitEntered)})) { Set-Content -LiteralPath ${quote(waitEntered)} -Value 'waiting'; Start-Sleep -Seconds 3; $false } else { ${wait} })`);
    }
    fs.writeFileSync(script, isolated);
    for (const file of ['mp-observe-runner.cjs', 'mp-observe-readers.cjs', 'lib/mp-weixin-product.ps1']) {
      fs.copyFileSync(path.join(scriptsDir, file), path.join(copiedScripts, file));
    }
    fs.writeFileSync(path.join(project, 'project.config.json'), '{"appid":"test"}');
    fs.writeFileSync(path.join(project, 'app.json'), '{"pages":["pages/test"]}');
    for (const file of ['app.js', 'app.wxss', 'pages/test.js']) fs.writeFileSync(path.join(project, file), '');
    fs.writeFileSync(path.join(moduleDir, 'package.json'), '{"version":"0.13.0","main":"index.js"}');
    server = net.createServer((socket) => {
      socket.on('error', () => {});
      if (cleaningUp) {
        socket.destroy();
        return;
      }
      runnerSocket = socket;
      runnerDisconnected = new Promise((resolve) => socket.once('close', resolve));
    });
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const port = server.address().port;
    fs.writeFileSync(path.join(moduleDir, 'index.js'), `const socket = require('net').connect(${port}, '127.0.0.1'); socket.on('connect', () => require('fs').writeFileSync(${JSON.stringify(pidFile)}, String(process.pid))); socket.on('close', () => process.exit(0)); socket.on('error', () => process.exit(1)); setTimeout(() => process.exit(0), 90000); module.exports.connect = () => new Promise(() => {});`);
    const wrapper = path.join(dir, 'wrapper.ps1');
    fs.writeFileSync(wrapper, [
      'function Get-Process { param($Name, $ErrorAction) if ($Name -eq "wechatdevtools") { [pscustomobject]@{ Id = $PID; MainWindowTitle = "other" } } }',
      'function Get-NetTCPConnection { param($State, $ErrorAction) [pscustomobject]@{ LocalPort = 9420; OwningProcess = $PID } }',
      `& ${quote(script)} -Project ${quote(project)} -CliPath ${quote(process.execPath)} -AutomatorDir ${quote(path.join(dir, 'auto'))} -WaitReady 0 -ReadyTimeout 0 -WatchdogSeconds ${scenario === 'exception' ? 60 : 15}`,
      'exit $LASTEXITCODE',
    ].join('\n'));
    sentinel = spawn(process.execPath, ['-e', 'setTimeout(() => process.exit(0), 100000)'], { stdio: 'ignore' });
    sentinelCompleted = new Promise((resolve) => { sentinel.on('error', resolve); sentinel.on('exit', resolve); });
    await new Promise((resolve, reject) => { sentinel.once('spawn', resolve); sentinel.once('error', reject); });
    child = spawn('pwsh', ['-NoProfile', '-File', wrapper], { stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', (data) => { output += data; });
    child.stderr.on('data', (data) => { output += data; });
    completed = new Promise((resolve, reject) => { child.on('error', reject); child.on('exit', (code) => resolve(code)); });
    for (let i = 0; i < 200 && !fs.existsSync(pidFile); i++) await sleep(100);
    assert.ok(fs.existsSync(pidFile), `runner did not start: ${output}`);
    assert.ok(runnerSocket, 'runner must hold its own cleanup connection');
    const runnerPid = Number(fs.readFileSync(pidFile, 'utf8'));
    assert.ok(Number.isSafeInteger(runnerPid) && runnerPid > 0);
    const observerScript = [
      `$p=[System.Diagnostics.Process]::GetProcessById(${runnerPid})`,
      '$null=$p.Handle',
      `$m=[Threading.Mutex]::new($false,${quote(mutexName)})`,
      `Set-Content -LiteralPath ${quote(observerReady)} -Value ready`,
      'if (-not $m.WaitOne(60000)) { exit 3 }',
      `try { Set-Content -LiteralPath ${quote(verdictFile)} -Value ([string]$p.HasExited) } finally { $m.ReleaseMutex(); $m.Dispose() }`,
      '$p.WaitForExit(); $p.Dispose()',
    ].join('; ');
    observer = spawn('pwsh', ['-NoProfile', '-Command', observerScript], { stdio: ['ignore', 'pipe', 'pipe'] });
    let observerOutput = '';
    observer.stdout.on('data', (data) => { observerOutput += data; });
    observer.stderr.on('data', (data) => { observerOutput += data; });
    observerCompleted = new Promise((resolve, reject) => { observer.on('error', reject); observer.on('exit', resolve); });
    for (let i = 0; i < 200 && !fs.existsSync(observerReady) && observer.exitCode === null; i++) await sleep(100);
    assert.ok(fs.existsSync(observerReady), `observer did not open runner handle (exit=${observer.exitCode}): ${observerOutput}; wrapper: ${output}`);
    const lockCheck = spawnSync('pwsh', ['-NoProfile', '-Command', `$m=[Threading.Mutex]::new($false,${quote(mutexName)}); if ($m.WaitOne(0)) { $m.ReleaseMutex(); exit 1 } else { exit 0 }`], { encoding: 'utf8', timeout: 5000 });
    assert.equal(lockCheck.status, 0, 'automation lock must be held while runner runs');
    if (scenario === 'exception') fs.writeFileSync(allowException, 'continue');
    if (scenario === 'timeout') {
      for (let i = 0; i < 400 && !fs.existsSync(waitEntered); i++) await sleep(100);
      assert.ok(fs.existsSync(waitEntered), `cleanup wait not reached: ${output}`);
      const delayedLock = spawnSync('pwsh', ['-NoProfile', '-Command', `$m=[Threading.Mutex]::new($false,${quote(mutexName)}); if ($m.WaitOne(0)) { $m.ReleaseMutex(); exit 1 } else { exit 0 }`], { encoding: 'utf8', timeout: 5000 });
      assert.equal(delayedLock.status, 0, 'lock must remain held while exit confirmation is delayed');
    }
    const code = await bounded(completed, 55000);
    assert.equal(code, 1, output);
    if (scenario === 'timeout') assert.match(output, /MP_OBSERVE_RESULT .*reason=runner-timeout/);
    else assert.match(output, /injected post-start failure/);
    for (let i = 0; i < 100 && !fs.existsSync(verdictFile); i++) await sleep(50);
    assert.ok(fs.existsSync(verdictFile), `observer did not acquire lock: ${observerOutput}`);
    assert.equal(fs.readFileSync(verdictFile, 'utf8').trim(), 'True', 'runner must have exited when observer acquired the lock');
    assert.equal(await bounded(observerCompleted, 5000), 0, observerOutput);
    await bounded(runnerDisconnected, 5000);
    assert.equal(sentinel.exitCode, null, 'unrelated sentinel must survive runner timeout');
    assert.equal(sentinel.signalCode, null, 'unrelated sentinel must not be killed');
    assert.doesNotThrow(() => process.kill(sentinel.pid, 0), 'sentinel process must be alive');
    const unlocked = spawnSync('pwsh', ['-NoProfile', '-Command', `$m=[Threading.Mutex]::new($false,${quote(mutexName)}); if ($m.WaitOne(0)) { $m.ReleaseMutex(); exit 0 } else { exit 1 }`], { encoding: 'utf8', timeout: 5000 });
    assert.equal(unlocked.status, 0, 'automation lock must be available after runner exits');
  } finally {
    cleaningUp = true;
    if (child && child.exitCode === null && child.signalCode === null) child.kill();
    if (sentinel && sentinel.exitCode === null && sentinel.signalCode === null) sentinel.kill();
    if (runnerSocket) runnerSocket.destroy();
    const serverClosed = server && server.listening ? new Promise((resolve) => server.close(resolve)) : Promise.resolve();
    try {
      await bounded(Promise.all([completed && completed.catch(() => {}), sentinelCompleted, observerCompleted && observerCompleted.catch(() => {}), serverClosed, runnerDisconnected]), 5000);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
}, 110000);
