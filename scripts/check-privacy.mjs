// 隐私与凭据扫描：检查工作区与提交历史里是否混入了不该公开的内容。
//
// 用法：
//   npm run privacy              扫工作区 + 全部历史
//   npm run privacy -- --staged  只扫暂存区（pre-commit 用）
//   npm run privacy -- --quiet   只在有命中时输出
//
// 退出码：0 干净，1 有命中。
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const onlyStaged = args.includes('--staged');
const quiet = args.includes('--quiet');

/** 令牌与密钥：命中即高风险 */
const SECRET_RULES = [
  { id: 'github-token', label: 'GitHub 令牌', re: /\bgh[pousr]_[A-Za-z0-9]{30,}\b/g },
  { id: 'github-pat', label: 'GitHub 细粒度令牌', re: /\bgithub_pat_[A-Za-z0-9_]{40,}\b/g },
  { id: 'openai-key', label: 'OpenAI 密钥', re: /\bsk-[A-Za-z0-9]{32,}\b/g },
  { id: 'aws-key', label: 'AWS Access Key', re: /\bAKIA[0-9A-Z]{16}\b/g },
  { id: 'google-key', label: 'Google API Key', re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { id: 'slack-token', label: 'Slack 令牌', re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g },
  { id: 'private-key', label: '私钥文件内容', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
];

/**
 * 工作端 / 工具链名称：写进公开仓库会暴露你在用什么干活。
 * 用拼接避免这段源码自己被扫到。
 */
const TOOL_WORDS = [
  'work' + 'buddy',
  'deepseek' + '[\\s_-]*harness',
  'deepseek' + '_hareness',
  '\\bdsh\\b',
];
SECRET_RULES.push({
  id: 'tool-name',
  label: '工作端名称',
  re: new RegExp(TOOL_WORDS.join('|'), 'gi'),
});

/** 邮箱白名单：站点本来就公开，或 GitHub 自己的地址 */
const EMAIL_ALLOW = [
  'luojynx@outlook.com',
  'noreply@github.com',
  'example.com',
  'users.noreply.github.com',
];

const EMAIL_RE = /[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;
/** 盘符路径：排除 URL 里的 `https://` 之类 */
const WIN_PATH_RE = /(?<![\w:])([A-Za-z]:[\\/](?![\\/])[^\s"'`)]{3,})/g;
const CN_PHONE_RE = /(?<!\d)(1[3-9]\d{9})(?!\d)/g;
const CN_ID_RE = /(?<!\d)(\d{17}[\dXx])(?!\d)/g;

const maskEmail = (value) => {
  const [name, domain] = value.split('@');
  if (!domain) return '***';
  const head = name.slice(0, 2);
  return `${head}${'*'.repeat(Math.max(2, name.length - 2))}@${domain}`;
};
const maskPath = (value) => {
  const parts = value.split(/[\\/]/);
  return `${parts[0]}\\…\\${parts[parts.length - 1] ?? ''}`;
};
const maskDigits = (value) => `${value.slice(0, 3)}${'*'.repeat(value.length - 6)}${value.slice(-3)}`;

const findings = [];

function scanText(text, where) {
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    // URL 先摘掉，避免把 https:// 误判成盘符路径
    const noUrls = line.replace(/https?:\/\/\S+/g, ' ');

    for (const rule of SECRET_RULES) {
      for (const match of noUrls.matchAll(rule.re)) {
        findings.push({ where: `${where}:${index + 1}`, label: rule.label, sample: match[0].slice(0, 6) + '…' });
      }
    }

    for (const match of noUrls.matchAll(EMAIL_RE)) {
      const full = match[0];
      if (EMAIL_ALLOW.some((allowed) => full.toLowerCase().endsWith(allowed))) continue;
      findings.push({ where: `${where}:${index + 1}`, label: '邮箱', sample: maskEmail(full) });
    }

    for (const match of noUrls.matchAll(WIN_PATH_RE)) {
      findings.push({ where: `${where}:${index + 1}`, label: '本机绝对路径', sample: maskPath(match[1]) });
    }

    for (const match of noUrls.matchAll(CN_PHONE_RE)) {
      findings.push({ where: `${where}:${index + 1}`, label: '手机号', sample: maskDigits(match[1]) });
    }

    for (const match of noUrls.matchAll(CN_ID_RE)) {
      findings.push({ where: `${where}:${index + 1}`, label: '疑似身份证号', sample: maskDigits(match[1]) });
    }
  });
}

const git = (gitArgs) => execFileSync('git', gitArgs, { maxBuffer: 256 * 1024 * 1024 });

function scanStaged() {
  const files = git(['diff', '--cached', '--name-only', '--diff-filter=ACMR'])
    .toString('utf8')
    .split('\n')
    .filter(Boolean);
  for (const file of files) {
    let text;
    try {
      text = git(['show', `:${file}`]).toString('utf8');
    } catch {
      continue;
    }
    if (text.includes('\u0000')) continue; // 二进制跳过
    scanText(text, file);
  }
  if (!quiet) console.log(`暂存区：检查 ${files.length} 个文件`);
}

function scanWorktree() {
  const files = git(['ls-files']).toString('utf8').split('\n').filter(Boolean);
  let checked = 0;
  for (const file of files) {
    if (file === 'package-lock.json') continue; // 体积大且全是哈希
    let text;
    try {
      text = readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    if (text.includes('\u0000')) continue;
    scanText(text, file);
    checked += 1;
  }
  if (!quiet) console.log(`工作区：检查 ${checked} 个文件`);
}

function scanHistory() {
  const log = git(['log', '--all', '-p', '--format=commit %h %s']).toString('utf8');
  scanText(log, 'history');
  if (!quiet) console.log('历史：扫描全部提交差异');
  // 提交作者/提交者身份单独看，邮箱不落进 diff 也要查
  const emails = git(['log', '--all', '--format=%ae%n%ce']).toString('utf8').split('\n').filter(Boolean);
  const bad = [...new Set(emails)].filter(
    (mail) => !EMAIL_ALLOW.some((allowed) => mail.toLowerCase().endsWith(allowed)),
  );
  for (const mail of bad) {
    findings.push({ where: 'history:author', label: '提交者邮箱', sample: maskEmail(mail) });
  }
}

if (onlyStaged) {
  scanStaged();
} else {
  scanWorktree();
  scanHistory();
}

// 去重：同一位置同一类别只报一次
const unique = [...new Map(findings.map((f) => [`${f.where}|${f.label}|${f.sample}`, f])).values()];

if (unique.length === 0) {
  if (!quiet) console.log('\n✓ 未发现隐私或凭据泄露');
  process.exit(0);
}

console.error(`\n✗ 发现 ${unique.length} 处需要处理：\n`);
for (const f of unique) {
  console.error(`  [${f.label}] ${f.where}  →  ${f.sample}`);
}
console.error('\n处理方式：真实值换成占位符或环境变量；令牌放到 ~/_creds，绝不入库。');
process.exit(1);
