import { createHash } from 'node:crypto';

const CATALOG = 'https://foodparkleto.ru/restaurants/';
const sources = {
  pahvala: 'https://pahvala-leto.ru/obed/',
  gorod: 'https://gorod812-cafe.ru/leto',
  steak: 'https://steakdavay.ru/media/menu_files/%D0%A1%D0%B6%D0%B0%D1%82%D1%8B%D0%B8_%D0%BB%D0%B0%D0%BD%D1%87.jpg',
  evrasia: 'https://evrasia.rest/menu/lanchi/'
};
const menuReferences = {
  teremok: {
    status: 'check-branch',
    source: 'https://t.me/s/teremok_ru?after=1585',
    menuPage: 'https://dostavka.teremok.ru/saint-petersburg',
    menuLabel: 'Меню и предзаказ «Теремка» в Петербурге ↗',
    message: 'В меню сети есть домашние обеды. Состав, наличие и цену для точки на Пулковском шоссе, 25/1 можно проверить в приложении «Ключи от Теремка» после выбора ресторана.',
    offers: [
      { title: 'Домашние обеды сети', detail: '«Экономный», «Разнообразный», «Сытный» и «Спортобед». Публичный прайс именно для точки в ТРК «Лето» не подтверждён.' }
    ]
  },
  'arabiya-haus': {
    status: 'check-branch',
    source: 'https://foodparkleto.ru/restaurants/',
    message: 'FOOD PARK указывает бизнес-ланчи у «Арабия Хаус». Состав и цену можно уточнить в точке или по телефону +7 (812) 666-61-98.'
  },
  'koreana-light': {
    status: 'menu-link',
    source: 'https://koreanalight.ru/restaurants/',
    message: 'На сайте сети выбери «ТРК Лето» и нажми «Открыть меню». Условия обеденных предложений для этой точки требуют проверки.'
  },
  krevetochnaya: {
    status: 'menu-link',
    source: 'https://xn--b1afbavvgmv5c5b.xn--p1ai/',
    menuPage: 'https://disk.yandex.ru/i/m7QDq864UU2PQQ',
    menuLabel: 'Меню «Креветочной» в ТРК «Лето» ↗',
    message: 'Ресторан публикует отдельное основное меню для точки в ТРК «Лето». Сведения о комплексных обедах требуют уточнения.'
  },
  frikadelnya: {
    status: 'menu-link',
    source: 'https://frikadelnia.ru/',
    menuPage: 'https://frikadelnia.ru/pmenu',
    message: 'На сайте сети доступно основное меню. Состав и цену комплексного обеда для ТРК «Лето» можно уточнить у заведения.'
  },
  'kroshka-kartoshka': {
    status: 'check-branch',
    source: 'https://www.kartoshka.com/menu/',
    message: 'Сеть предлагает комбо «Обед». Состав, цену и наличие для ТРК «Лето» можно проверить в приложении «Крошка Картошка» после выбора точки.'
  },
  subway: {
    status: 'menu-link',
    source: 'https://sbw.ru/menu',
    message: 'Доступно основное меню сети SBW. Акция «Комбо дня», которую публиковал ТРК «Лето», закончилась 31 мая 2026 года.'
  }
};
const menuIds = [...Object.keys(sources), ...Object.keys(menuReferences)];
const assets = {
  steak: { url: sources.steak, type: 'image/jpeg', hash: 'ab39ff329b49cae5f18df5daaa1992833cb1d92ca7e7e6f087396783e6e3c0c0' },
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
    'Витаминный салат; куриный суп с лапшой; люля-кебаб с картофелем Айдахо.',
    'Винегрет; гороховый суп; рыбные котлеты с пюре.',
    'Столичный салат; рыбный суп; куриный шницель с гречей.',
    'Коул-слоу; борщ; колбаски с пюре.',
    'Столичный салат; щи с курицей; паста карбонара.'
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
  if (Object.hasOwn(menuReferences, id)) return { offers: [], ...menuReferences[id] };
  if (!sources[id]) return { status: 'unknown', message: 'Проверенного источника меню ланчей нет. Меню и цены уточняйте на странице заведения.', offers: [] };
  const base = { source: sources[id], status: 'published', offers: [], message: '', checkedAt: null };
  try {
    if (assets[id]) {
      const asset = assets[id]; const value = await download(asset.url, force);
      const valid = id === 'evrasia' ? value.body.subarray(0, 4).toString() === '%PDF' : value.body[0] === 255 && value.body[1] === 216;
      if (!valid) throw new Error('Вместо меню источник вернул другой документ');
      Object.assign(base, { checkedAt: value.checkedAt, asset: asset.url, assetType: asset.type });
      base.message = 'Опубликованное меню сети. Срок действия и применимость к филиалу в ТРК «Лето» не подтверждены. Наличие блюд уточняйте в ресторане.';
      if (id === 'steak') {
        base.menuPage = 'https://steakdavay.ru/mainapp/restaurants/f098ea96-7bec-4069-99bc-75b6c0f4d84c/';
        base.menuLabel = 'Филиал «Стейк Давай» в ТРК «Лето» ↗';
      }
      if (id === 'evrasia') {
        base.menuPage = 'https://evrasia.rest/restaurants/';
        base.menuLabel = 'Филиалы «Евразии» ↗';
      }
      if (value.hash === asset.hash) {
        base.reviewedAt = id === 'steak' ? '2026-11-30' : '2026-11-10';
        if (id === 'evrasia') base.offers = [
          { title: 'Ланч дня', price: 495, detail: 'Будни, с открытия до 16:00. Напиток отдельно — 95 ₽.' }
        ];
        else base.offers = [
          { title: 'Ланч из двух блюд', price: 410, detail: 'Салат + суп ИЛИ салат + горячее. По будням до 16:00.' },
          { title: 'Ланч из трёх блюд', price: 450, detail: 'Салат + суп + горячее. По будням до 16:00.' },
          { title: 'Неизменная классика', price: 520, detail: 'Цезарь, суп харчо, котлеты по-домашнему с пюре. По будням до 16:00.' },
          { title: 'Напиток к ланчу', price: 90, detail: 'Чёрный или зелёный чай, американо или эспрессо, сок в ассортименте, морс — на выбор.' }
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
      const price = extractFixedPrice(text);
      if (price === null) throw new Error('Структура страницы ресторана изменилась; цену прочитать не удалось');
      base.status = 'undated';
      base.offers = [{ title: 'Цена на странице филиала «Лето»', price, detail: 'Цена отдельного блюда по опубликованной странице ресторана. Состав блюд и исключения смотрите в меню. Это не стоимость комплексного обеда.' }];
      base.menuPage = 'https://gorod812-cafe.ru/main-menu';
      base.message = 'Основной источник — официальный сайт «Города 812», страница филиала в ТРК «Лето». Дата действия цены не указана.';
      const secondaryUrl = 'https://foodparkleto.ru/articles/gorod-812-vse-po-400-%E2%82%BD/';
      try {
        const secondary = await download(secondaryUrl, force); isHtml(secondary);
        const secondaryPrice = extractFixedPrice(plain(secondary.body.toString()));
        if (secondaryPrice === null) throw new Error('Цена на странице ТРК не прочиталась');
        base.comparison = { source: secondaryUrl, checkedAt: secondary.checkedAt, price: secondaryPrice };
        if (secondaryPrice !== price) {
          base.status = 'conflict';
          base.message += ' Источники расходятся: ресторан указывает ' + price + ' ₽, а FOOD PARK «Лето» — ' + secondaryPrice + ' ₽. Выше показана цена со страницы ресторана; текущую цену уточняйте в заведении.';
        }
      } catch {
        base.message += ' Сверить цену со страницей ТРК сейчас не удалось.';
      }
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
      const hours = text.match(/по будням\s+с\s+\d{1,2}:\d{2}\s+до\s+\d{1,2}:\d{2}/i)?.[0];
      base.message = 'Цены опубликованы на странице филиала «Лето».'
        + (hours ? ' Обеды ' + hours + '.' : '')
        + ' Срок действия цен и состав на сегодня требуют уточнения.';
    }
    return base;
  } catch (error) {
    return { ...base, status: 'unavailable', offers: [], asset: null, checkedAt: null, message: 'Не удалось загрузить меню. Актуальные цены и блюда не подтверждены. Откройте официальный источник. Причина: ' + error.message };
  }
}


export { catalog, menu, menuIds };

// Only a price near the fixed-price statement is accepted, never a dish weight or phone number.
export function extractFixedPrice(text) {
  const value = text.match(/по фиксированной цене\s*(\d[\d\s]{0,8})\s*(?:₽|руб(?:лей|ля|ль|\.)?)/i)?.[1];
  if (!value) return null;
  const price = Number(value.replace(/\s/g, ''));
  return Number.isInteger(price) && price > 0 && price < 100000 ? price : null;
}
