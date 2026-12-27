/**
 * `dev-finish -DryRun` 行为测试用的一次性项目夹具。
 *
 * 把当前检出的 scripts/ 与 package.json 原样放进独立临时 git 项目，不模拟也不改写
 * 生产单跑闸：真实脚本按自己的 PSScriptRoot 算出的项目路径不在真实检出上，
 * 因而拿到自己的互斥体，不占用外层 `dev-finish -Changed` 的同树锁或写真实日志。
 * 仅用于 DryRun；不安装依赖，不复制 node_modules。
 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');

function git(cwd, args) {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      timeout: 60000,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (e) {
    throw new Error(`dev-finish 夹具 git ${args.join(' ')} 失败：${e.stderr || e.message}`);
  }
}

/** Node 24.14 的本机 fs.cpSync(recursive) 原生崩溃（0xC0000409）；用显式 copyFileSync，脚本只有普通文件。 */
function copyTree(source, destination) {
  fs.mkdirSync(destination, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true, recursive: true })) {
    const src = path.join(entry.parentPath, entry.name);
    const rel = path.relative(source, src);
    const dst = path.join(destination, rel);
    if (entry.isDirectory()) fs.mkdirSync(dst, { recursive: true });
    else if (entry.isFile()) fs.copyFileSync(src, dst);
    else throw new Error(`dev-finish 夹具遇到非常规文件：${src}`);
  }
}

/** @param {Record<string, string>} trackedFiles 相对夹具根的初版文件（需已提交给 diff 看基线）。 */
function createDevFinishDryRunProject(trackedFiles = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'devfinish-project-'));
  const cleanup = () => fs.rmSync(root, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 });
  try {
    copyTree(path.join(ROOT, 'scripts'), path.join(root, 'scripts'));
    fs.copyFileSync(path.join(ROOT, 'package.json'), path.join(root, 'package.json'));
    git(root, ['init', '-q']);
    git(root, ['config', 'user.email', 'test@example.com']);
    git(root, ['config', 'user.name', 'test']);
    const paths = ['package.json'];
    for (const [rel, content] of Object.entries(trackedFiles)) {
      const full = path.resolve(root, rel);
      if (!full.startsWith(root + path.sep)) throw new Error(`夹具文件越出临时项目：${rel}`);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, content, 'utf8');
      paths.push(rel);
    }
    git(root, ['add', '--', ...paths]);
    git(root, ['commit', '-qm', 'fixture baseline']);
    return { root, devFinish: path.join(root, 'scripts', 'dev-finish.ps1'), cleanup };
  } catch (e) {
    cleanup();
    throw e;
  }
}

module.exports = { createDevFinishDryRunProject };
