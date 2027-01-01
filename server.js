// Статичний сервер без залежностей. Типово слухає лише цей комп'ютер.
//   npm start            -> http://localhost:8080
//   HOST=0.0.0.0 PORT=80 -> доступ з мережі (вмикати свідомо: автентифікації тут немає)
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const HOST = process.env.HOST ?? '127.0.0.1';
const PORT = Number(process.env.PORT ?? 8080);

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.tif': 'image/tiff', '.pdf': 'application/pdf',
};
const PAGES = { '/': '/index.html', '/mapy': '/mapy.html', '/pobut': '/pobut.html', '/arkush': '/arkush.html', '/perepys': '/perepys.html', '/perepys-1715-1720': '/perepys-1715-1720.html',
  '/perepys-1828': '/perepys-1828.html', '/napad-1750': '/napad-1750.html', '/budivli-1774': '/budivli-1774.html', '/hramota-1373': '/hramota-1373.html', '/hazety': '/hazety.html', ...Object.fromEntries([1489, 1672, 1684, 1702, 1711, 1751, 1773, 1864].map((y) => [`/opys-${y}`, `/opys-${y}.html`])) };

function resolve(pathname) {
  const path = PAGES[pathname] ?? pathname;
  const base = join(root, 'public');
  const file = normalize(join(base, path));
  return file.startsWith(base + sep) ? file : null;
}

const server = createServer(async (req, res) => {
  const fail = (code, text) => res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' }).end(text);
  if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405, 'Метод не підтримується');
  let file;
  try {
    file = resolve(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  } catch {
    return fail(400, 'Некоректна адреса');
  }
  const info = file && !file.includes('\0') ? await stat(file).catch(() => null) : null;
  if (!info?.isFile()) return fail(404, 'Сторінку не знайдено');

  const etag = `"${info.size.toString(36)}-${info.mtimeMs.toString(36)}"`;
  const headers = { 'Cache-Control': 'no-cache', ETag: etag, 'X-Content-Type-Options': 'nosniff' };
  if (req.headers['if-none-match'] === etag) return res.writeHead(304, headers).end();
  res.writeHead(200, {
    ...headers, 'Content-Type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream', 'Content-Length': info.size,
  });
  if (req.method === 'HEAD') return res.end();
  createReadStream(file).on('error', () => res.destroy()).pipe(res);
});

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Порт ${PORT} зайнятий. Спробуйте: PORT=8081 npm start` : e.message);
  process.exit(1);
});
server.listen(PORT, HOST, () => console.log(`Сайт працює: http://${HOST === '127.0.0.1' ? 'localhost' : HOST}:${PORT}`));
