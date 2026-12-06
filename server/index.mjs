// 边际 Marginalia · 搬迁后的动态端点骨架（零依赖）
//
// 用途：在腾讯云上替代 Cloudflare Pages Functions。只实现一个契约：
//   GET /api/daylight  →  { latitude, longitude, timezone }
// 前端（DaylightTheme.astro）只认这个形状，所以搬迁时前端一行不用改。
//
// 启动：
//   node server/index.mjs            # 默认 127.0.0.1:8787
//   PORT=9000 node server/index.mjs
//
// 不建议直接对公网开端口：让 Nginx / Caddy 反代到它（见 deploy/ 里的注释段）。
import { createServer } from 'node:http';

const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? '127.0.0.1';

/**
 * 从反向代理传来的 X-Forwarded-For 里取客户端 IP。
 * 只信任第一段，且要求前面有反代（否则这个头可被伪造）。
 */
function clientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress ?? '';
}

/**
 * 把 IP 解析成经纬度。
 *
 * 默认返回 null —— 前端收到 null 会自动退回"跟随系统偏好"，不会报错。
 * 想启用真实定位，二选一：
 *
 *   1. 离线 IP 库（推荐，无外部请求）：用 ip2region / maxmind 的 mmdb，
 *      把库文件放到 server/data/ 下，在这里同步查询。
 *   2. 腾讯位置服务 API：需要 key，且会把访客 IP 发给腾讯（隐私权衡）。
 *
 * 返回形状必须保持 { latitude, longitude, timezone }。
 */
async function resolveLocation(ip) {
  if (!ip) return null;
  // TODO(搬迁时): 接入 IP 库或第三方定位
  return null;
}

const json = (res, status, body) => {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
    // 位置是访客私有的，禁止任何中间层缓存
    'cache-control': 'private, no-store',
    'x-robots-tag': 'noindex',
  });
  res.end(payload);
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);

  if (url.pathname === '/api/daylight' && (req.method === 'GET' || req.method === 'HEAD')) {
    try {
      const location = await resolveLocation(clientIp(req));
      json(res, 200, {
        latitude: location?.latitude ?? null,
        longitude: location?.longitude ?? null,
        timezone: location?.timezone ?? null,
      });
    } catch (error) {
      // 出错也不抛给访问者：返回空值，前端会退回系统偏好
      console.error('[daylight]', error);
      json(res, 200, { latitude: null, longitude: null, timezone: null });
    }
    return;
  }

  if (url.pathname === '/api/health') {
    json(res, 200, { ok: true, uptime: Math.round(process.uptime()) });
    return;
  }

  json(res, 404, { error: 'not found' });
});

server.listen(PORT, HOST, () => {
  console.log(`[marginalia] api listening on http://${HOST}:${PORT}`);
});

// 让 systemd 的 stop / restart 干净退出
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
