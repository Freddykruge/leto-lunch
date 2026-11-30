import { menuForDate, dataAgeMessage } from './lib/menu-view.mjs';

const $ = id => document.getElementById(id);
const colors = ['#ffad55','#ffd66c','#ff8c81','#86d5d8','#bbd686','#ddb9df','#edbe8b','#a9c2ed'];
let restaurants = [], selected = new Set(), rotation = 0, spinning = false, busy = false, active = null;
let snapshot = null;
try { selected = new Set(JSON.parse(localStorage.getItem('leto-selected-v1') || 'null') || ['pahvala','gorod','steak','evrasia']); } catch { selected = new Set(['pahvala','gorod','steak','evrasia']); }
const participants = () => restaurants.filter(r => selected.has(r.id));
const formatTime = value => new Date(value).toLocaleString('ru-RU', {timeZone:'Europe/Moscow'});
function element(tag, text, className) { const node = document.createElement(tag); if(text !== undefined) node.textContent = text; if(className) node.className = className; return node; }
function link(text, url) { const node = element('a', text, 'source'); node.href = url; node.target = '_blank'; node.rel = 'noopener noreferrer'; return node; }
function persist() { try { localStorage.setItem('leto-selected-v1', JSON.stringify([...selected])); } catch {} }
function lockControls() { $('spin').disabled = spinning || busy || !participants().length; for (const id of ['all','originals','refresh']) $(id).disabled = spinning || busy; for(const node of $('list').querySelectorAll('input')) node.disabled = spinning || busy; }
function draw() {
 const canvas = $('wheel'), ctx = canvas.getContext('2d'), items = participants(), size = 960, center = size/2, radius = 470;
 ctx.clearRect(0,0,size,size); const step = Math.PI*2/Math.max(items.length,1);
 items.forEach((r,i) => { const start = -Math.PI/2+i*step, middle = start+step/2; ctx.beginPath();ctx.moveTo(center,center);ctx.arc(center,center,radius,start,start+step);ctx.closePath();ctx.fillStyle=colors[i%colors.length];ctx.fill();ctx.strokeStyle='#fff6';ctx.lineWidth=3;ctx.stroke();ctx.save();ctx.translate(center+Math.cos(middle)*radius*.72,center+Math.sin(middle)*radius*.72);ctx.rotate(middle+Math.PI/2);ctx.fillStyle='#422310';ctx.font='bold '+(items.length>16?34:44)+'px Arial';ctx.textAlign='center';ctx.fillText(String(i+1),0,0);ctx.restore(); });
 ctx.beginPath();ctx.arc(center,center,83,0,Math.PI*2);ctx.fillStyle='#fff8ed';ctx.fill();ctx.strokeStyle='#7a3f13';ctx.lineWidth=14;ctx.stroke();ctx.fillStyle='#7a3f13';ctx.textAlign='center';ctx.font='bold 27px Arial';ctx.fillText(items.length?'ЛЕТО':'ВЫБЕРИ',center,center+10);
 $('counter').textContent = 'В колесе: '+items.length+' · Всего: '+restaurants.length;
 lockControls();
}
function renderList() {
 const query = $('search').value.toLowerCase().trim(), items = participants(); $('list').replaceChildren();
 for(const r of restaurants) { if(!r.name.toLowerCase().includes(query)) continue;
  const card = element('div', undefined, 'card'+(active===r.id?' selected':'')); const input = element('input');input.type='checkbox';input.checked=selected.has(r.id);input.id='check-'+r.id;input.disabled=spinning||busy;
  input.addEventListener('change',()=>{ if(spinning||busy)return; input.checked?selected.add(r.id):selected.delete(r.id);persist();resetRotation();renderList();draw(); });
  const content=element('div'), label=element('label',(items.findIndex(x=>x.id===r.id)>=0?(items.findIndex(x=>x.id===r.id)+1)+'. ':'')+r.name);label.htmlFor=input.id;content.append(label);
  const button=element('button','Меню и цены ↗');button.addEventListener('click',()=>showMenu(r));content.append(element('br'),button);card.append(input,content);$('list').append(card);
 }
}
function resetRotation() { rotation=0;$('wheel').style.transition='none';$('wheel').style.transform='rotate(0deg)';void $('wheel').offsetWidth;$('wheel').style.transition=''; }
async function loadCatalog() {
 busy=true;lockControls();$('catalog-status').textContent='Загружаем сохранённые данные…';
 try {
  const response=await fetch(new URL('./data/menus.json',import.meta.url),{cache:'no-store'});
  if(!response.ok)throw Error('HTTP '+response.status);
  const data=await response.json();
  if(data.schemaVersion!==1||!Array.isArray(data.catalog?.restaurants)||!data.menus)throw Error('Неверный формат данных');
  snapshot=data;restaurants=data.catalog.restaurants;
  const catalog=data.catalog;
  const parts=['Последняя попытка обновления: '+formatTime(data.generatedAt)];
  if(catalog.checkedAt)parts.push('Каталог получен: '+formatTime(catalog.checkedAt));
  if(catalog.message)parts.push(catalog.message);
  const age=dataAgeMessage(data.generatedAt);if(age)parts.push(age);
  $('catalog-status').textContent=parts.join(' · ');
 } catch {
  $('catalog-status').textContent='Не удалось перечитать данные. '+(snapshot?'Показана ранее загруженная версия.':'Проверь публикацию GitHub Pages и наличие data/menus.json. Для локального просмотра запусти node server.mjs.');
 } finally {busy=false;renderList();draw();}
}
function renderMenu(r,data) {
 const root=$('details');root.replaceChildren(element('h3',r.name));
 const labels={published:'Данные опубликованного источника',conflict:'Источники указывают разные цены',undated:'Дата действия не подтверждена',changed:'Файл меню изменился',unavailable:'Не удалось подтвердить',unknown:'Ланч не подтверждён',stale:'Последняя проверка не удалась','check-branch':'Цену уточни в филиале','menu-link':'Официальное меню'};
 root.append(element('span',labels[data.status]||'Требуется проверка','badge'));
 if(data.checkedAt){root.append(element('p','Источник получен: '+formatTime(data.checkedAt),'muted'));const age=dataAgeMessage(data.checkedAt);if(age)root.append(element('p',age,'notice'));}
 if(data.lastAttemptAt&&!['check-branch','menu-link'].includes(data.status))root.append(element('p','Последняя попытка проверки: '+formatTime(data.lastAttemptAt),'muted'));
 root.append(element('p',data.message,'notice'));
 for(const offer of data.offers||[]) { const block=element('div',undefined,'offer');block.append(element('strong',offer.title));if(Number.isFinite(offer.price))block.append(element('span',offer.price.toLocaleString('ru-RU')+' ₽','price'));block.append(element('p',offer.detail));root.append(block); }
 root.append(link('Страница заведения ↗',r.page));
 if(data.source)root.append(link('Официальный источник ↗',data.source));
 if(data.menuPage)root.append(link(data.menuLabel||'Основное меню ↗',data.menuPage));
 if(data.comparison)root.append(link('Источник ТРК для сравнения ↗',data.comparison.source));
 if(data.asset) {root.append(element('p','Оригинал ниже загружается напрямую с сайта ресторана и может отличаться от сохранённой расшифровки. Если предпросмотр недоступен, открой ссылку.','muted'));root.append(link('Открыть оригинал меню ↗',data.asset));const preview=element('div',undefined,'preview');
  if(data.assetType==='application/pdf'){const frame=element('iframe');frame.src=data.asset;frame.title='Опубликованное меню ланчей — '+r.name;preview.append(frame);}else{const image=element('img');image.src=data.asset;image.alt='Опубликованное меню ланчей — '+r.name;image.addEventListener('error',()=>{preview.textContent='Изображение не загрузилось. Открой официальный источник.';});preview.append(image);}root.append(preview);
 }
}
function showMenu(r) {
 active=r.id;renderList();
 const stored=snapshot?.menus[r.id]||{status:'unknown',message:'Проверенного источника ланчей нет. Смотрите страницу заведения.',source:r.source,offers:[]};
 renderMenu(r,menuForDate(stored));
}
function spin() {
 if(spinning||busy)return;const items=participants();if(!items.length)return;spinning=true;lockControls();active=null;renderList();$('result').textContent='Колесо крутится…';
 const random=new Uint32Array(1);const limit=Math.floor(4294967296/items.length)*items.length;do{crypto.getRandomValues(random);}while(random[0]>=limit);const index=random[0]%items.length;
 const angle=360/items.length,target=(360-(index+.5)*angle)%360, normalized=((rotation%360)+360)%360;rotation+=5*360+(target-normalized+360)%360;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;$('wheel').style.transform='rotate('+rotation+'deg)';let done=false;
 const finish=()=>{if(done)return;done=true;clearTimeout(timer);$('wheel').removeEventListener('transitionend',onEnd);spinning=false;$('result').textContent='Сегодня идём: '+items[index].name;lockControls();showMenu(items[index]);};
 const onEnd=e=>{if(e.propertyName==='transform')finish();};$('wheel').addEventListener('transitionend',onEnd);const timer=setTimeout(finish,reduced?0:4300);
}
$('spin').addEventListener('click',spin);$('search').addEventListener('input',renderList);
$('originals').addEventListener('click',()=>{if(spinning||busy)return;selected=new Set(['pahvala','gorod','steak','evrasia']);persist();resetRotation();renderList();draw();});
$('all').addEventListener('click',()=>{if(spinning||busy)return;selected=new Set(restaurants.map(r=>r.id));persist();resetRotation();renderList();draw();});
$('refresh').addEventListener('click',async()=>{if(spinning||busy)return;await loadCatalog();if(active){const restaurant=restaurants.find(r=>r.id===active);if(restaurant)showMenu(restaurant);}});
setInterval(()=>{if(active&&!spinning){const r=restaurants.find(r=>r.id===active);if(r)showMenu(r);}},60000);
draw();loadCatalog();
