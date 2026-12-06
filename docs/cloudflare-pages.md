# 从 Netlify 迁到 Cloudflare Pages

> 目标：先把静态站迁到 Cloudflare Pages，Netlify 保留为回滚入口；以后再把同一份 `dist/` 搬到自己的服务器。

## 1. 为什么是 Cloudflare Pages

- 免费版 **500 次构建/月**、静态请求和带宽不按 Netlify 那种 credits 计费。
- 输出就是纯静态 `dist/`，以后 Nginx / Caddy 可以原样接管。
- 域名 DNS 放在 Cloudflare 后，未来把 A/AAAA 记录指向自己的服务器即可，URL 不变。

Netlify Free 的 300 credits/月、每次生产部署 15 credits，对频繁改样式的博客不够用。

## 2. 当前 Pages 项目

已经建好并上线：

| 项 | 值 |
| --- | --- |
| 项目名 | `marginalia-jin` |
| 生产分支 | `main` |
| 地址 | https://marginalia-jin.pages.dev |
| 类型 | **Direct Upload**（先快速上线，没有接 Git 自动构建） |

更新流程：

```powershell
npm run deploy:cf
```

这个命令会先 `npm run build`，再用 Wrangler 把 `dist` 上传到 `marginalia-jin`。

> Direct Upload 项目不能事后切换成 Git 集成（Cloudflare 的已知限制）。想要 push 后自动构建，要么删掉项目重建为 Git 项目，要么加一个 GitHub Action；见第 8 节。

## 3. 绑定自定义域名（强烈建议）

`*.pages.dev` 在国内经常不可用，而且以后换服务器会改 URL。建议现在就绑一个自己的域名：

1. Pages 项目 → **Custom domains** → **Set up a custom domain**。
2. 按提示在 Cloudflare DNS 添加 CNAME/AAAA。
3. 等待证书签发。
4. 用正式域名重新构建并部署：

```powershell
$env:SITE_URL="https://你的域名"
npm run deploy:cf
```

Direct Upload 项目没有构建环境变量；`SITE_URL` 是在本地构建时传进去的。也可以把 `astro.config.mjs` 的 fallback 改成正式域名，这样以后直接 `npm run deploy:cf` 即可。

然后把 `public/admin/config.yml` 里的三处域名改成正式域名：

```yaml
site_url: https://你的域名
display_url: https://你的域名
logo_url: https://你的域名/favicon.svg
```

`astro.config.mjs` 不再需要手改；它优先读 `SITE_URL`。

## 4. 后台 `/admin` 登录

迁移后不再使用 Netlify 的 OAuth 网关。当前配置是：

```yaml
backend:
  name: github
  repo: LuoJynx/My_Blog
  branch: main
  auth_methods: [token]
```

登录方式：

1. 打开 `https://你的域名/admin/`。
2. 点 **Sign In with Token**。
3. 按提示到 GitHub 创建 **Fine-grained personal access token**：
   - Repository access：只选 `LuoJynx/My_Blog`
   - Contents：Read and write

当前是 Simple Workflow，Save 直接提交 `main`；不需要 Pull requests 权限。
4. 粘贴 token，登录。

Token 存在浏览器 localStorage，只适合自己一个人用。不要把 token 提交到仓库。

如果以后想要「Sign In with GitHub」按钮，再部署官方 OAuth Worker：

- <https://github.com/sveltia/sveltia-cms-auth>
- 部署到 Cloudflare Workers，配置 `GITHUB_CLIENT_ID`、`GITHUB_CLIENT_SECRET`、`ALLOWED_DOMAINS`
- 在 `config.yml` 里加 `base_url: https://sveltia-cms-auth.<你的子域>.workers.dev`
- 把 `auth_methods` 改成 `[oauth, token]`

## 5. 已经为 Cloudflare 做好的仓库改动

- `public/_headers`：`/_astro/*` 长缓存；`/admin/*` noindex；全站 `nosniff` 与 `Referrer-Policy`。
- `src/pages/robots.txt.ts`：sitemap 地址跟随 `Astro.site`，不再写死 Netlify 域名。
- `.node-version`：`22`。
- `astro.config.mjs`：`site` 优先读 `SITE_URL`。
- `public/admin/config.yml`：默认 token 登录，摆脱 Netlify OAuth。
- `netlify.toml` 保留，方便回滚；Cloudflare Pages 会忽略它。

## 6. 验证清单

- [ ] 本地 `npm run deploy:cf` 显示 `Uploaded 22 files` 与 `Deployment complete`
- [ ] `https://marginalia-jin.pages.dev/` 出现「在边缘处，写一点东西」
- [ ] `https://marginalia-jin.pages.dev/posts/hello-marginalia/` 200
- [ ] `https://marginalia-jin.pages.dev/robots.txt` 里的 Sitemap 是 pages.dev
- [ ] `https://marginalia-jin.pages.dev/search.json` 含正文文本
- [ ] `/admin/` 能用 token 登录并保存一篇测试草稿
- [ ] 旧 Netlify 站先不要删；确认新站稳定后再处理

## 7. 以后迁到自己的服务器

1. 在服务器上 `git clone` 仓库，`npm ci && npm run build`。
2. Nginx / Caddy 的 root 指向 `dist/`。
3. Cloudflare DNS 把域名的 A/AAAA 从 Pages 改成服务器 IP；需要 CDN 就保留橙色云，不需要就设为 DNS only。
4. 大陆服务器需要 ICP 备案；海外服务器不需要。
5. `SITE_URL` 继续用同一个正式域名，所以 canonical、RSS、sitemap 都不用改。
6. `/admin` 的 token 登录可以继续用；如果以后部署了 OAuth Worker，也可以继续用 Worker。

## 8. 想 push 后自动部署

当前 `marginalia-jin` 是 Direct Upload，push 不会自动构建。两个选择：

### A. GitHub Action（保留当前项目，已加入 workflow）

仓库已有 [`.github/workflows/deploy-cloudflare.yml`](../.github/workflows/deploy-cloudflare.yml)，在 `main` 有新提交时自动执行：

```bash
npm ci
npm run build
npx wrangler pages deploy dist --project-name marginalia-jin --branch main
```

现在只差两个 GitHub secret：

1. 打开这个预填好权限的 Cloudflare 模板链接：

   <https://dash.cloudflare.com/profile/api-tokens?permissionGroupKeys=%5B%7B%22key%22%3A%22page%22%2C%22type%22%3A%22edit%22%7D%5D&accountId=16603d2eb681ba29bbc1692562a2dde9&zoneId=all&name=marginalia-pages-deploy>

   它会自动填好 **Account → Cloudflare Pages → Edit**，确认账户是 `your-account's Account`，点 Continue → Create Token，复制 token。

2. 打开 <https://github.com/LuoJynx/My_Blog/settings/secrets/actions>
3. **New repository secret** → `CLOUDFLARE_API_TOKEN`，粘贴刚才的 token
4. **New repository secret** → `CLOUDFLARE_ACCOUNT_ID`，值 `16603d2eb681ba29bbc1692562a2dde9`

没有 secret 时 workflow 会打印 warning 并跳过，不会把站点弄坏；加好后下一次 publish 就会自动部署。

### B. 删掉 Direct Upload 项目，重建为 Git 项目

Cloudflare 不允许 Direct Upload 项目切换成 Git 集成。重建会暂时失去 `marginalia-jin.pages.dev`，需要重新绑定自定义域名；不建议在已有流量后做。

在接好自动构建前，更新站点就用：

```powershell
npm run deploy:cf
```
