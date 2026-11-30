import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { menuForDate, dataAgeMessage } from '../lib/menu-view.mjs';
import { mergeMenu } from '../lib/snapshot.mjs';
test('weekday changes at Moscow midnight independently of build time', () => {
  const stored = { status: 'published', offers: [], weekly: ['mon', 'tue', 'wed', 'thu', 'fri'] };
  assert.match(menuForDate(stored, new Date('2026-11-09T21:30:00Z')).offers[0].detail, /^tue/);
  assert.match(menuForDate(stored, new Date('2026-11-13T21:30:00Z')).offers[0].title, /выходной/);
  assert.equal(stored.offers.length, 0);
});
test('changed documents never reuse old structured dishes', () => {
  const changed = mergeMenu({ status: 'changed', checkedAt: '2026-11-10T08:00:00Z', offers: [] }, { status: 'published', offers: [{ price: 495 }] }, '2026-11-10T08:00:00Z');
  assert.deepEqual(menuForDate(changed).offers, []);
});
test('failed update preserves original timestamp and marks saved data stale', () => {
  const previous = { status: 'published', checkedAt: '2026-11-09T08:00:00Z', offers: [{ price: 495 }], message: 'Нет подтверждения филиала.' };
  const stale = mergeMenu({ status: 'unavailable', offers: [] }, previous, '2026-11-10T08:00:00Z');
  assert.equal(stale.checkedAt, previous.checkedAt);
  assert.equal(stale.status, 'stale');
  assert.equal(stale.lastAttemptAt, '2026-11-10T08:00:00Z');
  assert.match(stale.message, /не удалась/);
  const repeated = mergeMenu({ status: 'unavailable', offers: [] }, stale, '2026-11-11T08:00:00Z');
  assert.equal(repeated.message, stale.message);
});
test('data older than one day has an explicit age message', () => {
  assert.match(dataAgeMessage('2026-11-09T08:00:00Z', Date.parse('2026-11-10T08:01:00Z')), /больше суток/);
  assert.equal(dataAgeMessage('2026-11-10T08:00:00Z', Date.parse('2026-11-10T08:01:00Z')), '');
});
test('browser paths work below a GitHub project subdirectory', async () => {
  const root = new URL('https://example.github.io/leto-lunch/');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const script = html.match(/<script type="module" src="([^"]+)"/)[1];
  assert.equal(new URL(script, root).pathname, '/leto-lunch/app.mjs');
  assert.equal(new URL('./data/menus.json', new URL(script, root)).pathname, '/leto-lunch/data/menus.json');
  const app = await readFile(new URL('../app.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /fetch\(['"]\/api\//);
});
