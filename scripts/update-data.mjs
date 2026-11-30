import { readFile, mkdir, writeFile, rename } from 'node:fs/promises';
import { catalog, menu } from '../lib/sources.mjs';
import { mergeMenu } from '../lib/snapshot.mjs';
const target = new URL('../data/menus.json', import.meta.url);
let previous = null;
try { previous = JSON.parse(await readFile(target, 'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const attemptedAt = new Date().toISOString();
const [freshCatalog, menus] = await Promise.all([
  catalog(true),
  Promise.all(['pahvala', 'gorod', 'steak', 'evrasia'].map(async id => [id, await menu(id, true)]))
]);
const currentCatalog = freshCatalog.status !== 'loaded' && previous?.catalog?.checkedAt
  ? { ...previous.catalog, status: 'stale', message: 'Последняя загрузка каталога не удалась. Показан список предыдущей успешной проверки.' }
  : freshCatalog;
const snapshot = {
  schemaVersion: 1,
  generatedAt: attemptedAt,
  catalog: { ...currentCatalog, lastAttemptAt: attemptedAt },
  menus: Object.fromEntries(menus.map(([id, fresh]) => [id, mergeMenu(fresh, previous?.menus?.[id], attemptedAt)]))
};
await mkdir(new URL('../data/', import.meta.url), { recursive: true });
const temporary = new URL('../data/menus.json.tmp', import.meta.url);
await writeFile(temporary, JSON.stringify(snapshot, null, 2) + '\n');
await rename(temporary, target);
console.log('Каталог:', snapshot.catalog.status, snapshot.catalog.restaurants.length, 'заведений');
for (const [id, value] of Object.entries(snapshot.menus)) {
  console.log(id + ':', value.status);
  if (['unavailable', 'stale', 'changed'].includes(value.status)) console.warn('Требуется проверка источника:', id);
}
