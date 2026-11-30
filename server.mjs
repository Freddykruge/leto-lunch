// Optional local preview; not required on GitHub Pages.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/app.mjs', ['app.mjs', 'application/javascript; charset=utf-8']],
  ['/lib/menu-view.mjs', ['lib/menu-view.mjs', 'application/javascript; charset=utf-8']],
  ['/data/menus.json', ['data/menus.json', 'application/json; charset=utf-8']]
]);
const port = Number(process.env.PORT || 3000);
http.createServer(async (request, response) => {
  const file = files.get(new URL(request.url, 'http://localhost').pathname);
  if (request.method !== 'GET' || !file) { response.writeHead(404); response.end('Not found'); return; }
  try {
    const body = await readFile(new URL('./' + file[0], import.meta.url));
    response.writeHead(200, { 'Content-Type': file[1], 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); response.end(body);
  } catch { response.writeHead(404); response.end('File missing'); }
}).listen(port, '127.0.0.1', () => console.log('Локальный просмотр: http://localhost:' + port));
