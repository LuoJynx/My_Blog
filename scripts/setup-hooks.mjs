// 让 Git 使用仓库内的钩子目录（.githooks），这样规则随仓库走，不依赖本机 .git/hooks。
// 由 npm 的 prepare 钩子自动执行；不在 git 仓库里时静默跳过。
import { execFileSync } from 'node:child_process';

try {
  execFileSync('git', ['rev-parse', '--git-dir'], { stdio: 'ignore' });
  execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' });
  console.log('[hooks] core.hooksPath → .githooks');
} catch {
  // 不是 git 仓库（例如从压缩包解压），跳过即可
}
