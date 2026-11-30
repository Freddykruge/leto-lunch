import { createHash } from 'node:crypto';

const CATALOG = 'https://foodparkleto.ru/restaurants/';
const sources = {
  pahvala: 'https://pahvala.ru/biznes-lanch-leto/',
  gorod: 'https://foodparkleto.ru/articles/gorod-812-vse-po-400-%E2%82%BD/',
  steak: 'https://steakdavay.ru/mainapp/menu/',
  evrasia: 'https://evrasia.rest/menu/lanchi/'
};
const assets = {
  steak: { url: 'https://steakdavay.ru/static/lunch.jpg', type: 'image/jpeg', hash: 'ed75484d2b494c520724d0fd1d73ec3ae6d92d42ba183127baf3b8a439347576' },
  evrasia: { url: sources.evrasia, type: 'application/pdf', hash: 'f0cc0fc61a723c1919ac61e727c4a03f24d2efab6a1f1c2d691614f7ca2c5df5' }
};
const seeds = [
  { id: 'pahvala', name: 'Пахвала & Вкусновица', slug: 'chajhana-pahvala-vkusnovicza' },
  { id: 'gorod', name: 'Город 812', slug: 'gorod-812' },
  { id: 'steak', name: 'Стейк Давай', slug: 'stejk-davaj' },
  { id: 'evrasia', name: 'Евразия', slug: 'evraziya' }
].map(r => ({ ...r, source: sources[r.id], page: CATALOG + r.slug + '/', original: true }));
const fallback = [
  ['Арабия Хаус', 'arabiya-haus'], ['Кореана Light', 'koreana-light'],
  ['NGON', 'ngon'], ['Khao Thai', 'khao-thai'], ['Креветочная', 'krevetochnaia'],
  ['Фрикадельня', 'frikadelnya'], ['Теремок', 'teremok'],
  ['Крошка Картошка', 'kroshka-kartoshka'], ['SBW', 'sbw'],
  ['Вкусно — и точка', 'vkusno-i-tochka'], ['Бургер Кинг', 'burger-king'],
  ['Rostic’s', 'rostics'], ['KIMI-SAN', 'kimi-san'], ['ФРАНКЛИНС БУРГЕР', 'franklins-burger']
].map(([name, id]) => ({ id, name, page: CATALOG, original: false }));
const cache = new Map();
const inFlight = new Map();
const weekNames = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница'];
const weekly = {
  steak: [
    'Столичный или витаминный салат; борщ или суп с фрикадельками; лазанья с курицей или картофельная запеканка с грибами.',
    'Цезарь или овощной салат; суп с фрикадельками или гороховый; шаверма с курицей или колбаски с пюре.',
    'Винегрет или салат с вешенками; харчо или суточные щи; зразы с гречкой или куриные котлеты с пюре.',
    'Овощной салат или салат с вешенками; гороховый суп или суточные щи; карбонара или горбуша с пюре.',
    'Столичный или витаминный салат; харчо или борщ; куриные котлеты с пюре или картофельная запеканка с грибами.'
  ],
  evrasia: [
    'Чечевичный крем-суп; куриный шашлычок с картофелем беби; Цезарь с курицей.',
    'Борщ с курицей; куриный шницель с картофелем Айдахо; дачный салат.',
    'Суп с куриными фрикадельками; бургер с курицей в панко и коул слоу; винегрет.',
    'Суточные щи с курицей; рыбная котлета с рисом и тартаром; азиатский салат.',
    'Рыбный суп по-итальянски; котлета из индейки с пюре; крабовый салат.'
  ]
};
const entities = { amp: '&', quot: '"', apos: "'", nbsp: ' ', lt: '<', gt: '>', ndash: '–', mdash: '—', laquo: '«', raquo: '»' };
const decode = value => value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (all, key) => {
  if (key[0] !== '#') return entities[key.toLowerCase()] ?? all;
  const code = key[1]?.toLowerCase() === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1));
  return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
});
const plain = html => decode(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

async function download(url, force = false) {
  const stored = cache.get(url);
  if (!force && stored && Date.now() - stored.time < 5 * 60_000) return stored;
  if (inFlight.has(url)) return inFlight.get(url);
  const promise = (async () => {
    const response = await fetch(url, { signal: AbortSignal.timeout(18_000), headers: { 'User-Agent': 'LetoLunch/1.0', 'Cache-Control': 'no-cache' } });
    if (!response.ok) throw new Error('Источник ответил HTTP ' + response.status);
    const type = response.headers.get('content-type') || '';
    const reader = response.body.getReader();
    const chunks = []; let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 12 * 1024 * 1024) { await reader.cancel(); throw new Error('Слишком большой ответ источника'); }
      chunks.push(Buffer.from(value));
    }
    const body = Buffer.concat(chunks);
    const value = { body, type, time: Date.now(), checkedAt: new Date().toISOString(), hash: createHash('sha256').update(body).digest('hex') };
    cache.set(url, value);
    return value;
  })();
  inFlight.set(url, promise);
  try { return await promise; } finally { inFlight.delete(url); }
}

function isHtml(value) {
  if (!/text\/html/i.test(value.type) || !/<(?:html|body)\b/i.test(value.body.toString())) throw new Error('Источник вернул неожиданный формат');
}

async function catalog(force) {
  try {
    const value = await download(CATALOG, force); isHtml(value);
    const html = value.body.toString();
    const found = new Map();
    for (const match of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
      let url;
      try { url = new URL(decode(match[1]), CATALOG); } catch { continue; }
      const slug = url.pathname.match(/^\/restaurants\/([^/]+)\/?$/)?.[1];
      if (!slug || url.hostname !== 'foodparkleto.ru') continue;
      const heading = match[2].match(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/i);
      let name = heading ? plain(heading[1]) : '';
      if (!name) {
        const alt = match[2].match(/<img\b[^>]*alt=["']([^"']+)["']/i);
        name = alt ? decode(alt[1]) : '';
      }
      if (!name || name.length > 80) continue;
      const known = seeds.find(r => r.slug === slug || name.toLowerCase().includes(r.name.toLowerCase()) || (r.id === 'pahvala' && /пахвала/i.test(name)));
      const item = known ? { ...known, page: url.href } : { id: slug, name, page: url.href, original: false };
      found.set(item.id, item);
    }
    if (found.size < 8) throw new Error('Не удалось прочитать список заведений');
    for (const r of seeds) if (!found.has(r.id)) found.set(r.id, { ...r, catalogUnconfirmed: true });
    return { restaurants: [...found.values()].sort((a, b) => Number(b.original) - Number(a.original) || a.name.localeCompare(b.name, 'ru')), checkedAt: value.checkedAt, status: 'loaded', source: CATALOG };
  } catch (error) {
    return { restaurants: [...seeds, ...fallback], checkedAt: null, status: 'unavailable', source: CATALOG, message: 'Каталог не загрузился. Показан сохранённый список от 10.11.2026; текущее присутствие заведений не подтверждено.' };
  }
}

async function menu(id, force) {
  if (!sources[id]) return { status: 'unknown', message: 'Проверенного источника меню ланчей нет. Меню и цены уточняйте на странице заведения.', offers: [] };
  const base = { source: sources[id], status: 'published', offers: [], message: '', checkedAt: null };
  try {
    if (assets[id]) {
      const asset = assets[id]; const value = await download(asset.url, force);
      const valid = id === 'evrasia' ? value.body.subarray(0, 4).toString() === '%PDF' : value.body[0] === 255 && value.body[1] === 216;
      if (!valid) throw new Error('Вместо меню источник вернул другой документ');
      Object.assign(base, { checkedAt: value.checkedAt, asset: asset.url, assetType: asset.type });
      base.message = 'Опубликованное меню сети. Срок действия и применимость к филиалу в ТРК «Лето» не подтверждены. Наличие блюд уточняйте в ресторане.';
      if (value.hash === asset.hash) {
        base.reviewedAt = '2026-11-10';
        if (id === 'evrasia') base.offers = [
          { title: 'Ланч дня', price: 495, detail: 'Будни, с открытия до 16:00. Напиток отдельно — 95 ₽.' }
        ];
        else base.offers = [
          { title: 'Ланч в файле сети', price: 380, detail: 'До 17:00, по одному блюду из каждого раздела. В файле нет даты и привязки к «Лето».' }
        ];
        base.weekly = weekly[id];
      } else {
        base.status = 'changed'; base.message = 'Источник опубликовал другой файл. Прежние цены и расшифровка скрыты. Смотрите загруженный оригинал; дата действия и филиал требуют проверки.';
      }
      return base;
    }
    const value = await download(sources[id], force); isHtml(value);
    base.checkedAt = value.checkedAt;
    const text = plain(value.body.toString());
    if (id === 'gorod') {
      const amount = text.match(/по фиксированной цене\s*(\d[\d\s]*)\s*[₽р]/i)?.[1];
      if (!amount) throw new Error('Структура страницы изменилась; цену прочитать не удалось');
      base.offers = [{ title: 'Фиксированная цена за блюдо', price: Number(amount.replace(/\s/g, '')), detail: 'Кроме раздела specials. Это цена отдельного блюда, а не комплексного ланча.' }];
      base.menuPage = 'https://gorod812-cafe.ru/main-menu';
      base.message = 'Цена загружена со страницы FOOD PARK «Лето». Состав отдельного бизнес-ланча не подтверждён.';
    } else {
      const configs = [
        ['ВКУСНЫЙ ОБЕД', 'Салат дня, суп дня, лепёшка, чай.'],
        ['ПАХВАЛЬНЫЙ ОБЕД', 'Салат или суп дня, горячее, лепёшка, чай.'],
        ['ПАХВАЛЬНО-ВКУСНЫЙ ОБЕД', 'Салат дня, суп дня, горячее, лепёшка, чай.']
      ];
      for (const [title, detail] of configs) {
        const start = text.indexOf(title);
        const section = start >= 0 ? text.slice(start + title.length, start + title.length + 230) : '';
        const amount = section.match(/(\d{2,5})\s*руб\./i);
        if (amount) base.offers.push({ title, price: Number(amount[1]), detail: section.slice(0, amount.index).trim() || detail });
      }
      if (base.offers.length !== 3) throw new Error('Структура меню изменилась; цены прочитать не удалось');
      base.status = 'undated';
      base.message = 'Опубликованные цены комплектов без подтверждения срока действия. Меню на сегодняшнюю дату автоматически не подтверждается; салат, суп и горячее дня не подставляются. Смотрите календарь и часы на странице ресторана.';
    }
    return base;
  } catch (error) {
    return { ...base, status: 'unavailable', offers: [], asset: null, checkedAt: null, message: 'Не удалось загрузить меню. Актуальные цены и блюда не подтверждены. Откройте официальный источник. Причина: ' + error.message };
  }
}


export { catalog, menu };
