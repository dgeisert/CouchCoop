// Serves dist/ for a look before deploying: node tools/serve.mjs [port]. Follows the redirects in vercel.json that matter
// locally. Unlike `npm start` in a game it has no relay, so the games use the public one, as they do on couchcoop.io.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist'), port = +process.argv[2] || 8090;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.wasm': 'application/wasm', '.ttf': 'font/ttf', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.mp4': 'video/mp4', '.glb': 'model/gltf-binary' };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), go = (to) => { res.writeHead(307, { Location: to }); res.end(); };
  let p; try { p = normalize(decodeURIComponent(u.pathname)); } catch { p = '/404'; }
  const j = /^\/j\/([^/]+)\/?$/.exec(p); if (j) return go('/join/?code=' + encodeURIComponent(j[1]));
  try {
    if (/\/\./.test(p)) throw 0;
    let f = join(root, p);
    if ((await stat(f)).isDirectory()) { if (!p.endsWith('/')) return go(p + '/' + u.search); f = join(f, 'index.html'); }
    const data = await readFile(f);
    res.writeHead(200, { 'Content-Type': types[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(data);
  } catch { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found'); }
}).listen(port, () => console.log(`http://localhost:${port}`));
