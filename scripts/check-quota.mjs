// 配额自查：GitHub Actions 用量 + Cloudflare Pages 部署情况。
//
// 凭据来源（按顺序尝试，均不写入仓库）：
//   1. 环境变量 GITHUB_QUOTA_TOKEN / CLOUDFLARE_QUOTA_TOKEN
//   2. ~/_creds/tokens.txt —— 每行一个，按前缀自动识别
//   3. ~/_creds/github.txt 与 cloudflare.txt —— 各一行
//
// 用法：
//   npm run quota            人类可读报告
//   npm run quota -- --json  机器可读
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const ACCOUNT_ID = '16603d2eb681ba29bbc1692562a2dde9';
const PROJECT = 'marginalia-jin';
const REPO = 'LuoJynx/My_Blog';
const CREDS_DIR = process.env.QUOTA_CREDS_DIR || join(homedir(), '_creds');
const MONTHLY_MINUTES = 2000;
const MAX_FILES = 20000;

const asJson = process.argv.includes('--json');

const isGithubToken = (line) => /^gh[pousr]_|^github_pat_/.test(line);

/** 读取多行凭据文件，按前缀归类 */
function readCombined() {
  try {
    const raw = readFileSync(`${CREDS_DIR}/tokens.txt`, 'utf8').replace(/^\uFEFF/, '');
    const lines = raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'));
    return {
      github: lines.find(isGithubToken) ?? '',
      cloudflare: lines.find((line) => !isGithubToken(line)) ?? '',
      source: `${CREDS_DIR}/tokens.txt`,
    };
  } catch {
    return { github: '', cloudflare: '', source: '' };
  }
}

function readSingle(fileName) {
  try {
    const raw = readFileSync(`${CREDS_DIR}/${fileName}`, 'utf8');
    return raw.replace(/^\uFEFF/, '').trim().split(/\r?\n/)[0].trim();
  } catch {
    return '';
  }
}

const combined = readCombined();
const ghToken = process.env.GITHUB_QUOTA_TOKEN?.trim() || combined.github || readSingle('github.txt');
const cfToken =
  process.env.CLOUDFLARE_QUOTA_TOKEN?.trim() || combined.cloudflare || readSingle('cloudflare.txt');
const ghSource = process.env.GITHUB_QUOTA_TOKEN ? '环境变量' : combined.github ? combined.source : 'github.txt';
const cfSource = process.env.CLOUDFLARE_QUOTA_TOKEN ? '环境变量' : combined.cloudflare ? combined.source : 'cloudflare.txt';

const gh = { token: ghToken, source: ghSource };
const cf = { token: cfToken, source: cfSource };

const monthStart = new Date();
monthStart.setDate(1);
monthStart.setHours(0, 0, 0, 0);

async function ghApi(path) {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: {
      Authorization: `Bearer ${gh.token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'marginalia-quota',
    },
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

async function cfApi(path) {
  const res = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
    headers: { Authorization: `Bearer ${cf.token}`, 'Content-Type': 'application/json' },
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

async function githubPart() {
  if (!gh.token) {
    return { ok: false, error: '缺少 GitHub 令牌', hint: `在 ${CREDS_DIR}/tokens.txt 放一行 GitHub classic PAT（勾 user）` };
  }

  const user = await ghApi('/user');
  if (user.status !== 200) {
    return { ok: false, error: `GitHub 令牌无效（HTTP ${user.status}）`, hint: '重新生成 classic PAT，勾选 user' };
  }
  const login = user.body.login;

  const usage = await ghApi(`/users/${login}/settings/billing/usage`);
  if (usage.status !== 200 || !Array.isArray(usage.body?.usageItems)) {
    return {
      ok: false,
      login,
      error: `账单接口不可用（HTTP ${usage.status}）`,
      hint: '令牌缺少 user 权限；fine-grained 令牌不支持账单接口',
    };
  }

  const items = usage.body.usageItems.filter((i) => i.product === 'actions');
  const minutes = items.reduce((sum, i) => sum + (i.quantity ?? 0), 0);
  const repos = [...new Set(items.map((i) => i.repositoryName).filter(Boolean))];

  const runs = await ghApi(`/repos/${REPO}/actions/runs?per_page=100`);
  const list = runs.status === 200 ? (runs.body.workflow_runs ?? []) : [];
  const inMonth = list.filter((r) => new Date(r.created_at) >= monthStart);

  return {
    ok: true,
    login,
    minutes,
    included: MONTHLY_MINUTES,
    remaining: MONTHLY_MINUTES - minutes,
    percent: (minutes / MONTHLY_MINUTES) * 100,
    items,
    repos,
    runsAvailable: runs.status === 200,
    runsThisMonth: inMonth.length,
    runsFailed: inMonth.filter((r) => r.conclusion && r.conclusion !== 'success').length,
    lastRun: inMonth[0]?.created_at ?? null,
  };
}

async function cloudflarePart() {
  if (!cf.token) {
    return { ok: false, error: '缺少 Cloudflare 令牌', hint: `在 ${CREDS_DIR}/tokens.txt 放一行 Cloudflare Token（Pages:Read + Account Analytics:Read）` };
  }

  const verify = await cfApi('/user/tokens/verify');
  if (verify.status !== 200 || !verify.body?.success) {
    return { ok: false, error: `Cloudflare 令牌无效（HTTP ${verify.status}）`, hint: '重新创建令牌并确认 Account Resources 选 All accounts' };
  }

  const proj = await cfApi(`/accounts/${ACCOUNT_ID}/pages/projects/${PROJECT}`);
  if (proj.status !== 200) {
    return {
      ok: false,
      error: `Pages 项目读取失败（HTTP ${proj.status}）`,
      hint: '令牌缺少 Cloudflare Pages:Read，或账号范围没包含该账号',
    };
  }
  const p = proj.body.result;

  let deploymentsThisMonth = 0;
  let fileCount = 0;
  let latest = null;
  for (let page = 1; page <= 4; page += 1) {
    const res = await cfApi(
      `/accounts/${ACCOUNT_ID}/pages/projects/${PROJECT}/deployments?per_page=25&page=${page}`,
    );
    if (res.status !== 200) break;
    const items = res.body.result ?? [];
    for (const d of items) {
      if (new Date(d.created_on) >= monthStart) deploymentsThisMonth += 1;
    }
    if (page === 1 && items[0]) {
      latest = { created: items[0].created_on, environment: items[0].environment };
      const detail = await cfApi(
        `/accounts/${ACCOUNT_ID}/pages/projects/${PROJECT}/deployments/${items[0].id}`,
      );
      if (detail.status === 200 && detail.body.result?.files) {
        fileCount = Object.keys(detail.body.result.files).length;
      }
    }
    if (items.length < 25) break;
  }

  return {
    ok: true,
    project: p.name,
    branch: p.production_branch,
    domains: p.domains ?? [],
    deploymentsThisMonth,
    fileCount,
    maxFiles: MAX_FILES,
    latest,
  };
}

const ghResult = await githubPart();
const cfResult = await cloudflarePart();

if (asJson) {
  console.log(JSON.stringify({ github: ghResult, cloudflare: cfResult }, null, 2));
  process.exit(0);
}

console.log('=== GitHub Actions ===');
if (!ghResult.ok) {
  console.log(`  ${ghResult.error}`);
  if (ghResult.hint) console.log(`  → ${ghResult.hint}`);
} else {
  console.log(`  账号        ${ghResult.login}`);
  console.log(`  本月已用    ${ghResult.minutes} / ${ghResult.included} 分钟（${ghResult.percent.toFixed(2)}%）`);
  console.log(`  剩余        ${ghResult.remaining} 分钟`);
  console.log(`  仓库        ${ghResult.repos.join(', ') || '—'}`);
  if (ghResult.runsAvailable) {
    console.log(`  本月运行    ${ghResult.runsThisMonth} 次，失败 ${ghResult.runsFailed} 次`);
    if (ghResult.lastRun) console.log(`  最近一次    ${ghResult.lastRun}`);
  } else {
    console.log('  运行明细    跳过（令牌未含 repo 权限，计费数据已够用）');
  }
}

console.log('\n=== Cloudflare Pages ===');
if (!cfResult.ok) {
  console.log(`  ${cfResult.error}`);
  if (cfResult.hint) console.log(`  → ${cfResult.hint}`);
} else {
  console.log(`  项目        ${cfResult.project}（生产分支 ${cfResult.branch}）`);
  console.log(`  域名        ${cfResult.domains.join(', ') || '—'}`);
  console.log(`  本月部署    ${cfResult.deploymentsThisMonth} 次`);
  if (cfResult.fileCount) {
    const pct = ((cfResult.fileCount / cfResult.maxFiles) * 100).toFixed(2);
    console.log(`  文件数      ${cfResult.fileCount} / ${cfResult.maxFiles}（${pct}%）`);
  }
  if (cfResult.latest) console.log(`  最新部署    ${cfResult.latest.created} · ${cfResult.latest.environment}`);
}

console.log('\n=== 免费额度参考 ===');
console.log('  GitHub Actions   2000 分钟/月（私有仓库）');
console.log('  Cloudflare       20000 文件/站，单文件 25 MiB，静态带宽不限量');
console.log('  构建次数         500/月仅在 Pages 自建 Git 集成时计数；本项目构建在 GitHub 跑，不计');
