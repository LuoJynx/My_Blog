# 边际 Marginalia · 腾讯云搬迁包
#
# 这份目录是"照单执行"的搬迁资产：配置、脚本、清单都在这里。
# 目标：把现在跑在 Cloudflare Pages 的站，搬到你自己的服务器上，
#       域名、DNS、证书、缓存、安全头、动态端点全部对齐，不留尾巴。
#
# 顺序：01 → 02 → 03 → 04 → 05 → 06，每步都有验证命令。

## 0. 搬迁前先确认这三件事

| 项 | 现状 | 搬迁后 |
| --- | --- | --- |
| 静态站点 | Cloudflare Pages（Direct Upload） | 服务器上的 `dist/`，由 Nginx 或 Caddy 提供 |
| 动态端点 | `functions/api/daylight.js`（取 IP 位置） | 见 04，可选；不做也不影响站点 |
| 内容后台 | GitHub API（与托管平台无关） | **完全不用改** |

**关键判断：这个站 90% 是静态文件。** 搬迁的主要工作量在服务器配置和 DNS，不在代码。

## 1. 服务器准备

```bash
# 以 Ubuntu 22.04 / Debian 12 为例，2 核 2G 足够
sudo apt update && sudo apt install -y nginx git curl

# Node 22（构建用，服务器上也可以只负责托管、由 CI 构建后 rsync 上来）
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

# 目录约定
sudo mkdir -p /var/www/marginalia
sudo chown -R $USER:$USER /var/www/marginalia
```

## 2. 部署静态产物

**方式 A（推荐）：CI 构建 + rsync**

在 GitHub Actions 里构建，然后把 `dist/` 推到服务器。服务器不需要 Node，只跑 Nginx。

```bash
# 本地手动推一次（roadmap：之后写成 workflow）
rsync -avz --delete dist/ user@服务器IP:/var/www/marginalia/dist/
```

`--delete` 很重要：删掉的文章不会在服务器上残留。

**方式 B：服务器上构建**

```bash
cd /var/www/marginalia
git clone https://github.com/LuoJynx/My_Blog.git repo
cd repo && npm ci && SITE_URL=https://你的域名 npm run build
```

两种方式产出的 `dist/` 完全一致。选 A 的话服务器上不用装 Node。

## 3. Web 服务器

二选一，配置都在本目录：

| 方案 | 文件 | 适用 |
| --- | --- | --- |
| Nginx | `nginx/marginalia.conf` | 主流、资料多、和腾讯云镜像默认一致 |
| Caddy | `caddy/Caddyfile` | 自动 HTTPS，配置短；不想折腾证书就选它 |

**Nginx 的关键三点**（配置里已写好）：

1. `build.format: 'directory'` 意味着每篇文章是 `posts/xxx/index.html`，必须用 `try_files $uri $uri/index.html $uri.html =404`。
2. `/_astro/*` 带内容哈希，可以设 `immutable` 一年缓存——**这跟 Cloudflare 上的 `_headers` 完全等价**。
3. `/admin/*` 必须 `noindex`，否则后台入口会被搜索引擎收录。

## 4. 动态端点（可选）

现在只有一个端点：`/api/daylight`，用来取访客经纬度算日出日落。

搬到腾讯云后有两条路：

| 方案 | 做法 | 代价 |
| --- | --- | --- |
| **A. 不做**（推荐先这样） | 删掉 `functions/`，前端会自动退回"跟随系统偏好" | 日出日落功能消失，其余零影响 |
| B. 用 Node 补上 | 跑 `server/index.mjs`（本目录提供），用 `X-Forwarded-For` + IP 库定位 | 要维护一个常驻进程 + IP 库文件 |

方案 A 之所以可行：前端 `DaylightTheme.astro` 的设计就是「拿不到位置就退回系统偏好」，删掉端点不会报错、不会白屏。

如果以后要补，`server/index.mjs` 已经把接口契约固定成 `/api/daylight → { latitude, longitude, timezone }`，前端不用改一行。

## 5. 域名与 DNS

这一步最容易出错，按顺序做：

1. **先降低原记录 TTL**（Cloudflare DNS 里改成 60 秒），等 5 分钟生效——否则回滚要等几小时。
2. 在腾讯云 DNSPod 添加域名，拿两条 NS 记录。
3. 域名注册商处把 NS 改成腾讯云的（**这一步会接管全部解析**）。
4. 添加记录：

| 类型 | 主机记录 | 值 | 说明 |
| --- | --- | --- | --- |
| A | `@` | 服务器 IPv4 | 主域名 |
| AAAA | `@` | 服务器 IPv6（有则加） | 可选 |
| CNAME | `www` | `@` | www 跳主域 |

5. **证书**：Caddy 自动申请；Nginx 用 `certbot --nginx -d 你的域名 -d www.你的域名`。
6. **备案**：服务器在中国大陆，域名必须已备案，否则 80/443 会被拦。这一步在搬迁前就要办完，周期最长。

## 6. 切换与验证

```bash
# 域名切换后，逐项验证（缺一不可）
curl -sI https://你的域名/ | head -1                 # 200
curl -sI https://你的域名/posts/hello-marginalia/ | head -1
curl -s https://你的域名/robots.txt                  # sitemap 地址应是新域名
curl -s https://你的域名/rss.xml | head -5           # 链接应是新域名
curl -s https://你的域名/search.json | head -c 100   # 搜索索引正常
curl -sI https://你的域名/admin/ | grep -i robots    # 必须 noindex
curl -sI https://你的域名/_astro/随便一个文件.css     # Cache-Control: immutable
```

**构建时必须设 `SITE_URL=https://你的域名`**，否则 canonical / sitemap / RSS 仍然指向 pages.dev——这是换域名最常见的疏漏。

## 7. 回滚

| 场景 | 做法 |
| --- | --- |
| 新服务器有问题 | DNS 改回 Cloudflare 的记录（TTL 已提前调低，几分钟生效） |
| 部署错了版本 | `rsync` 回上一个 `dist/`；或 `git checkout <上一个提交> && npm run build` |
| 证书失败 | Caddy 会自动重试；Nginx 用 `certbot renew --dry-run` 排查 |

**搬迁期间两边同时在线**：Cloudflare Pages 先别删，等新站跑稳一到两周再关。它不花钱。

## 8. 搬迁完成后要改的地方

| 位置 | 改什么 |
| --- | --- |
| `astro.config.mjs` | `site` 的回退域名改成正式域名（或构建时始终传 `SITE_URL`） |
| `public/admin/config.yml` | `site_url` / `display_url` / `logo_url` 三处 |
| `docs/cloudflare-pages.md` | 标注 Cloudflare 已下线 |
| `HANDOVER.md` 第 1 节 | 线上地址、部署方式 |
| GitHub Actions | 部署步骤换成 rsync（或在服务器上 `git pull`） |

## 9. 一句话总结

**代码一行不用改。** 你要做的是：装 Nginx、传 `dist/`、改 DNS、办备案、签证书。这五件事做完，站就在你自己的服务器上了。动态端点可以不做，做了也有现成骨架。
