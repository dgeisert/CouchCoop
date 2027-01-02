// Serves dist/ for a look before deploying: node tools/serve.mjs [port] [--relay]. Follows the redirects in vercel.json
// that matter locally. With --relay it also runs the relay from ../base-game, so nothing on this machine touches the
// public one (build with RELAY=http://localhost:8090 to match, as `npm start` does).
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = process.env.DIST || join(dirname(fileURLToPath(import.meta.url)), '..', 'dist'), port = +process.argv[2] || 8090;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.wasm': 'application/wasm', '.ttf': 'font/ttf', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.mp4': 'video/mp4', '.glb': 'model/gltf-binary' };
const local = process.argv.includes('--relay'); let relay = null;
const server = http.createServer(async (req, res) => {
  if (relay && relay.http(req, res)) return;
  const u = new URL(req.url, 'http://x'), go = (to) => { res.writeHead(307, { Location: to }); res.end(); };
  let p; try { p = normalize(decodeURIComponent(u.pathname)); } catch { p = '/404'; }
  const j = /^\/j\/([^/]+)\/?$/.exec(p); if (j) return go('/join/?code=' + encodeURIComponent(j[1]));
  try {
    if (/\/\./.test(p)) throw 0;
    let f = join(root, p);
    if ((await stat(f)).isDirectory()) { if (!p.endsWith('/')) return go(p + '/' + u.search); f = join(f, 'index.html'); }
    const data = await readFile(f);
    res.writeHead(200, { 'Content-Type': types[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(data);
  } catch { res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(await readFile(join(root, '404.html')).catch(() => 'Not found')); }
});
if (local) relay = (await import('../../base-game/tools/mp-relay.mjs')).attachRelay(server, { path: '/mp' });
server.listen(port, () => console.log(`http://localhost:${port}`));
