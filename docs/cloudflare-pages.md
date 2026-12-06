# 从 Netlify 迁到 Cloudflare Pages

> 目标：先把静态站迁到 Cloudflare Pages，Netlify 保留为回滚入口；以后再把同一份 `dist/` 搬到自己的服务器。

## 1. 为什么是 Cloudflare Pages

- 免费版 **500 次构建/月**、静态请求和带宽不按 Netlify 那种 credits 计费。
- 输出就是纯静态 `dist/`，以后 Nginx / Caddy 可以原样接管。
- 域名 DNS 放在 Cloudflare 后，未来把 A/AAAA 记录指向自己的服务器即可，URL 不变。

Netlify Free 的 300 credits/月、每次生产部署 15 credits，对频繁改样式的博客不够用。

## 2. 先在 Cloudflare 建 Pages 项目

推荐用 Git 集成，不要用一次性拖拽，否则以后 push 不会自动构建。

1. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**。
2. 选择 `LuoJynx/My_Blog`，分支 `main`。
3. 构建配置：
   - Framework preset：**Astro**
   - Build command：`npm run build`
   - Build output directory：`dist`
   - 环境变量：
     - `NODE_VERSION=22`
     - `SITE_URL=https://<项目名>.pages.dev`（绑定自定义域名后改成正式域名）
4. 点 **Save and Deploy**。

`SITE_URL` 会传给 `astro.config.mjs`，决定 canonical、RSS、sitemap 和 `robots.txt` 里的绝对地址。没有设置时会退回旧的 Netlify 域名，所以这一步不要漏。

## 3. 绑定自定义域名（强烈建议）

`*.pages.dev` 在国内经常不可用，而且以后换服务器会改 URL。建议现在就绑一个自己的域名：

1. Pages 项目 → **Custom domains** → **Set up a custom domain**。
2. 按提示在 Cloudflare DNS 添加 CNAME/AAAA。
3. 等待证书签发。
4. 回到 Pages → **Settings** → **Environment variables**，把 `SITE_URL` 改成正式域名。
5. 重新部署一次。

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
   - Pull requests：Read and write（当前用了 `editorial_workflow`，没有这个权限会在发布时失败）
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

- [ ] Pages 构建日志显示 `11 page(s) built`
- [ ] `https://你的域名/` 出现「在边缘处，写一点东西」
- [ ] `https://你的域名/posts/hello-marginalia/` 200
- [ ] `https://你的域名/robots.txt` 里的 Sitemap 是新域名
- [ ] `https://你的域名/search.json` 含正文文本
- [ ] `/admin/` 能用 token 登录并保存一篇测试草稿
- [ ] 旧 Netlify 站先不要删；确认新站稳定后再处理

## 7. 以后迁到自己的服务器

1. 在服务器上 `git clone` 仓库，`npm ci && npm run build`。
2. Nginx / Caddy 的 root 指向 `dist/`。
3. Cloudflare DNS 把域名的 A/AAAA 从 Pages 改成服务器 IP；需要 CDN 就保留橙色云，不需要就设为 DNS only。
4. 大陆服务器需要 ICP 备案；海外服务器不需要。
5. `SITE_URL` 继续用同一个正式域名，所以 canonical、RSS、sitemap 都不用改。
6. `/admin` 的 token 登录可以继续用；如果以后部署了 OAuth Worker，也可以继续用 Worker。

## 8. 可选：Wrangler 直接上传

不想接 Git 时，可以本地构建后直接上传：

```bash
npm run build
npx wrangler pages project create <项目名> --production-branch main
npx wrangler pages deploy dist --project-name <项目名> --branch main
```

这种方式不会在 push 时自动构建；只适合临时验证。长期还是用 Git 集成。
