(() => {
'use strict';
let DATA=JSON.parse(document.getElementById('trip-data').textContent);const KEY='pskov-winter-public-v1';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toMin=t=>{const [h,m]=t.split(':').map(Number);return h*60+m;};
const clock=n=>`${String(Math.floor(n/60)%24).padStart(2,'0')}:${String(n%60).padStart(2,'0')}${n>=1440?' +1 день':''}`;
const durationText=n=>n<60?`${n} мин`:`${Math.floor(n/60)} ч${n%60?' '+n%60+' мин':''}`;
const source=id=>DATA.sources.find(s=>s.id===id);
const isRoad=id=>['drivein','driveizb','home','homeearly'].includes(id);
const PUBLIC_DATA=structuredClone(DATA),PERSONAL_KEY=KEY+':personal';
let personalPayload=null;
function validatePersonal(raw){
 if(!raw||raw.format!=='pskov-personal-plan'||raw.version!==1)throw Error('Нужен файл личного плана этого путеводителя.');
 const text=(v,max=1800)=>{if(typeof v!=='string'||v.length>max)throw Error('В файле слишком длинное или неверное поле.');return v;};
 const dep=raw.departure;if(!dep||!Array.isArray(dep.morning)||dep.morning.length>12)throw Error('Не найден утренний план.');
 const departure={revision:'personal-1',eve:text(dep.eve),morning:dep.morning.map(row=>{if(!Array.isArray(row)||!/^\d{2}:\d{2}$/.test(row[0]))throw Error('Неверное время в личном плане.');return [text(row[0],5),text(row[1],300)];}),note:text(dep.note),arrival:text(dep.arrival),delay:text(dep.delay)};
 const e=raw.drivein;if(!e)throw Error('Не найден переезд.');const drivein={};
 ['title','desc','where','inside','practical','fallback','query','romance'].forEach(k=>drivein[k]=text(e[k]||''));drivein.kind='plan';drivein.sources=['road'];
 if(!Array.isArray(e.details)||e.details.length>12)throw Error('Неверное описание переезда.');drivein.details=e.details.map(v=>text(v));
 const steps={};PUBLIC_DATA.days[0].variants.forEach(v=>{const rows=raw.steps?.[v.id],valid=new Set(['drivein',...v.steps.map(s=>s[0])]);if(!Array.isArray(rows)||rows.length!==valid.size)throw Error('Неверный состав первого дня.');const used=new Set();steps[v.id]=rows.map(row=>{if(!Array.isArray(row)||!valid.has(row[0])||used.has(row[0])||!/^([01]\d|2[0-3]):[0-5]\d–([01]\d|2[0-3]):[0-5]\d$/.test(row[1]))throw Error('Неверная остановка или время.');const [a,b]=row[1].split('–').map(toMin);if(b<=a)throw Error('Окончание должно быть позже начала.');used.add(row[0]);return [row[0],row[1]];});if(steps[v.id][0][0]!=='drivein')throw Error('Первый пункт — дорога.');});
 const checks=(raw.checks||[]).map((c,i)=>{if(i>5||!Array.isArray(c))throw Error('Неверная подготовка.');return ['personal-'+i,text(c[1],180),text(c[2],600),''];});
 return {format:raw.format,version:1,departure,drivein,steps,checks};
}
function usePersonal(payload){DATA=structuredClone(PUBLIC_DATA);personalPayload=payload;if(!payload)return;DATA.departure=payload.departure;DATA.events.drivein=payload.drivein;DATA.days[0].variants.forEach(v=>v.steps=payload.steps[v.id]);DATA.checks=[...payload.checks,...DATA.checks];}
try{const raw=localStorage.getItem(PERSONAL_KEY);if(raw)usePersonal(validatePersonal(JSON.parse(raw)));}catch(_){}

let state={day:0,moods:DATA.days.map(d=>d.default),puppet:true,dinners:['later','later'],checks:[],notes:'',edits:{},edit:false,snow:true,morningRevision:DATA.departure?.revision||'public'},canStore=true,toastTimer,dragKey=null;
try{
 const r=JSON.parse(localStorage.getItem(KEY)||'null');
 if(r&&typeof r==='object'){
  if(Number.isInteger(r.day)&&r.day>=0&&r.day<3)state.day=r.day;
  state.moods=DATA.days.map((d,i)=>d.variants.some(v=>v.id===r.moods?.[i])?r.moods[i]:d.default);
  state.puppet=r.puppet!==false;
  state.dinners=[0,1].map(i=>['later','rublev','helga'].includes(r.dinners?.[i])?r.dinners[i]:'later');
  state.checks=Array.isArray(r.checks)?r.checks.filter(k=>DATA.checks.some(c=>c[0]===k)):[];
  state.notes=typeof r.notes==='string'?r.notes.slice(0,6000):'';
  state.snow=r.snow!==false;
  state.edits=r.edits&&typeof r.edits==='object'?r.edits:{};

 }
}catch(e){canStore=false;}
const variant=i=>DATA.days[i].variants.find(v=>v.id===state.moods[i]);
const editKey=i=>`${i}-${state.moods[i]}`;
function base(i){
 let prev=null;
 return variant(i).steps.map(([key,t])=>{
  const [start,end]=t.split('–').map(toMin),s={key,baseStart:start,baseDuration:end-start,gap:prev===null?0:start-prev};
  prev=end;return s;
 });
}
function locked(key){return isRoad(key)||['postarrival','izbwalk','pack'].includes(key)||(key==='show'&&state.puppet);}
function config(i){
 const b=base(i),ids=b.map(s=>s.key),k=editKey(i),r=state.edits[k]||{};
 let order=Array.isArray(r.order)&&r.order.length===ids.length&&new Set(r.order).size===ids.length&&r.order.every(x=>ids.includes(x))?r.order:[...ids];
 if(order.some((key,n)=>locked(key)&&ids[n]!==key))order=[...ids];
 const excluded=Array.isArray(r.excluded)?r.excluded.filter(x=>ids.includes(x)&&!locked(x)):[];
 const durations={};
 b.forEach(s=>{const n=Number(r.durations?.[s.key]);if(Number.isFinite(n)&&n>=minimum(s)&&n<=maximum(s))durations[s.key]=Math.round(n/5)*5;});
 const start=Number.isInteger(r.start)&&r.start>=300&&r.start<=840?r.start:b[0].baseStart;
 return state.edits[k]={order,excluded,durations,start};
}
function minimum(s){return s.key==='drivein'?270:isRoad(s.key)?s.baseDuration:s.key==='show'?30:5;}
function maximum(s){return isRoad(s.key)?s.baseDuration+180:360;}
function meal(i){const m=state.dinners[i];return m==='rublev'?{title:'Ужин в «Рублёве»',where:'Псков, Верхне-Береговая, 4'}:m==='helga'?{title:'Ужин в Helga',where:'Псков, Максима Горького, 6а'}:null;}
function item(i,step){const e={...DATA.events[step.id]};if(step.id==='dinner'&&meal(i)){Object.assign(e,meal(i));e.query=e.where;}if(i===0&&!state.puppet){if(step.id==='drivein')e.practical='Если приезжаем позже 13:00, сокращаем прогулку и отдых. Набережную можно перенести на 7 января. Время музейного осмотра выбираем по фактическому приезду и часам работы.';if(step.id==='luncharrival'){e.details=[...e.details.slice(0,2),'Проверьте маршрут до Двора Постникова и доступность выставки изразцов.'];}if(step.id==='golden')e.details=[...e.details.slice(0,2),'Оставьте запас на переход ко Двору Постникова и спокойный музейный осмотр.'];if(step.id==='teapause'){e.details=[e.details[0],'Не спешите за чаем, но оставьте время на осмотр выставки до закрытия музея.'];}if(step.id==='slowarrival'){e.details=[e.details[0],'При задержке сокращаем отдых и прогулку. Для изразцов выбираем время с учётом фактического приезда и закрытия музея.'];e.practical='Сократите или уберите прогулку, чтобы спокойно успеть в музей. Жёсткого старта спектакля в этом варианте нет.';e.fallback='Если музей уже закрыт, оставьте на вечер ужин и отдых; старый город и экспозиции перенесите на 7 января.';}}if(i===0&&!state.puppet&&step.id==='postarrival'){e.title='Перейти ко Двору Постникова';e.desc='Спокойный переход к музейному комплексу и запас на вход.';e.details=['На переход по центру оставлено время с запасом: ориентируйтесь на адрес Олега Кошевого, 2.','После прогулки удобно снять верхнюю одежду и начать осмотр в своём темпе.'];e.practical='По праздничному графику комплекс работает до 18:00. Доступность выставки изразцов и входной билет следует перепроверить.';e.sources=['tiles','pskovhours'];}if(step.id==='golden'&&i===1){e.details=[...e.details.slice(0,2),'Оставьте запас на возвращение или чай. В этом сценарии нет события с фиксированным стартом после прогулки.'];e.practical='Если покрытие скользкое, используйте верхние улицы. Достаточно короткого участка набережной.';}return e;}

function schedule(i){
 const b=base(i),c=config(i),rows=[],warnings=[];let cursor=c.start;
 c.order.filter(key=>!c.excluded.includes(key)).forEach((key,n)=>{
  const bs=b.find(s=>s.key===key),dur=c.durations[key]??bs.baseDuration;
  let start=cursor+(n?bs.gap:0),overlap=false,wait=0;
  const id=key==='show'&&!state.puppet?'tiles':key;
  if(id==='show'){
   const arrival=cursor;
   if(arrival>960){warnings.push(`До вертепа не успеваем: предыдущий пункт заканчивается в ${clock(arrival)}. Сеанс остаётся в 16:00 — сократите или уберите часть программы до него.`);overlap=true;}
   else if(arrival>940)warnings.push(`До вертепа остаётся ${960-arrival} мин. Цель — прийти к 15:40; сократите прогулку или отдых, сохранив время на переход.`);
   wait=Math.max(0,960-arrival);start=960;
  }
  const end=start+dur;rows.push({key,id,start,end,duration:dur,time:`${clock(start)}–${clock(end)}`,overlap,wait});cursor=Math.max(cursor,end);
 });
 const outdoor=rows.filter(s=>DATA.events[s.id].inside.startsWith('На улице'));
 if(outdoor.some(s=>s.end>960))warnings.push(`Прогулка заканчивается после 16:00 (${clock(Math.max(...outdoor.map(s=>s.end)))}). Сократите уличную часть, чтобы основное посмотреть засветло.`);
 const hours={prikaz:[600,1080],tiles:[660,1080],exhibit:[600,1020],fortress:[600,1020],shortfort:[600,1020]};
 rows.forEach(s=>{const h=hours[s.id];if(h&&(s.start<h[0]||s.end>h[1]))warnings.push(`«${DATA.events[s.id].title}»: план выходит за опубликованные часы ${clock(h[0])}–${clock(h[1])}. Праздничный режим нужно сверить.`);});
 if(i===0){
  const road=rows.find(s=>s.key==='drivein');
  if(road?.end>780)warnings.push(`Приезд в ${clock(road.end)} позже ориентира. Уберите набережную и сократите прогулку, музей или отдых до 15:00–15:05. Сохраните переход и прибытие ко Двору Постникова к 15:40${state.puppet?' перед вертепом в 16:00':''}. Если спокойного запаса уже нет, выберите вариант без вертепа.`);
 }
 if(c.order.join()!==b.map(s=>s.key).join())warnings.push('Порядок изменён. Время пересчитывается по длительности остановок и исходным паузам; фактические переходы проверьте на карте.');
 if(rows.some(s=>s.end>=1440))warnings.push('Окончание маршрута переходит на следующие сутки. План лучше сократить.');
 return {rows,warnings:[...new Set(warnings)],start:rows[0]?.start??c.start,end:Math.max(c.start,...rows.map(s=>s.end)),outdoor:outdoor.reduce((n,s)=>n+s.duration,0)};
}
function badge(id,e){if(id==='show')return 'Сеанс объявлен · места уточнить';if(id==='exhibit')return 'Выставка до 14 февраля';return {plan:'Плановое время',confirmed:'Есть анонс',check:'Нужно уточнить',open:'Есть информация'}[e.kind];}
function scenarioDescription(i){
 if(i===0&&!state.puppet)return {walk:'Старый город при дневном свете и выставка изразцов вместо вертепа.',warm:'Короткая прогулка, Приказная палата и изразцы: большая часть дня в тепле.',slow:'Спокойный старт после дороги, короткий взгляд на Кремль и музей вместо спектакля.'}[state.moods[0]];
 return variant(i).description.replace('Выезд домой около 14:00.','В исходном плане — выезд домой около 14:00.');
}
function save(){
 syncTools();
 try{localStorage.setItem(KEY,JSON.stringify(state));canStore=true;}catch(e){canStore=false;}
 document.getElementById('save-status').textContent=canStore?'Ваши сценарии, правки и заметки сохранены в этом браузере.':'Выбор действует, пока открыт файл. Сохраните маршрут печатью или скачайте его текстом.';
}
function notify(message){const el=document.getElementById('toast');clearTimeout(toastTimer);el.textContent=message;el.hidden=false;toastTimer=setTimeout(()=>el.hidden=true,4200);}
function activeKeys(i){const c=config(i);return c.order.filter(k=>!c.excluded.includes(k));}
function moveTarget(i,key,dir){const a=activeKeys(i),at=a.indexOf(key),target=a[at+dir];return target&&!locked(key)&&!locked(target)?target:null;}
function group(i,key){const c=config(i);let n=0;for(const id of c.order){if(id===key)return n;if(locked(id))n++;}return -1;}
function eventHTML(i,s){
 const e=item(i,s),bs=base(i).find(x=>x.key===s.key),fixed=locked(s.key),tag=badge(s.id,e);
 return `<article class="stop${s.id==='show'?' anchor':''}" id="stop-${i}-${esc(s.key)}" data-day="${i}" data-key="${esc(s.key)}" draggable="${state.edit&&!fixed}"><details><summary><span class="time">${esc(s.time)}<small>${esc(e.inside)}</small></span><div class="summary-main"><h4>${esc(e.title)}</h4><p class="intro">${esc(e.desc)}</p><div class="badges"><span class="badge ${esc(e.kind)}">${esc(tag)}</span>${s.id==='show'?'<span class="badge">16:00 · фиксированный старт</span>':''}</div></div><span class="chevron" aria-hidden="true">+</span></summary><div class="stop-body"><p class="place">${esc(e.where)}</p><ul>${e.details.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>${e.practical?`<p class="practical"><strong>Учесть:</strong> ${esc(e.practical)}</p>`:''}${e.fallback?`<div class="fallback"><strong>Если захочется иначе</strong>${esc(e.fallback)}</div>`:''}${e.romance?`<p class="romance">${esc(e.romance)}</p>`:''}<div class="event-links">${!['rest','pack','breakfast','lunchcity','luncharrival','slowarrival','teapause','choosecraft','walkfinish'].includes(s.id)?`<a class="maplink" href="https://yandex.ru/maps/?text=${encodeURIComponent(e.query||e.where)}" target="_blank" rel="noopener">На карте ↗</a>`:''}${e.sources.map(id=>{const x=source(id);return x?`<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)} ↗</a>`:'';}).join('')}</div></div></details><div class="stop-edit" ${state.edit?'':'hidden'}><div class="move-buttons">${!fixed?'<span class="drag-grip" aria-hidden="true" title="Перетащить остановку">⠿</span>':''}<button data-move="-1" data-key="${esc(s.key)}" data-day="${i}" aria-label="Поднять: ${esc(e.title)}" ${moveTarget(i,s.key,-1)?'':'disabled'}>↑</button><button data-move="1" data-key="${esc(s.key)}" data-day="${i}" aria-label="Опустить: ${esc(e.title)}" ${moveTarget(i,s.key,1)?'':'disabled'}>↓</button>${fixed?'<span class="fixed-note">Опорный пункт</span>':''}</div><label class="duration">Длительность <input type="number" min="${minimum(bs)}" max="${maximum(bs)}" step="5" value="${s.duration}" data-duration="${esc(s.key)}" data-day="${i}" aria-label="Длительность: ${esc(e.title)}"> мин</label><button class="remove" data-remove="${esc(s.key)}" data-day="${i}" ${fixed?'disabled':''} aria-label="Убрать: ${esc(e.title)}">Убрать</button></div></article>`;
}
function specialHTML(i){
 if(i===0)return `<div class="special"><span class="special-icon" aria-hidden="true">✧</span><p><strong>${state.puppet?'6 января, 16:00 · кукольный вертеп':'Вместо вертепа · выставка изразцов'}</strong>${state.puppet?'Есть афиша, но два места ещё не подтверждены. Час в плане — резерв; длительность спектакля нужно уточнить.':'Та же площадка, Двор Постникова. Доступность выставки и входной билет нужно проверить.'}</p><button data-puppet>${state.puppet?'Без вертепа →':'Вернуть вертеп →'}</button></div>`;
 if(i===1)return `<div class="special"><span class="special-icon" aria-hidden="true">✧</span><p><strong>Народная программа ещё уточняется</strong>Время ярмарки в плане — ваше свободное окно. Дата и старт шествия, колядки и мастер-классы на 7 января пока не подтверждены.</p><a class="textbutton" href="https://informpskov.ru/news/523785.html" target="_blank" rel="noopener" style="font-size:10px;white-space:nowrap;color:var(--gold)">Анонс ↗</a></div>`;
 return `<div class="special"><span class="special-icon" aria-hidden="true">✧</span><p><strong>${state.moods[2]==='home'?'Утро в Пскове · больше времени на дорогу':'Изборск · крепость и народное искусство'}</strong>${state.moods[2]==='home'?'Без переезда в Изборск. Если Приказная палата уже была, уберите её из плана и отправляйтесь раньше.':'Выставка на Печорской, 37 заявлена до 14 февраля. Обычные часы крепости и зала — 10:00–17:00; изменения на праздники уточнить.'}</p></div>`;
}
function departureHTML(i){
 if(i!==0||!DATA.departure)return '';
 const d=DATA.departure;
 return `<div class="special departure-brief"><div><p><strong>Накануне · 5 января</strong>${esc(d.eve.replace('5 января: ',''))}</p><p><strong>Утро 6 января · общий выезд в ${esc(d.morning.at(-1)?.[0]||"")}</strong></p><ol class="morning-times">${d.morning.map(([time,text])=>`<li><b>${esc(time)}</b><span>${esc(text)}</span></li>`).join('')}</ol><p>${esc(d.note)}</p><p>${esc(d.arrival)} ${esc(d.delay)}</p></div></div>`;
}
function departureText(){if(!DATA.departure)return '';const d=DATA.departure;return '\nНАКАНУНЕ И УТРО ВЫЕЗДА\n'+d.eve+'\n'+d.morning.map(([time,text])=>time+' — '+text).join('\n')+'\n'+d.note+'\n'+d.arrival+'\n'+d.delay+'\n';}

const dayMotionPreference=matchMedia('(prefers-reduced-motion: reduce)'),dayAnimations=new Map();
function cancelDayAnimation(panel){const animation=dayAnimations.get(panel);if(animation){animation.cancel();dayAnimations.delete(panel);}}
function animateDay(panel){
 cancelDayAnimation(panel);
 if(panel.hidden||dayMotionPreference.matches||typeof panel.animate!=='function')return;
 const animation=panel.animate([{opacity:.35,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],{duration:280,easing:'cubic-bezier(.22,1,.36,1)'});
 dayAnimations.set(panel,animation);
 animation.finished.then(()=>{if(dayAnimations.get(panel)===animation)dayAnimations.delete(panel);},()=>{});
}
dayMotionPreference.addEventListener('change',e=>{if(e.matches)for(const panel of [...dayAnimations.keys()])cancelDayAnimation(panel);});
window.addEventListener('beforeprint',()=>{for(const panel of [...dayAnimations.keys()])cancelDayAnimation(panel);},{capture:true});
function renderDay(i,{animate=false}={}){
 const panel=document.getElementById(`panel-${i}`),d=DATA.days[i],v=variant(i),sc=schedule(i),c=config(i),opened=new Set([...panel.querySelectorAll('.stop details[open]')].map(e=>e.closest('.stop').dataset.key));
 cancelDayAnimation(panel);
 const symbols=[["<svg viewBox=\"0 0 24 24\"><path d=\"M4 20V8h4v3h3V5h3v6h3V8h3v12H4Z\"/><path d=\"M10 20v-5h4v5M12.5 5V2\"/></svg>", "<svg viewBox=\"0 0 24 24\"><path d=\"M4 9h13v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V9Z\"/><path d=\"M17 10h2a3 3 0 1 1 0 6h-2M7 3v3M12 2v4\"/></svg>", "<svg viewBox=\"0 0 24 24\"><path d=\"M20 15a9 9 0 0 1-11-11A9 9 0 1 0 20 15Z\"/><path d=\"m17 3 .5 1.5L19 5l-1.5.5L17 7l-.5-1.5L15 5l1.5-.5L17 3Z\"/></svg>"], ["<svg viewBox=\"0 0 24 24\"><path d=\"m12 2 2.5 6 6.5-1-4 5 4 5-6.5-1-2.5 6-2.5-6-6.5 1 4-5-4-5 6.5 1L12 2Z\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/></svg>", "<svg viewBox=\"0 0 24 24\"><path d=\"m12 3 9 9-9 9-9-9 9-9Z\"/><path d=\"m12 8 4 4-4 4-4-4 4-4ZM4 4l2 2m12 12 2 2M20 4l-2 2M6 18l-2 2\"/></svg>", "<svg viewBox=\"0 0 24 24\"><path d=\"M20 5a5 5 0 0 0-8 2 5 5 0 0 0-8-2C-.5 10 6 16 12 21c6-5 12.5-11 8-16Z\"/></svg>"], ["<svg viewBox=\"0 0 24 24\"><path d=\"M3 20V6h3v3h3V6h3v14M12 11h4V6h5v14H3M6 20v-5h3v5M16 20v-5h3v5\"/></svg>", "<svg viewBox=\"0 0 24 24\"><path d=\"M3 17h18M5 21h14M7 17a5 5 0 0 1 10 0M12 3v4M3 9l3 2M21 9l-3 2\"/></svg>", "<svg viewBox=\"0 0 24 24\"><path d=\"m3 11 9-8 9 8M5 9v12h14V9M10 21v-7h4v7\"/></svg>"]][i];
 panel.innerHTML=`<div class="day-heading"><div><h3>${esc(d.title)}</h3><p>${esc(d.subtitle)}</p><p class="print-only">${esc(d.date)} · ${esc(d.weekday)} · ${esc(v.name)}</p></div><span class="pill">${esc(d.date)} · ${esc(d.weekday)}</span></div><div class="moods" aria-label="Настроение на ${esc(d.date)}">${d.variants.map((m,n)=>`<button class="mood" data-mood="${m.id}" data-day="${i}" aria-pressed="${m.id===v.id}"><span class="mood-icon" aria-hidden="true">${symbols[n]}</span><span class="selected" aria-hidden="true"></span><strong>${esc(m.name)}</strong><small>${esc(m.tagline)}</small></button>`).join('')}</div><div class="scenario"><p>${esc(scenarioDescription(i))}</p></div>${departureHTML(i)}<div class="planning-grid"><div class="day-main"><div class="toolbar interactive"><div class="toolbar-actions"><button class="edit-toggle" data-edit aria-pressed="${state.edit}">${state.edit?'Готово ✓':'Настроить день'}</button><button data-expand="${i}">Все подробности</button>${state.edit?`<button data-reset="${i}">Сбросить правки</button>`:''}</div>${state.edit?`<label class="timefield">Начало дня <input type="time" min="05:00" max="14:00" step="300" value="${clock(c.start)}" data-start="${i}"></label>`:''}</div>${state.edit?'<p class="edit-help">Перетаскивайте остановки или двигайте стрелками. Дорога, переходы и фиксированный сеанс остаются опорными точками. Меняйте минуты — следующие часы пересчитаются.</p>':''}${specialHTML(i)}<div class="warnings" aria-live="polite">${sc.warnings.map(x=>`<div class="warning">${esc(x)}</div>`).join('')}</div><div class="timeline" id="events-${i}">${sc.rows.map(s=>eventHTML(i,s)).join('')}</div>${c.excluded.length?`<div class="removed"><p>Убрано из этого сценария. Можно вернуть:</p>${c.excluded.map(key=>`<button data-restore="${esc(key)}" data-day="${i}">+ ${esc(DATA.events[key==='show'&&!state.puppet?'tiles':key].title)}</button>`).join('')}</div>`:''}<p class="legend">Время — ориентир для вашего маршрута, кроме объявленного начала вертепа. Дороги рассчитаны с запасом, без данных о пробках. На прогулки влияет погода.</p>${i===1&&!state.puppet&&v.id==='craft'?'<p class="repeat-note">Изразцы уже выбраны на 6 января. Чтобы не повторяться, можно <button data-quiet>переключиться на тихий день</button> или убрать повторную остановку.</p>':''}</div><aside class="day-aside" aria-label="Итог дня"><div><p class="eyebrow">ВАШ ДЕНЬ</p><h3>${esc(v.name)}</h3><div class="stats"><div class="stat"><b>${clock(sc.end)}</b><small>${i===2?'ожидаемое прибытие':'окончание плана'}</small></div><div class="stat"><b>${sc.rows.length}</b><small>остановок и переездов</small></div></div><p class="side-notice">На улице ≈ ${durationText(sc.outdoor)}.<br>${i===0?(state.puppet?'Вертеп остаётся в 16:00.':'Изразцы вместо спектакля.'):i===1?'Окно праздника можно сдвинуть.':'Дорога домой — с остановками.'}</p></div><div class="sunset">Основные прогулки — до 16:00<div class="daylight" aria-hidden="true"></div><div class="sun-label"><span>дневной свет</span><span>закат ≈ 16:40</span></div><p class="aside-foot">${i===0?'Меньше сил после дороги? Выберите мягкий сценарий.':i===1?'Точную программу народного праздника проверьте перед поездкой.':'Время прибытия зависит от дороги; это ориентир, а не обещание.'}</p></div><ol class="mini-route">${sc.rows.map(s=>`<li><span>${clock(s.start)}</span><a href="#stop-${i}-${esc(s.key)}" data-jump="${esc(s.key)}" data-day="${i}">${esc(item(i,s).title)}</a></li>`).join('')}</ol><button class="next-day" data-next="${i===2?'prep':i+1}">${i===2?'К подготовке и заметкам':'Следующий день'} <span aria-hidden="true">↗</span></button></aside></div>`;
 panel.querySelectorAll('.stop').forEach(el=>{if(opened.has(el.dataset.key))el.querySelector('details').open=true;});
 decorateDay(i);
 if(animate)animateDay(panel);
}
function renderAll(){DATA.days.forEach((_,i)=>renderDay(i));syncMeals();}
function showDay(i,{focus=false,scroll=false,animate=true}={}){
 const changed=i!==state.day,oldPanel=document.getElementById(`panel-${state.day}`),tabs=document.querySelector('.daytabs'),tabHeight=tabs.getBoundingClientRect().height;
 const returnToHeading=changed&&oldPanel.getBoundingClientRect().top<tabHeight+24;
 cancelDayAnimation(oldPanel);
 state.day=i;renderDay(i);
 document.querySelectorAll('[role=tab]').forEach((el,n)=>{el.setAttribute('aria-selected',String(n===i));el.tabIndex=n===i?0:-1;});
 document.querySelectorAll('.day-panel').forEach((el,n)=>el.hidden=n!==i);
 const panel=document.getElementById(`panel-${i}`),behavior=dayMotionPreference.matches?'auto':'smooth';
 if(focus)document.getElementById(`tab-${i}`).focus({preventScroll:true});
 if(scroll)document.getElementById('planner').scrollIntoView({behavior});
 else if(returnToHeading)window.scrollTo({top:Math.max(0,window.scrollY+panel.getBoundingClientRect().top-tabHeight-24),behavior});
 if(animate&&changed)animateDay(panel);
 document.dispatchEvent(new CustomEvent('pskov-day',{detail:i}));
 save();
}
function setMood(i,id){state.moods[i]=id;renderDay(i,{animate:true});document.dispatchEvent(new CustomEvent('pskov-mood',{detail:i}));save();document.querySelector(`#panel-${i} [data-mood="${id}"]`)?.focus({preventScroll:true});notify(`${DATA.days[i].date}: ${variant(i).name}`);}
function mutateDay(i,selector){renderDay(i,{animate:true});save();if(selector)document.querySelector(selector)?.focus({preventScroll:true});}
function syncMeals(){document.querySelectorAll('[data-restaurant]').forEach(b=>b.setAttribute('aria-pressed',String(state.dinners[+b.dataset.dinnerDay]===b.dataset.restaurant)));}
function checkProgress(){
 const n=state.checks.length;document.getElementById('check-count').textContent=`Проверено ${n} из ${DATA.checks.length}`;document.getElementById('progress-fill').style.width=`${n/DATA.checks.length*100}%`;
 document.querySelectorAll('[data-check]').forEach(c=>{c.checked=state.checks.includes(c.dataset.check);c.closest('.checkitem').classList.toggle('checked',c.checked);});
}
function planText(){
 let t='РОЖДЕСТВО В ПСКОВЕ\n6–8 января 2027 · Зимний маршрут по Псковской земле\n\nВсе часы — московские. Время дороги и посещений ориентировочное. Места и столики не забронированы. Афиши сверены 21 декабря 2026.\n';
 DATA.days.forEach((d,i)=>{
  const sc=schedule(i);t+=`\n${d.date.toUpperCase()} · ${d.weekday}\nСценарий: ${variant(i).name}\n${scenarioDescription(i)}\n`;
  if(i===0)t+=departureText();
  if(i===1)t+='Дата и время народного шествия и дневной программы пока не подтверждены. Время ярмарки — ваше свободное окно.\n';
  if(sc.warnings.length)t+='\nУЧЕСТЬ ПРАВКИ:\n'+sc.warnings.map(x=>'• '+x).join('\n')+'\n';
  sc.rows.forEach(s=>{const e=item(i,s);t+=`\n${s.time} — ${e.title}\n${e.where}\n${e.desc}\nСтатус: ${badge(s.id,e)}\n${e.details.map(x=>'• '+x).join('\n')}\nУчесть: ${e.practical}\n`;if(e.fallback)t+=`Замена: ${e.fallback}\n`;if(e.romance)t+=e.romance+'\n';if(e.sources.length)t+='Источники: '+e.sources.map(id=>source(id)?.url).filter(Boolean).join(' · ')+'\n';});
 });
 t+='\nПЕРЕД ВЫЕЗДОМ\n'+DATA.checks.map(c=>`${state.checks.includes(c[0])?'[✓]':'[ ]'} ${c[1]} — ${c[2]}`).join('\n');
 if(state.notes.trim())t+='\n\nНАШИ ЗАМЕТКИ\n'+state.notes;
 return t;
}
const ART={
 river:{file:'view-river.jpg',"title": "Кром над Псковой", "caption": "Собор и стены Крома на заснеженном берегу Псковы", "year": "2017", "width": 1280, "height": 853, "author": "Andreykokin", "license": "CC BY-SA 4.0", "licenseURL": "https://creativecommons.org/licenses/by-sa/4.0", "source": "https://commons.wikimedia.org/wiki/File:Кремль_вид_с_реки.jpg"},
 evening:{file:'view-evening.jpg',"title": "Закат в Пскове", "caption": "Стены Псковского Крома и купола в лучах заходящего солнца", "year": "2017", "width": 1280, "height": 853, "author": "Andreykokin", "license": "CC BY-SA 4.0", "licenseURL": "https://creativecommons.org/licenses/by-sa/4.0", "source": "https://commons.wikimedia.org/wiki/File:Псковский_кремль_вид_снаружи_на_собор.jpg"},
 izborsk:{file:'view-izborsk.jpg',"title": "Изборская крепость", "caption": "Талавская башня со стороны двора Изборской крепости", "year": "2017", "width": 1280, "height": 853, "author": "Andreykokin", "license": "CC BY-SA 4.0", "licenseURL": "https://creativecommons.org/licenses/by-sa/4.0", "source": "https://commons.wikimedia.org/wiki/File:Талавская_башня_вид_со_двора.jpg"},
 dovmont:{file:'view-dovmont.jpg',"title": "Довмонтов город", "caption": "Довмонтов город в январских сумерках", "year": "2017", "width": 1280, "height": 853, "author": "Andreykokin", "license": "CC BY-SA 4.0", "licenseURL": "https://creativecommons.org/licenses/by-sa/4.0", "source": "https://commons.wikimedia.org/wiki/File:Довмонтов_город_вечер.jpg"},
 bridge:{file:'view-bridge.jpg',"title": "Золотая набережная", "caption": "Вид с моста на Пскову, Кром и дома на набережной", "year": "2022", "width": 1280, "height": 922, "author": "BKDRF", "license": "CC BY 4.0", "licenseURL": "https://creativecommons.org/licenses/by/4.0", "source": "https://commons.wikimedia.org/wiki/File:Kremlin_of_Pskov_from_a_bridge_04.jpg"},
 krom:{file:'view-krom.jpg',"title": "Псковский Кром", "caption": "Довмонтова башня и купола Троицкого собора, Псков", "year": "2023", "width": 1280, "height": 719, "author": "Tatyana Synchikova", "license": "CC BY-SA 4.0", "licenseURL": "https://creativecommons.org/licenses/by-sa/4.0", "source": "https://commons.wikimedia.org/wiki/File:Псков._Башня_Довмонтова._Январь_2023_года.jpg"},
 night:{file:'view-night.jpg',"title": "Псков после заката", "caption": "Вечерняя подсветка Троицкого собора и колокольни в Пскове", "year": "2011", "width": 1280, "height": 717, "author": "Wikingenge", "license": "CC BY-SA 3.0", "licenseURL": "https://creativecommons.org/licenses/by-sa/3.0", "source": "https://commons.wikimedia.org/wiki/File:KRom_06.jpg"},
 walls:{file:'view-walls.jpg',"title": "Стены Изборска", "caption": "Заснеженные стены Изборской крепости", "year": "2011", "width": 1280, "height": 960, "author": "Wikingenge", "license": "CC BY-SA 3.0", "licenseURL": "https://creativecommons.org/licenses/by-sa/3.0", "source": "https://commons.wikimedia.org/wiki/File:Izborsk_07.jpg"},
 cityArt:{file:'pskov.webp',title:'Псков у воды',caption:'Зимний вид на кремлёвские стены. Иллюстрация к прогулке.'},
 fairArt:{file:'christmas.webp',title:'Рождественская ярмарка',caption:'Иллюстрация с вертепом и колядной звездой. Программа и время ярмарки ещё уточняются.'},
 craftArt:{file:'crafts.webp',title:'Традиционное ремесло',caption:'Изразцы, вышивка и украшения. Иллюстрация к музейному маршруту.'},
 izbArt:{file:'izborsk.webp',title:'Зимний Изборск',caption:'Иллюстрация к поездке в Изборскую крепость.'}
};
const PLACE_ART={dovmont:'dovmont',prikaz:'dovmont',krom:'krom',golden:'bridge',show:'fairArt',christmaswalk:'cityArt',fairlong:'fairArt',fairshort:'fairArt',tiles:'craftArt',exhibit:'craftArt',fortress:'walls',shortfort:'walls',driveizb:'izbArt',rest:'night'};
const ALBUMS=[['river','dovmont','krom','bridge'],['evening','bridge','night'],['izborsk','walls']];
const photosFor=i=>i===2&&variant(i).id==='home'?['dovmont','river','krom']:ALBUMS[i];
const localImage=a=>'assets/'+a.file;
function photoMarkup(key,group,css=''){
 const a=ART[key],tag=a.source?'Фото':'Иллюстрация';
 const title=group?'Смотреть фотографии за '+DATA.days[group-1].date:'Увеличить изображение';
 return `<button type="button" class="${css}" data-art="${key}" ${group?'data-album="'+(group-1)+'"':''} aria-label="${esc(title+' · '+a.title)}" aria-haspopup="dialog"><img src="${localImage(a)}" width="${a.width||1536}" height="${a.height||1024}" loading="lazy" alt="${esc(a.caption)}"><span class="image-zoom">${group?'Все фото · '+photosFor(group-1).length:tag} <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6m0-6-7 7M4 14v6h6m-6 0 7-7"/></svg></span></button>`;
}
function decorateOverview(){
 document.querySelectorAll('.day-card[data-open-day]').forEach((card,i)=>{
  const frame=document.createElement('div');frame.className='day-window';
  frame.innerHTML=photoMarkup(ALBUMS[i][0],i+1,'window-picture');
  card.prepend(frame);
  const tab=document.getElementById('tab-'+i),toy=card.querySelector('.card-figure img').cloneNode(false);
  toy.className='tab-toy';toy.alt='';tab.prepend(toy);
 });
}
function syncOverview(i){
 const home=i===2&&variant(i).id==='home';
 const card=document.querySelector('.day-card[data-open-day="'+i+'"]');
 const key=photosFor(i)[0],frame=card.querySelector('.day-window');
 if(frame&&frame.firstElementChild?.dataset.art!==key)frame.innerHTML=photoMarkup(key,i+1,'window-picture');
 if(!card.dataset.originalTitle){
  card.dataset.originalTitle=card.querySelector('h3').textContent;
  card.dataset.originalEyebrow=card.querySelector('.eyebrow').textContent;
  card.dataset.originalNote=card.querySelector('p:last-of-type').innerHTML;
 }
 card.querySelector('h3').textContent=home?'Из Пскова домой':i===0&&!state.puppet?'Псков и изразцы':card.dataset.originalTitle;
 card.querySelector('.eyebrow').textContent=home?'ПЯТНИЦА · ПСКОВ':card.dataset.originalEyebrow;
 const sc=schedule(i);
 const b=base(i),c=config(i),untouched=c.start===b[0].baseStart&&!c.excluded.length&&!Object.keys(c.durations).length&&c.order.every((k,n)=>k===b[n].key);
 const initial=variant(i).id===DATA.days[i].variants[0].id&&untouched&&!personalPayload&&(i!==0||state.puppet);
 const summary=card.querySelector('p:last-of-type');
 if(initial)summary.innerHTML=card.dataset.originalNote;
 else summary.innerHTML=esc(variant(i).name)+'<br>'+esc(clock(sc.start)+' – '+clock(sc.end));
 if(i===2){
  document.querySelector('#top').toggleAttribute('data-early',home);
  document.querySelector('#tab-2 small').textContent=home?'ДОМОЙ':'ИЗБОРСК';
 }
}
let undoHistory=[],pendingChoice=null,pendingImport=null,calendarContext=null;
try{const h=JSON.parse(localStorage.getItem(KEY+':undo')||'[]');if(Array.isArray(h))undoHistory=h.slice(-5).filter(x=>x&&x.state&&Array.isArray(x.state.moods));}catch(_){}
const clone=v=>JSON.parse(JSON.stringify(v));
function checkpoint(){undoHistory.push({state:clone(state),personal:clone(personalPayload)});undoHistory=undoHistory.slice(-5);}
function syncTools(){
 document.getElementById('undo-change').disabled=!undoHistory.length;
 document.getElementById('device-mode').textContent=personalPayload?'Личный план · только в этом браузере':'Общий маршрут · ваши правки остаются здесь';
 document.getElementById('remove-personal').hidden=!personalPayload;
 try{localStorage.setItem(KEY+':undo',JSON.stringify(undoHistory));}catch(_){}
}
function paintChecklist(){document.getElementById('checklist').innerHTML=DATA.checks.map(([id,title,desc,src])=>`<div class="checkitem"><input type="checkbox" data-check="${esc(id)}" id="check-${esc(id)}"><div><label for="check-${esc(id)}"><strong>${esc(title)}</strong></label><p>${esc(desc)}</p>${src?`<a href="${esc(source(src).url)}" target="_blank" rel="noopener">Источник ↗</a>`:''}</div></div>`).join('');checkProgress();}
function syncPersonalStorage(){try{if(personalPayload)localStorage.setItem(PERSONAL_KEY,JSON.stringify(personalPayload));else localStorage.removeItem(PERSONAL_KEY);}catch(_){notify('Личный план открыт, но браузер не разрешил сохранить его.');}}
function restoreUndo(){const previous=undoHistory.pop();if(!previous)return;try{const p=previous.personal?validatePersonal(previous.personal):null;usePersonal(p);state=previous.state;state.edit=false;syncPersonalStorage();renderAll();showDay(state.day);paintChecklist();document.getElementById('notes').value=state.notes;save();notify('Последнее изменение отменено.');}catch(_){notify('Не удалось восстановить это изменение.');syncTools();}}
function decorateFrost(root=document){root.querySelectorAll('.mood,.day-card,.stop,.day-aside,.food-card,.notes-card,.postcard,.local-tools,.day-image').forEach(el=>{if(!el.querySelector(':scope > .frost-rim')){const rim=document.createElement('span');rim.className='frost-rim';rim.setAttribute('aria-hidden','true');el.append(rim);}});}
function decorateDay(i){
 const panel=document.getElementById('panel-'+i),home=i===2&&variant(i).id==='home';
 syncOverview(i);
 if(home){
  panel.querySelector('.day-heading h3').textContent='Утро в Пскове и дорога домой';
  panel.querySelector('.day-heading p').textContent='Поздний завтрак, Приказная палата и ранний выезд в Петербург';
 }
 const dayCards=[
  ['Кром над Псковой','Встаньте у изгиба реки и найдите ракурс, где купола видны из-за крепостной стены. Здесь можно сделать первый снимок вдвоём.'],
  ['Последний свет над Кромом','Перед сумерками загляните к стенам Крома. Если на ярмарке найдутся ёлочные игрушки, выберите друг другу по одной на память.'],
  home?['В Довмонтовом городе','Перед отъездом выберите в Пскове место, куда хочется вернуться весной, и отметьте его на карте.']:['Талавская башня','Посмотрите на башню со двора крепости. Попробуйте найти в каменной кладке границу между старой стеной и поздними пристройками.']
 ];
 const image=document.createElement('figure');image.className='day-image winter-postcard';
 image.innerHTML=photoMarkup(photosFor(i)[0],i+1,'day-photo');
 const caption=document.createElement('figcaption');
 caption.innerHTML=`<span class="art-tag">${esc(DATA.days[i].date)} · ${i===2&&!home?'Изборск':'Псков'}</span><h4>${dayCards[i][0]}</h4><p>${dayCards[i][1]}</p><button type="button" class="postcard-save" data-postcard="${i}" aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5h20v14H2zM2 6l10 8 10-8M2 19l7-7m6 0 7 7"/></svg>Открытка с путешественниками</button>`;
 image.append(caption);
 panel.querySelector('.moods').before(image);
 const quick=document.createElement('div');quick.className='quick-planner interactive';quick.innerHTML=`<div><strong>Какой день хочется сейчас?</strong><p>Условия выбираете вы. Это не прогноз погоды.</p></div><div class="quick-actions"><button data-quick="clear" data-day="${i}">Ясно · гулять</button><button data-quick="cold" data-day="${i}">Холодно · в тепло</button><button data-quick="tired" data-day="${i}">Меньше сил</button></div>`;panel.querySelector('.moods').before(quick);
 panel.querySelectorAll('.stop').forEach(el=>{const row=schedule(i).rows.find(s=>s.key===el.dataset.key),art=PLACE_ART[row?.id],body=el.querySelector('.stop-body');if(art){const v=ART[art],figure=document.createElement('figure');figure.className='place-preview';figure.innerHTML=photoMarkup(art,0)+'<figcaption>'+esc(v.caption)+'</figcaption>';body.querySelector('.place').after(figure);}const reminder=document.createElement('button');reminder.className='calendar-link';reminder.dataset.remind=row.key;reminder.dataset.day=i;reminder.textContent='Напомнить в календаре';body.append(reminder);});
 decorateFrost(panel);
}
function closeDialog(id){const dialog=document.getElementById(id);if(window.PskovMotion?.closeDialog)window.PskovMotion.closeDialog(dialog);else dialog.close();}
function openDialog(id){const dialog=document.getElementById(id);if(window.PskovMotion?.openDialog)window.PskovMotion.openDialog(dialog);else dialog.showModal();}
function setDetailsOpen(details,open){if(window.PskovMotion?.details)window.PskovMotion.details(details,open);else details.open=open;}
function previewChoice(i,condition){
 const moods=[{clear:'walk',cold:'warm',tired:'slow'},{clear:'folk',cold:'craft',tired:'quiet'},{clear:'full',cold:'soft',tired:'home'}],mood=moods[i][condition],current=state.moods[i],oldEdits=clone(state.edits);state.moods[i]=mood;const result=schedule(i),v=variant(i);state.moods[i]=current;state.edits=oldEdits;
 pendingChoice={i,mood};document.getElementById('choice-title').textContent=DATA.days[i].date+' · '+v.name;document.getElementById('choice-description').textContent=v.description;
 document.getElementById('choice-route').innerHTML=result.rows.map(s=>`<li><time>${esc(s.time)}</time><span>${esc(item(i,s).title)}</span></li>`).join('');
 document.getElementById('choice-note').textContent=(condition==='cold'?'Даже тёплый сценарий включает короткие выходы на улицу. ':'')+(result.warnings.length?result.warnings.join(' '):'Показан ваш вариант этого сценария, включая ранее сохранённые правки.');openDialog('choice-dialog');
}
let gallery=[],galleryIndex=0,photoRevision=0;
const artDialog=document.getElementById('art-dialog'),artImg=document.getElementById('art-image');
function renderPhoto(){
 const a=ART[gallery[galleryIndex]];if(!a)return;
 const rev=++photoRevision;
 artImg.alt=a.caption;artImg.src=localImage(a);
 artImg.decode?.().then(()=>{
  if(rev===photoRevision&&!dayMotionPreference.matches)artImg.animate?.([{opacity:.4},{opacity:1}],{duration:320,easing:'ease-out'});
 }).catch(()=>{});
 document.getElementById('art-title').textContent=a.title;
 document.getElementById('art-caption').textContent=a.caption;
 const source=document.getElementById('art-source');
 if(a.source){
  source.innerHTML=`Фото · <a href="${esc(a.source)}" target="_blank" rel="noopener noreferrer">${esc(a.author)} · ${a.year}</a> · <a href="${esc(a.licenseURL)}" target="_blank" rel="noopener noreferrer">${esc(a.license)}</a>`;
 }else source.textContent='Иллюстрация создана для путеводителя с помощью ИИ.';
 document.getElementById('album-pager').hidden=gallery.length<=1;
 document.getElementById('album-count').textContent=(galleryIndex+1)+' из '+gallery.length;
}
function showArt(key,day){
 if(!ART[key])return;
 gallery=day===undefined?[key]:photosFor(Number(day));
 galleryIndex=Math.max(0,gallery.indexOf(key));
 renderPhoto();openDialog('art-dialog');
}
function browsePhoto(direction){
 if(!artDialog.open||gallery.length<=1)return;
 galleryIndex=(galleryIndex+direction+gallery.length)%gallery.length;
 renderPhoto();
}
artDialog.querySelectorAll('[data-photo-step]').forEach(button=>button.addEventListener('click',()=>browsePhoto(+button.dataset.photoStep)));
artDialog.addEventListener('keydown',e=>{
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();browsePhoto(e.key==='ArrowLeft'?-1:1)}
});
let swipe;
artImg.addEventListener('dragstart',e=>e.preventDefault());
artImg.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0){swipe=[e.clientX,e.clientY,e.pointerId];artImg.setPointerCapture?.(e.pointerId)}});
artImg.addEventListener('pointercancel',()=>{swipe=null});
artImg.addEventListener('pointerup',e=>{
 if(!swipe||e.pointerId!==swipe[2])return;
 const dx=e.clientX-swipe[0],dy=e.clientY-swipe[1];swipe=null;
 if(Math.abs(dx)>38&&Math.abs(dx)>Math.abs(dy)*1.35)browsePhoto(dx<0?1:-1);
});
function downloadBlob(content,name,type){const url=URL.createObjectURL(new Blob([content],{type})),link=document.createElement('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function showReminder(i,key){
 const row=key?schedule(i).rows.find(s=>s.key===key):schedule(i).rows[0];if(!row)return;const event=item(i,row);calendarContext={i,key:row.key,duration:row.duration,location:event.where};
 document.getElementById('reminder-title').value=event.title;document.getElementById('reminder-date').value='2027-01-0'+(6+i);document.getElementById('reminder-time').value=clock(row.start).slice(0,5);document.getElementById('reminder-minutes').value='30';document.getElementById('reminder-error').hidden=true;document.getElementById('reminder-result').hidden=true;openDialog('reminder-dialog');
}
function exportPersonal(){const payload={format:'pskov-route-backup',version:1,personal:personalPayload,state:{...state,edit:false}};downloadBlob(JSON.stringify(payload,null,2),'Мой маршрут — Псков.json','application/json');notify('Файл содержит ваши заметки и личный план, если он подключён. Храните его у себя.');}
function validateSavedState(raw){if(!raw||typeof raw!=='object')throw Error('Не найден сохранённый выбор.');return {day:Number.isInteger(raw.day)&&raw.day>=0&&raw.day<3?raw.day:0,moods:PUBLIC_DATA.days.map((d,i)=>d.variants.some(v=>v.id===raw.moods?.[i])?raw.moods[i]:d.default),puppet:raw.puppet!==false,dinners:[0,1].map(i=>['later','rublev','helga'].includes(raw.dinners?.[i])?raw.dinners[i]:'later'),checks:Array.isArray(raw.checks)?raw.checks.filter(x=>typeof x==='string').slice(0,30):[],notes:typeof raw.notes==='string'?raw.notes.slice(0,6000):'',edits:raw.edits&&typeof raw.edits==='object'?raw.edits:{},edit:false,snow:raw.snow!==false};}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(b?.matches('[data-mood],[data-reset],[data-puppet],[data-move],[data-remove],[data-restore],[data-restaurant],[data-quiet]'))checkpoint();},true);
document.addEventListener('change',e=>{if(e.target.matches('[data-start],[data-duration],[data-check]'))checkpoint();},true);
document.addEventListener('dragstart',e=>{if(e.target.closest('.stop'))checkpoint();},true);
document.addEventListener('pointerdown',e=>{if(e.target.closest('.drag-grip'))checkpoint();},true);
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.close){closeDialog(b.dataset.close);return;}
 if(b.dataset.art){showArt(b.dataset.art,b.dataset.album);return;}
 if(b.dataset.quick){previewChoice(+b.dataset.day,b.dataset.quick);return;}
 if(b.id==='apply-choice'&&pendingChoice){checkpoint();const {i,mood}=pendingChoice;closeDialog('choice-dialog');setMood(i,mood);pendingChoice=null;return;}
 if(b.id==='undo-change'){restoreUndo();return;}
 if(b.hasAttribute('data-remind')){showReminder(+b.dataset.day,b.dataset.remind);return;}
 if(b.id==='open-reminder'){showReminder(state.day);return;}
 if(b.id==='export-device'){exportPersonal();return;}
 if(b.id==='import-device'){document.getElementById('personal-file').click();return;}
 if(b.id==='remove-personal'){checkpoint();usePersonal(null);state.edits={};state.checks=state.checks.filter(x=>DATA.checks.some(c=>c[0]===x));syncPersonalStorage();renderAll();showDay(state.day);paintChecklist();save();notify('Общий маршрут восстановлен. Личные заметки сохранены; удалённый план можно вернуть кнопкой отмены.');return;}
 if(b.id==='apply-import'&&pendingImport){checkpoint();usePersonal(pendingImport.personal);if(pendingImport.saved)state=validateSavedState(pendingImport.saved);else Object.keys(state.edits).filter(k=>k.startsWith('0-')).forEach(k=>delete state.edits[k]);syncPersonalStorage();renderAll();showDay(state.day);paintChecklist();document.getElementById('notes').value=state.notes;closeDialog('import-dialog');pendingImport=null;save();notify('План подключён только в этом браузере. На сайт ничего не отправлялось.');}
});
document.getElementById('personal-file').addEventListener('change',async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{if(file.size>500000)throw Error('Файл слишком большой: не больше 500 КБ.');const raw=JSON.parse(await file.text());let personal,saved=null;
  if(raw.format==='pskov-route-backup'&&raw.version===1){personal=raw.personal?validatePersonal(raw.personal):null;saved=validateSavedState(raw.state);}else personal=validatePersonal(raw);
  pendingImport={personal,saved};document.getElementById('import-summary').textContent=personal?personal.departure.eve+'\n\n'+personal.departure.morning.map(x=>x.join(' — ')).join('\n'):'Сохранённые сценарии, изменения и заметки без личного утреннего плана.';
  document.getElementById('import-note').textContent=saved?'После подключения будут восстановлены также ваши сценарии и заметки из файла.':'Будет добавлен утренний план и переезд первого дня. Другие дни и заметки сохранятся.';openDialog('import-dialog');
 }catch(err){notify(err.message||'Не удалось прочитать файл.');}
});
document.getElementById('reminder-form').addEventListener('submit',e=>{
 e.preventDefault();try{const title=document.getElementById('reminder-title').value.trim(),date=document.getElementById('reminder-date').value,time=document.getElementById('reminder-time').value,minutes=+document.getElementById('reminder-minutes').value;
 const content=window.PskovCalendar.create({title,date,time,minutes,duration:calendarContext?.duration||60,location:calendarContext?.location||'',description:'План поездки «Рождество в Пскове». Проверьте актуальность часов работы и наличие мест.',uid:'pskov-'+date+'-'+(calendarContext?.key||'custom')+'-'+time.replace(':','')+'@local.calendar'});downloadBlob(content,'Псков — '+date+' '+time.replace(':','-')+'.ics','text/calendar;charset=utf-8');document.getElementById('reminder-result').hidden=false;document.getElementById('reminder-result').textContent='Файл подготовлен: '+date.split('-').reverse().join('.')+', '+time+' МСК; напоминание за '+minutes+' мин. Откройте его в календаре и сохраните событие. Сайт сам уведомления не отправляет.';document.getElementById('reminder-error').hidden=true;
 }catch(err){const el=document.getElementById('reminder-error');el.hidden=false;el.textContent=err.message;}
});
document.querySelectorAll('.site-dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}}));

document.querySelector('.daytabs').innerHTML=DATA.days.map((d,i)=>`<button class="daytab" id="tab-${i}" role="tab" aria-selected="${i===state.day}" aria-controls="panel-${i}" tabindex="${i===state.day?0:-1}" data-tab="${i}"><span class="num">0${i+6}</span><strong>января</strong><small>${['СОЧЕЛЬНИК','РОЖДЕСТВО','ИЗБОРСК / ДОМОЙ'][i]}</small></button>`).join('');
document.getElementById('panels').innerHTML=DATA.days.map((d,i)=>`<article class="day-panel" id="panel-${i}" role="tabpanel" aria-labelledby="tab-${i}" ${i===state.day?'':'hidden'}></article>`).join('');
document.getElementById('checklist').innerHTML=DATA.checks.map(([id,title,desc,src])=>`<div class="checkitem"><input type="checkbox" data-check="${id}" id="check-${id}"><div><label for="check-${id}"><strong>${esc(title)}</strong></label><p>${esc(desc)}</p>${src?`<a href="${esc(source(src).url)}" target="_blank" rel="noopener">Источник ↗</a>`:''}</div></div>`).join('');
document.getElementById('source-grid').innerHTML=DATA.sources.map(s=>`<article class="source-item"><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)} ↗</a><small>${esc(s.date)}</small><p>${esc(s.note)}</p></article>`).join('');
document.getElementById('notes').value=state.notes;
document.querySelector('.snow').innerHTML=Array.from({length:24},(_,i)=>`<i style="--x:${(i*37)%100}%;--s:${i%3+1}px;--d:${13+i%8}s;--delay:-${i*1.7}s"></i>`).join('');
function snowState(){document.body.classList.toggle('no-snow',!state.snow);document.getElementById('snow-toggle').setAttribute('aria-pressed',String(state.snow));}
decorateOverview();renderAll();showDay(state.day,{animate:false});checkProgress();snowState();decorateFrost();
document.addEventListener('pskov-select',e=>{
 const i=e.detail;
 if(Number.isInteger(i)&&i>=0&&i<DATA.days.length&&i!==state.day)showDay(i);
});
document.addEventListener('click',async e=>{
 const b=e.target.closest('button,a');if(!b)return;
 if(b.matches('[data-tab]')){showDay(+b.dataset.tab);return;}
 if(b.matches('[data-open-day]')){showDay(+b.dataset.openDay,{focus:true,scroll:true});return;}
 if(b.matches('[data-mood]')){setMood(+b.dataset.day,b.dataset.mood);return;}
 if(b.matches('[data-edit]')){state.edit=!state.edit;mutateDay(state.day,`#panel-${state.day} [data-edit]`);return;}
 if(b.matches('[data-expand]')){const els=[...document.querySelectorAll(`#panel-${b.dataset.expand} .stop details`)],open=!els.every(x=>window.PskovMotion?.isOpen?window.PskovMotion.isOpen(x):x.open);els.forEach(x=>setDetailsOpen(x,open));b.textContent=open?'Свернуть детали':'Все подробности';return;}
 if(b.matches('[data-reset]')){const i=+b.dataset.reset;delete state.edits[editKey(i)];mutateDay(i,`#panel-${i} [data-reset]`);notify('Порядок, время и состав этого сценария восстановлены.');return;}
 if(b.matches('[data-puppet]')){
  state.puppet=!state.puppet;
  if(state.puppet)Object.keys(state.edits).filter(k=>k.startsWith('0-')).forEach(k=>{state.edits[k].excluded=(state.edits[k].excluded||[]).filter(x=>x!=='show');});
  renderDay(0,{animate:true});renderDay(1,{animate:true});save();document.querySelector('#panel-0 [data-puppet]')?.focus({preventScroll:true});notify(state.puppet?'Вертеп возвращён на 16:00. Места нужно подтвердить.':'Вертеп заменён изразцами в том же здании.');return;
 }
 if(b.matches('[data-move]')){
  const i=+b.dataset.day,key=b.dataset.key,target=moveTarget(i,key,+b.dataset.move);if(!target)return;
  const c=config(i),a=c.order.indexOf(key),z=c.order.indexOf(target);[c.order[a],c.order[z]]=[c.order[z],c.order[a]];
  mutateDay(i,`#stop-${i}-${key} [data-move="${b.dataset.move}"]`);notify('Остановка перемещена. Время пересчитано.');return;
 }
 if(b.matches('[data-remove]')){const i=+b.dataset.day,key=b.dataset.remove;if(locked(key))return;config(i).excluded.push(key);mutateDay(i,`#panel-${i} [data-restore="${key}"]`);notify('Остановка убрана. Её можно вернуть под расписанием.');return;}
 if(b.matches('[data-restore]')){const i=+b.dataset.day,key=b.dataset.restore,c=config(i);c.excluded=c.excluded.filter(x=>x!==key);mutateDay(i);notify('Остановка возвращена.');return;}
 if(b.matches('[data-next]')){if(b.dataset.next==='prep')document.getElementById('prep').scrollIntoView({behavior:dayMotionPreference.matches?'auto':'smooth'});else showDay(+b.dataset.next,{focus:true,scroll:true});return;}
 if(b.matches('[data-quiet]')){setMood(1,'quiet');return;}
 if(b.matches('[data-jump]')){e.preventDefault();const el=document.getElementById(`stop-${b.dataset.day}-${b.dataset.jump}`);setDetailsOpen(el.querySelector('details'),true);el.scrollIntoView({behavior:dayMotionPreference.matches?'auto':'smooth',block:'start'});el.querySelector('summary').focus({preventScroll:true});return;}
 if(b.matches('[data-restaurant]')){const i=+b.dataset.dinnerDay;state.dinners[i]=state.dinners[i]===b.dataset.restaurant?'later':b.dataset.restaurant;renderDay(i,{animate:true});syncMeals();save();notify(state.dinners[i]==='later'?'Ресторан выберете позже.':'Ресторан отмечен в плане. Это не бронь.');return;}
 if(b.id==='snow-toggle'){state.snow=!state.snow;snowState();save();return;}
 if(b.id==='print-plan'){window.print();return;}
 if(b.id==='copy-plan'){
  const t=planText();let ok=false;
  try{await navigator.clipboard.writeText(t);ok=true;}catch(err){const a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.left='-9999px';document.body.append(a);a.select();try{ok=document.execCommand('copy');}catch(_){}a.remove();}
  if(ok)notify('Подробный план всех трёх дней скопирован.');else{document.getElementById('copy-help').hidden=false;document.getElementById('copy-help').textContent='Копирование недоступно в этом браузере. Скачайте план текстом по ссылке выше.';}return;
 }
 if(b.id==='download-plan'){const url=URL.createObjectURL(new Blob(['\ufeff'+planText()],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='Рождество в Пскове — наш план 6–8 января 2027.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);notify('Текстовый план подготовлен.');return;}
});
document.addEventListener('change',e=>{
 const el=e.target;
 if(el.matches('[data-duration]')){
  const i=+el.dataset.day,key=el.dataset.duration,bs=base(i).find(x=>x.key===key);let n=Number(el.value);if(!Number.isFinite(n))n=bs.baseDuration;
  n=Math.max(minimum(bs),Math.min(maximum(bs),Math.round(n/5)*5));config(i).durations[key]=n;mutateDay(i,`#panel-${i} [data-duration="${key}"]`);notify('Длительность изменена. Следующие часы пересчитаны.');return;
 }
 if(el.matches('[data-start]')){const i=+el.dataset.start;let n=toMin(el.value);if(!Number.isFinite(n))n=base(i)[0].baseStart;config(i).start=Math.max(300,Math.min(840,n));mutateDay(i,`#panel-${i} [data-start]`);notify('Начало дня изменено. Проверьте подсказки к расписанию.');return;}
 if(el.matches('[data-check]')){state.checks=state.checks.filter(x=>x!==el.dataset.check);if(el.checked)state.checks.push(el.dataset.check);checkProgress();save();}
});
document.getElementById('notes').addEventListener('input',e=>{state.notes=e.target.value;save();});
document.querySelectorAll('[role=tab]').forEach((b,i)=>b.addEventListener('keydown',e=>{
 let n=i;if(e.key==='ArrowRight')n=(i+1)%3;else if(e.key==='ArrowLeft')n=(i+2)%3;else if(e.key==='Home')n=0;else if(e.key==='End')n=2;else return;e.preventDefault();showDay(n,{focus:true});
}));
document.addEventListener('dragstart',e=>{
 const card=e.target.closest('.stop');if(!card||!state.edit||locked(card.dataset.key))return;
 if(e.target.closest('input,button,a')){e.preventDefault();return;}dragKey={i:+card.dataset.day,key:card.dataset.key};card.classList.add('dragging');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',card.dataset.key);
});
document.addEventListener('dragover',e=>{
 const card=e.target.closest('.stop');if(!card||!dragKey||+card.dataset.day!==dragKey.i||locked(card.dataset.key)||group(dragKey.i,dragKey.key)!==group(dragKey.i,card.dataset.key))return;
 e.preventDefault();e.dataTransfer.dropEffect='move';card.classList.add('dragover');
});
document.addEventListener('dragleave',e=>{const card=e.target.closest('.stop');if(card&&!card.contains(e.relatedTarget))card.classList.remove('dragover');});
document.addEventListener('drop',e=>{
 const card=e.target.closest('.stop');if(!card||!dragKey)return;e.preventDefault();const {i,key}=dragKey,target=card.dataset.key;
 if(+card.dataset.day===i&&!locked(target)&&key!==target&&group(i,key)===group(i,target)){const c=config(i),from=c.order.indexOf(key),to=c.order.indexOf(target);c.order.splice(from,1);c.order.splice(to,0,key);mutateDay(i);notify('Порядок изменён. Время пересчитано.');}
 dragKey=null;document.querySelectorAll('.dragover,.dragging').forEach(el=>el.classList.remove('dragover','dragging'));
});
document.addEventListener('dragend',()=>{dragKey=null;document.querySelectorAll('.dragover,.dragging').forEach(el=>el.classList.remove('dragover','dragging'));});
(() => {
 let pointerDrag=null;
 const clear=()=>{pointerDrag=null;document.querySelectorAll('.dragging,.dragover').forEach(el=>el.classList.remove('dragging','dragover'));};
 document.addEventListener('pointerdown',e=>{
  const grip=e.target.closest('.drag-grip');if(!grip||!state.edit||e.button!==0)return;
  const card=grip.closest('.stop');pointerDrag={id:e.pointerId,i:+card.dataset.day,key:card.dataset.key,x:e.clientX,y:e.clientY};
  grip.setPointerCapture(e.pointerId);card.classList.add('dragging');e.preventDefault();
 });
 document.addEventListener('dragstart',e=>{if(pointerDrag){e.preventDefault();e.stopImmediatePropagation();}},true);
 document.addEventListener('pointermove',e=>{
  if(!pointerDrag||pointerDrag.id!==e.pointerId)return;
  document.querySelectorAll('.dragover').forEach(el=>el.classList.remove('dragover'));
  const card=document.elementFromPoint(e.clientX,e.clientY)?.closest('.stop');
  if(card&&+card.dataset.day===pointerDrag.i&&!locked(card.dataset.key)&&group(pointerDrag.i,pointerDrag.key)===group(pointerDrag.i,card.dataset.key))card.classList.add('dragover');
 });
 document.addEventListener('pointerup',e=>{
  if(!pointerDrag||pointerDrag.id!==e.pointerId)return;
  const d=pointerDrag,card=document.elementFromPoint(e.clientX,e.clientY)?.closest('.stop');
  if(card&&Math.hypot(e.clientX-d.x,e.clientY-d.y)>8){
   const target=card.dataset.key;
   if(+card.dataset.day===d.i&&d.key!==target&&!locked(target)&&group(d.i,d.key)===group(d.i,target)){
    const c=config(d.i),from=c.order.indexOf(d.key),to=c.order.indexOf(target);
    c.order.splice(from,1);c.order.splice(to,0,d.key);mutateDay(d.i);notify('Остановка перемещена. Время пересчитано.');
   }
  }
  clear();
 });
 document.addEventListener('pointercancel',clear);
})();

const hero=document.querySelector('.hero'),bg=document.querySelector('.hero-bg');
hero.addEventListener('pointermove',e=>{
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||e.pointerType!=='mouse')return;
 const r=hero.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;bg.style.transform=`translate3d(${x*9}px,${y*6}px,0) scale(1.025)`;
});
hero.addEventListener('pointerleave',()=>bg.style.transform='scale(1.025)');
let printState=[];
window.addEventListener('beforeprint',()=>{printState=[...document.querySelectorAll('.stop details,.source-book')].map(el=>({el,open:el.open}));printState.forEach(x=>x.el.open=true);document.getElementById('print-notes').textContent=state.notes.trim()||'Наши заметки: ___________________________________\n\n________________________________________________';});
window.addEventListener('afterprint',()=>printState.forEach(x=>x.el.open=x.open));
})();

/* Subtle edge reflections follow the pointer; reduced-motion stays static. */
(()=>{
 const surfaces='.postcard,.day-card,.mood,.stop,.food-card,.notes-card';
 let current=null,frame=0,px=25,py=0;
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 function clear(){if(current){current.style.removeProperty('--shine-x');current.style.removeProperty('--shine-y');}current=null;}
 document.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||reduced.matches)return;
  const surface=e.target.closest(surfaces);
  if(surface!==current){clear();current=surface;}
  if(!current)return;
  const r=current.getBoundingClientRect();px=Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100));py=Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100));
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(current){current.style.setProperty('--shine-x',px+'%');current.style.setProperty('--shine-y',py+'%');}});
 },{passive:true});
 document.documentElement.addEventListener('pointerleave',clear);
 reduced.addEventListener?.('change',clear);
})();
