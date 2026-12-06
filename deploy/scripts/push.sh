#!/usr/bin/env bash
# 边际 Marginalia · 一键推送到自建服务器
#
# 用法：
#   ./deploy/scripts/push.sh user@服务器IP /var/www/marginalia/dist
#
# 做的事：构建 → 隐私扫描 → rsync 覆盖 → 提示验证
# 不做的事：不碰 DNS、不重启服务（静态站点不需要重启）
set -euo pipefail

TARGET="${1:-}"
REMOTE_DIR="${2:-/var/www/marginalia/dist}"
SITE_URL_VALUE="${SITE_URL:-}"

if [[ -z "$TARGET" ]]; then
  echo "用法: $0 user@host [远端dist路径]"
  echo "提示: SITE_URL=https://你的域名 $0 user@host"
  exit 1
fi

cd "$(dirname "$0")/../.."

echo "→ 隐私扫描"
npm run privacy

echo "→ 构建"
if [[ -n "$SITE_URL_VALUE" ]]; then
  SITE_URL="$SITE_URL_VALUE" npm run build
else
  echo "  ⚠ 未设置 SITE_URL，canonical / sitemap / RSS 会指向回退域名"
  npm run build
fi

echo "→ 传输到 $TARGET:$REMOTE_DIR"
rsync -avz --delete --checksum dist/ "$TARGET:$REMOTE_DIR/"

echo ""
echo "✓ 已推送。验证："
echo "  curl -sI https://你的域名/ | head -1"
echo "  curl -s https://你的域名/robots.txt | grep -i sitemap"
