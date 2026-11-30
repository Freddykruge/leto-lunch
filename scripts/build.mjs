import { mkdir, copyFile, readFile, rm } from 'node:fs/promises';
const data = JSON.parse(await readFile(new URL('../data/menus.json', import.meta.url), 'utf8'));
if (data.schemaVersion !== 1 || !Array.isArray(data.catalog?.restaurants) || !data.menus) throw new Error('Нет корректного файла data/menus.json');
const output = new URL('../_site/', import.meta.url);
await rm(output, { recursive: true, force: true });
await mkdir(new URL('lib/', output), { recursive: true });
await mkdir(new URL('data/', output), { recursive: true });
for (const file of ['index.html', 'app.mjs', 'lib/menu-view.mjs', 'data/menus.json', '.nojekyll']) {
  await copyFile(new URL('../' + file, import.meta.url), new URL(file, output));
}
console.log('Статический сайт подготовлен в _site/');
