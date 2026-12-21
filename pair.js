(()=>{
'use strict';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const memory={};
let persistent=true;
function read(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v??d}catch{persistent=false;return memory[k]??d}}
function write(k,v){memory[k]=v;try{localStorage.setItem(k,JSON.stringify(v))}catch{persistent=false}}
const tokenHash=/^#pair=([a-f0-9]{64})$/i;
const incoming=location.hash.match(tokenHash);
let secret=(incoming?.[1]||read('pskov:recent','')).toLowerCase();
if(!/^[a-f0-9]{64}$/.test(secret))secret=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
write('pskov:recent',secret);
const namespace=window.tripKeyspace='duet:'+secret.slice(0,24);
if(incoming&&persistent)history.replaceState(null,'',location.pathname);
window.addEventListener('hashchange',()=>{if(tokenHash.test(location.hash))location.reload()});
const people=['a','b'],names={a:'Девочка',b:'Мальчик'};
const avatar=p=>'<span class="face '+p+'" role="img" aria-label="'+names[p]+'"></span>';
const ids=(who,field)=>who+':'+field;
let me=read(namespace+':me',null),cache=read(namespace+':data',{rows:{},pending:{}});
if(!people.includes(me))me=null;
const pending=cache.pending,rows=cache.rows;
const get=(who,field)=> (pending[ids(who,field)]??rows[ids(who,field)])?.value;

const other=()=>me==='a'?'b':'a';
const done=(who,i)=>!!get(who,'ready.'+i);
const both=i=>people.every(p=>done(p,i));
const visible=(who,i)=>who===me||both(i);
const choice=(who,i)=>visible(who,i)?get(who,'choice.'+i):'';
function feedback(who,id){
 const a=get(who,'comment.'+id)||{text:'',minus:false},i=api.data.days.findIndex(d=>d.variants.some(v=>v.id===id));
 return visible(who,i)?a:{text:a.text,minus:false}
}
const place=(p,i,id)=>{
 const a=get(p,'place.'+i+'.'+id)||{text:'',vote:0};
 return visible(p,i)?a:{text:a.text,vote:0}
};
const planFor=i=>both(i)?get('both','plan.'+i):null;
const stable=i=>!pending['both:plan.'+i]&&!pending[me+':ready.'+i];
const official=i=>planFor(i)?.confirmed&&stable(i)?planFor(i):null;
const waiting=i=>pending[me+':ready.'+i]||pending['both:plan.'+i];
const mode=['routes','routes','routes'];
const quiet=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function scrollToEl(el,now=false){el?.scrollIntoView({block:'start',behavior:now||quiet()?'instant':'smooth'})}
const HUB='https://lucynated.github.io/pskov-christmas-2027/';
const fromPages=location.origin==='https://lucynated.github.io';
const urlAPI=(fromPages?'https://pskov-winter-for-two.gptilovna.chatgpt.site':'')+'/api/pair';
const invite=HUB+'#pair='+secret;
const realPlace=(i,id)=>id==='dinner'&&['helga','rublev'].includes(api.state.dinners[i])?api.state.dinners[i]:id;
const specialMeal={helga:{title:'Ужин в Helga',where:'Псков, Максима Горького, 6а'},rublev:{title:'Ужин в «Рублёве»',where:'Псков, Верхне-Береговая, 4'}};
const eventFor=id=>specialMeal[id]||api.data.events[id];
const titleOf=id=>api.esc(eventFor(id)?.title||id);
const mapOf=id=>{
 const e=eventFor(id);
 return e&&!['rest','pack','breakfast','lunchcity','luncharrival','slowarrival','teapause','choosecraft','walkfinish','dinner','driveizb','home','homeearly'].includes(id)?`<a target="_blank" rel="noopener noreferrer" href="https://yandex.ru/maps/?text=${encodeURIComponent(e.query||e.where)}">Карта</a>`:''
};
const dayPlaces=[
 ['dovmont','krom','golden','prikaz','show','tiles','teapause','helga','rublev'],
 ['christmaswalk','fairlong','fairshort','tiles','choosecraft','golden','tic','rublev','helga'],
 ['fortress','shortfort','exhibit','blin','prikaz']
];
const containsNote=x=>x.text||x.vote||x.minus;
const placeCount=i=>dayPlaces[i].filter(id=>place(me,i,id).vote>0).length;
const heart='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.7"><path d="M12 21S2 15 2 8.4a5.25 5.25 0 0 1 10-2.2 5.25 5.25 0 0 1 10 2.2C22 15 12 21 12 21Z"/></svg>';
const bubble='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.7"><path d="M5 17A8 8 0 0 1 2.5 11a9.5 8 0 1 1 9.5 8c-1 0-2.1-.1-3-.5L4 21Z"/><path d="M8 10h8m-8 3h5"/></svg>';
const clockMark='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.75"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg>';
function savePlace(i,id,vote){
 if(done(me,i))return;
 const old=place(me,i,id);
 mark(me,`place.${i}.${id}`,{vote:vote===old.vote?0:vote,text:old.text});render()
}
function useful(i){
 return choice(me,i)||dayPlaces[i].some(id=>containsNote(place(me,i,id)))||api.data.days[i].variants.some(v=>containsNote(feedback(me,v.id)))
}
function whoState(p,i){
 if(!visible(p,i))return done(p,i)?'Готово · выбор скрыт':'Выбирает';
 const v=choice(p,i),n=dayPlaces[i].filter(id=>place(p,i,id).vote===1).length;
 return (v?api.esc(variantName(i,v)):!n?(done(p,i)?'Только отзывы':'Без маршрута'):'')+(n?(v?' · ':'')+'Мест '+n:'')
}
function switchMode(i,m){
 mode[i]=m;paintPanel(i);status();
 const target=$('#panel-'+i+' .duet-controls');
 if(target.getBoundingClientRect().top<$('.daytabs').offsetHeight)scrollToEl(target);
}
function readyAction(i){
 if(waiting(i))return;
 if(!done(me,i)){
  if(!useful(i)){api.notify('Выберите маршрут, место или оставьте отзыв.');return}
  mark(me,'ready.'+i,true);
 }else{
  if(planFor(i)||people.some(p=>truceItems(p,i).length)){
   reopenDay=i;
   $('#again-date').textContent=api.data.days[i].date;
   $('#again-text').textContent=official(i)?'Общий план этого дня потеряет подтверждение. Личные отметки и комментарии останутся.':'Предложение будет отменено. Личные отметки и комментарии останутся.';
   if(people.some(p=>truceItems(p,i).length))$('#again-text').textContent=(planFor(i)?'Общий план и обсуждение вариантов будут сброшены. ':'Оценки и обсуждение вариантов «А если так?» сбросятся. ')+'Личные отметки и отзывы о местах останутся.';
   modal('again');return
  }
  mark(me,'ready.'+i,false);
 }
 render();sync()
}
let reopenDay;
function openDay(i){
 dismiss($('#book'));dismiss($('#ride'));api.view(i,preferred(i));scrollToEl($('#planner'));
}
function renderPlaceVotes(i,id,compact=false){
 const mine=place(me,i,id),locked=done(me,i);
 const pics=people.filter(p=>place(p,i,id).vote===1).map(avatar).join('');
 return `<div class="mark-place ${compact?'at-stop':''}">
 ${pics?`<span class="pics">${pics}</span>`:''}
 <button class="love" data-place="${id}" data-index="${i}" data-opinion="1" aria-pressed="${mine.vote===1}" ${locked?'disabled':''} aria-label="Хочу · ${titleOf(id)}">${heart}<span>Хочу</span></button>
 <button data-place="${id}" data-index="${i}" data-opinion="-1" aria-pressed="${mine.vote===-1}" ${locked?'disabled':''} aria-label="Пропустить · ${titleOf(id)}">Пропустить</button>
 <button class="say" data-place-text="${id}" data-index="${i}" aria-label="Комментарий · ${titleOf(id)}">${bubble}</button></div>`
}
function notes(i,id,point=false){
 return people.map(p=>{
  const f=point?place(p,i,id):feedback(p,id),minus=point?f.vote===-1:f.minus;
  if(!minus&&!f.text)return '';
  return `<div class="remark">${avatar(p)}<div><strong>${names[p]}${minus?' · Не подходит':''}</strong>${f.text?`<p>${api.esc(f.text)}</p>`:''}</div></div>`
 }).join('')
}
const shortRoutes={
 walk:'Довмонтов город · Кремль · набережная',
 warm:'Довмонтов город · музей · чай',
 slow:'Полтора часа на обед · короткая прогулка по Кремлю',
 folk:'Рождественская прогулка · 2,5 часа на ярмарку, если она будет',
 craft:'Музей печей · ярмарка по афише · лавка',
 quiet:'Поздний завтрак · центр · набережная',
 full:'Крепость · выставка · обед в Изборске',
 soft:'Завтрак · выставка · 40 минут у крепости',
 home:'Приказная палата · выезд в 11:30 без Изборска'
};
function compareRow(i,v){
 const on=choice(me,i)===v.id,locked=done(me,i),comments=notes(i,v.id);
 return `<div class="pick-tile ${on?'mine':''}">
 <button type="button" class="pick-main" data-pick="${v.id}" data-index="${i}" aria-pressed="${on}" aria-label="${on?'Отменить выбор':'Выбрать'} · ${api.esc(v.name)}" ${locked?'disabled':''}>
 <span><strong>${api.esc(v.name)}</strong><small>${shortRoutes[v.id]}</small></span>
 <span class="heartmark">${heart}</span></button>
 <div class="pick-foot"><button data-when="${v.id}" data-index="${i}">${clockMark}По часам</button>
 <button data-note="${v.id}" data-index="${i}">${bubble}${comments?'Отзывы':'Отзыв'}</button>
 <span class="pics">${peopleOn(i,v.id)}</span></div>${comments}</div>`
}
function feedbackForPlace(i,id){
 const item=eventFor(id);
 return `<div class="pick-tile spot"><div class="spot-name"><strong>${titleOf(id)}</strong>${mapOf(id)}</div>
 <small>${api.esc(item.where)}</small>${renderPlaceVotes(i,id)}${notes(i,id,true)}</div>`
}
function readyBar(i){
 const mine=done(me,i),pair=both(i),plan=planFor(i);
 let line=mine?'Ждём второй ответ.':done(other(),i)?'Второй ответ уже готов.':'До двух «Готово» видны только свои отметки и общие комментарии.';
 if(pair)line=official(i)?'Общий план подтверждён обоими.':plan?(plan.owner===me?'Предложение отправлено. Ждём подтверждения.':'Есть предложение. Проверьте расписание.'):'Оба готовы. Сравните ответы и соберите общий план.';
 if(!plan&&truceMismatch(i))line='Вы выбрали разное. Нажмите «Согласовать», чтобы сравнить варианты для двоих.';
 if(waiting(i))line='Ждём сохранения ответа.';
 const action=pair&&stable(i)?`<button class="gilt" data-decide="${i}">${official(i)?'Общий план':plan?'Посмотреть план':'Согласовать'}</button>`:'';
 return `<div class="ready-area"><div><p>${line}</p><small data-status role="status"></small></div>
 <div>${action}<button class="${mine?'rethink':'gilt'}" data-ready="${i}" ${waiting(i)?'disabled':''}>${mine?'Изменить выбор':'Готово'}</button></div></div>`
}
function paintPanel(i){
 const panel=$('#panel-'+i),selected=api.variant(i),id=selected.id,area=panel.querySelector('.pair-vote');
 const pane=mode[i],together=both(i);
 const sig=JSON.stringify([me,pane,id,api.state.puppet,api.state.dinners[i],waiting(i),planFor(i),...people.map(p=>[done(p,i),choice(p,i),api.data.days[i].variants.map(v=>feedback(p,v.id)),dayPlaces[i].map(k=>place(p,i,k))])]);
 if(area.dataset.signature!==sig){
  const spots=pane==='spots',n=placeCount(i);
  const views=api.data.days[i].variants;
  area.innerHTML=`<div class="duet-controls"><div class="switch-set">
  <button data-mode="routes" data-index="${i}" aria-pressed="${!spots}">Маршруты</button>
  <button data-mode="spots" data-index="${i}" aria-pressed="${spots}">Места${n?' · '+n:''}</button></div>
  <button class="my-face" data-identity aria-label="Сменить героя">${avatar(me)}</button></div>
  <p class="pick-tip">${done(me,i)?(together?'Теперь видны оба выбора.':'Ваш выбор сохранён.'):(spots?'Отметьте любые места из трёх вариантов.':'Нажмите на маршрут, чтобы выбрать его.')}</p>
  ${spots?readyBar(i):''}<div class="pick-grid ${spots?'all-spots':''}">${spots?dayPlaces[i].map(k=>feedbackForPlace(i,k)).join(''):views.map(v=>compareRow(i,v)).join('')}</div>
  ${!spots?readyBar(i):`<div class="end-stops"><button data-mode="routes" data-index="${i}">К маршрутам</button>${!done(me,i)?`<button class="gilt" data-ready="${i}">Готово</button>`:''}</div>`}
  <div class="shown-plan" id="shown-${i}"><small>Расписание варианта</small><h3>${api.esc(selected.name)}</h3><button data-topicks="${i}">К выбору ↑</button></div>`;
  area.dataset.signature=sig;
 }
 for(const stop of panel.querySelectorAll('article.stop')){
  const key=stop.dataset.key,k=realPlace(i,key==='show'&&!api.state.puppet?'tiles':key);
  if(!dayPlaces[i].includes(k))continue;
  let slot=stop.querySelector('.place-inline');
  if(!slot){slot=document.createElement('div');slot.className='place-inline';stop.querySelector('details').after(slot)}
  const markup=renderPlaceVotes(i,k,true)+notes(i,k,true);
  if(slot.dataset.snapshot!==markup){slot.innerHTML=markup;slot.dataset.snapshot=markup}
 }
 const card=$('article.day-card[data-open-day="'+i+'"] .day-card-select');
 let strip=card.querySelector('.votes-strip');
 if(!strip){strip=document.createElement('span');strip.className='votes-strip';card.querySelector('.card-select-label').before(strip)}
 const picks=Array.from(new Set(people.map(p=>choice(p,i)).filter(Boolean)));
 strip.innerHTML=picks.map(k=>'<span>'+peopleOn(i,k)+api.esc(variantName(i,k))+'</span>').join('');
}
function renderBook(){
 const schedules=api.data.days.map((d,i)=>{
  const saved=people.map(p=>`<button data-review="${i}" data-route="${choice(p,i)||''}">${avatar(p)}<span>${names[p]}</span><strong>${whoState(p,i)}</strong></button>`).join('');
  const comments=d.variants.map(v=>{const t=notes(i,v.id);return t?`<section><h4>${api.esc(v.name)}</h4>${t}</section>`:''}).join('');
  const spots=dayPlaces[i].map(id=>{
   const votes=people.filter(p=>place(p,i,id).vote===1).map(avatar).join('');
   const remarks=notes(i,id,true);
   return votes||remarks?`<section><div class="spot-name"><h4>${titleOf(id)}</h4><span class="pics">${votes}</span></div>${remarks}</section>`:''
  }).join('');
  const x=choice('a',i),y=choice('b',i);
  const flag=official(i)?'Согласовано':both(i)?x&&y?(x===y?'Один маршрут':'Разные маршруты'):'Оба готовы':done(me,i)?'Ждём ответа':'Выбираем';
  return `<section class="book-day"><h3>${d.date}<small>${flag}</small></h3>${saved}${comments}${spots}${!planFor(i)&&truceMismatch(i)?'<p>Нажмите «Согласовать день», чтобы посмотреть варианты для двоих.</p>':''}<button class="book-action" ${both(i)&&stable(i)?`data-decide="${i}"`:`data-review="${i}"`}>${both(i)&&stable(i)?(official(i)?'Общий план':planFor(i)?'Посмотреть предложение':'Согласовать день'):'К выбору'}</button></section>`
 });
 $('#book-content').innerHTML=schedules.join('');
 $('#quick-book').innerHTML=api.data.days.map((d,i)=>`<div><strong>${d.date}</strong><button data-review="${i}">${avatar(me)}${whoState(me,i)}</button></div>`).join('');
}

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const persist=()=>write(namespace+':data',cache);
let syncing=false,again=false,timer,ready=false,failed=false,api,shared={},applying=false,reply,journeyDay;
const changed=()=>Object.keys(pending).length>0;
function mark(who,field,value){
 const id=ids(who,field);if(same(get(who,field),value))return;
 pending[id]={who,field,value:structuredClone(value),revision:rows[id]?.revision||0};
 persist();status();clearTimeout(timer);timer=setTimeout(sync,160);
}
function status(){
 const waiting=changed(),offline=!navigator.onLine;
 const label=offline||failed?(waiting?(persistent?'Сохранено на телефоне. Отправим при появлении связи.':'Нет связи. Не закрывайте страницу до отправки.'):'Нет связи. Показан последний доступный план.'):
 waiting?'Сохраняем…':!ready?'Получаем ответы…':!persistent?'Ответы сохранены. Для входа сохраните ссылку.':'Сохранено';
 all('[data-status]').forEach(el=>{if(el.textContent!==label)el.textContent=label});
}
async function sync(){
 if(syncing){again=true;return}
 if(!navigator.onLine){status();return}
 syncing=true;
 const viewer=me;const changes=Object.values(pending).filter(x=>x.who===viewer||x.who==='both').slice(0,20);const cut=new AbortController();const cancel=setTimeout(()=>cut.abort(),11000);
 try{
  const r=await fetch(urlAPI,{credentials:'omit',method:'POST',cache:'no-store',redirect:'error',referrerPolicy:'same-origin',signal:cut.signal,
    headers:{'Content-Type':'application/json','X-Trip-Key':secret},body:JSON.stringify({changes,viewer})});
  if(!r.ok)throw Error('sync '+r.status);
  const result=await r.json();
  if(!Array.isArray(result.rows)||!Array.isArray(result.conflicts))throw Error('sync');
  if(viewer!==me){again=true;return}const fresh=!ready,previous=JSON.stringify(rows);for(const k of Object.keys(rows))delete rows[k];
  for(const x of result.rows)rows[ids(x.who,x.field)]=x;
  for(const x of changes){
   const key=ids(x.who,x.field);
   if(x===pending[key])delete pending[key];
   else if(pending[key]&&rows[key])pending[key].revision=rows[key].revision;
  }
  failed=false;ready=true;persist();if(changes.length&&changed())again=true;
  if(result.conflicts.length){
   for(const {who,field} of result.conflicts){
    const x=changes.find(c=>c.who===who&&c.field===field);
    if(field.startsWith('comment.')&&x)write(namespace+':draft:'+who+':'+field.slice(8),x.value);
   }
   api.notify('Ответ изменился на другом устройстве. Проверьте «Наш выбор».');
  }
  if(fresh||changes.length||previous!==JSON.stringify(rows)){applyShared();render();if(fresh&&me)restore()}
 }catch{failed=true}
 finally{clearTimeout(cancel);syncing=false;status();if(again){again=false;sync()}}
}
function sharedState(){
 const {state:s,data}=api,values={};
 data.checks.forEach(c=>values['check.'+c[0]]=s.checks.includes(c[0]));
 for(const [i,d] of data.days.entries())for(const v of d.variants){
  const k=i+'-'+v.id,conf=s.edits[k];if(!conf)continue;
  const order=v.steps.map(x=>x[0]),start=v.steps[0][1].slice(0,5).split(':');
  if(conf.excluded.length||Object.keys(conf.durations).length||!same(conf.order,order)||conf.start!==+start[0]*60+Number(start[1]))values['edits.'+k]=structuredClone(conf);
 }
 return values;
}
function onSave(){
 if(applying)return;
 const next=sharedState();
 for(const k of new Set([...Object.keys(shared),...Object.keys(next)]))if(k.startsWith('check.')&&!same(next[k],shared[k]))mark('both',k,next[k]??null);
 shared=next;
 render();
}
function applyShared(){
 const s=api.state,from=sharedState();let dirty=false;
 for(const row of Object.values({...rows,...pending})){
  if(row.who!=='both')continue;
  const f=row.field,v=row.value;if(!f.startsWith('check.'))continue;
  if(same(from[f]??null,v))continue;
  dirty=true;
  if(f==='puppet')s.puppet=v;
  if(f.startsWith('dinner.'))s.dinners[Number(f.slice(7))]=v;
  if(f.startsWith('check.')){s.checks=s.checks.filter(k=>k!==f.slice(6));if(v)s.checks.push(f.slice(6))}
  if(f.startsWith('edits.')){if(v)s.edits[f.slice(6)]=structuredClone(v);else delete s.edits[f.slice(6)]}
 }
 if(dirty){applying=true;try{api.renderAll();api.checkProgress();api.save()}finally{applying=false}}
 shared=sharedState()
}
function moscow(){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Moscow',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(new Date()).map(p=>[p.type,+p.value]));
 return {i:parts.year===2027&&parts.month===1&&parts.day>=6&&parts.day<=8?parts.day-6:-1,now:parts.hour*60+parts.minute}
}
const variantName=(i,id)=>api.data.days[i].variants.find(v=>v.id===id)?.name;
function preferred(i){return choice(me,i)||api.state.moods[i]}
function restore(){
 applying=true;
 try{
  const today=moscow().i;
  for(let i=0;i<3;i++)api.state.moods[i]=preferred(i);
  api.renderAll();api.view(today>=0?today:api.state.day);
  shared=sharedState();
 }finally{applying=false}
 render();
}
function modal(id){
 const el=$('#'+id);if(!el.open){el.showModal();el.scrollTop=0}
}
function dismiss(el){if(el?.open)el.close()}
function identity(){
 $('#identify .dismiss').hidden=!me;
 for(const p of people){
  const btn=$('#portraits [data-person="'+p+'"]');
  btn.querySelector('small').textContent=p===me?'Ваш профиль':get(p,'profile')?(p==='a'?'Уже выбрана':'Уже выбран'):'Выбрать';
  btn.setAttribute('aria-pressed',String(me===p))
 }
}
function peopleOn(i,id){
 return people.filter(p=>choice(p,i)===id).map(p=>'<span class="voter" title="'+names[p]+'">'+avatar(p)+'</span>').join('')
}

function render(){
 identity();
 if(!me){status();return}
 all('[data-identity]').forEach(btn=>{btn.innerHTML=avatar(me)+(btn.closest('#book')?'Сменить героя':'');btn.title='Сменить героя'});
 for(let i=0;i<3;i++)paintPanel(i);
 for(const el of all('[data-restaurant]')){
  const i=+el.dataset.dinnerDay;
  el.setAttribute('aria-pressed',place(me,i,el.dataset.restaurant).vote===1?'true':'false');
 }
 renderBook();status();
 if($('#ride').open)paintRide();if($('#decide').open)paintDecision()
}
// These functions read the published schedules only. No mutable planner settings.
function jointOptions(i,route){
 const variants=api.data.days[i].variants,v=variants.find(x=>x.id===route);
 if(!v)throw new RangeError('Неизвестный маршрут');
 const base=v.steps.map(step=>step[0]);
 const meals=['dinner','helga','rublev'];
 let options,fixed;
 if(i===0){
  options=['luncharrival','slowarrival','dovmont','krom','prikaz','golden','teapause','postarrival','show','tiles','rest',...meals];
  fixed=['postarrival'];
 }else if(i===1){
  options=['breakfast','tic','christmaswalk','tiles','lunchcity','fairlong','fairshort','choosecraft','golden','walkfinish','rest',...meals];
  fixed=[];
 }else if(route==='home'){
  options=base.slice();fixed=['pack','homeearly'];
 }else if(route==='full'){
  options=['breakfast','driveizb','fortress','shortfort','izbwalk','exhibit','blin','home'];
  fixed=['driveizb','izbwalk','home'];
 }else{
  options=['breakfast','driveizb','exhibit','blin','fortress','shortfort','home'];
  fixed=['driveizb','home'];
 }
 return {base,options,fixed};
}
function jointAlternatives(id){
 return [['luncharrival','slowarrival'],['show','tiles'],['fairlong','fairshort'],['fortress','shortfort'],['dinner','helga','rublev']].find(set=>set.includes(id))||[id];
}
function jointToggle(i,route,ids,id,on){
 const {base,options,fixed}=jointOptions(i,route);
 const selected=new Set();
 function add(key){
  if(!options.includes(key))return;
  for(const old of jointAlternatives(key))selected.delete(old);
  selected.add(key);
 }
 for(const key of (ids??base))add(key);
 if(on)add(id);else selected.delete(id);
 for(const key of fixed)selected.add(key);
 if(!selected.has('show')&&!selected.has('tiles'))selected.delete('postarrival');
 if(!selected.has('exhibit')||(!selected.has('fortress')&&!selected.has('shortfort')))selected.delete('izbwalk');
 return options.filter(key=>selected.has(key));
}
function jointSchedule(i,route,ids){
 const {base,options}=jointOptions(i,route);
 const raw=ids??base,keys=jointToggle(i,route,raw,null,false);
 const variants=api.data.days[i].variants,primary=variants.find(v=>v.id===route);
 const rows=[],warnings=[],spec={},clock=api.clock;
 let blocked=false;
 function warn(msg,stop=true){warnings.push(msg);if(stop)blocked=true}
 const minute=s=>{const [h,m]=s.split(':').map(Number);return h*60+m};
 for(const v of [primary,...variants]){
  let previous=null;
  for(const [key,t] of v.steps){
   const [start,end]=t.split('–').map(minute);
   if(!spec[key])spec[key]={start,duration:end-start,gap:previous===null?0:start-previous};
   previous=end;
  }
 }
 if(i===0)spec.tiles=spec.show;
 spec.helga=spec.rublev=spec.dinner;
 const has=key=>keys.includes(key);
 if(raw.some(key=>!options.includes(key)))warn('Есть остановки из другого маршрута. Проверьте выбранный день.');
 if(raw.some(key=>jointAlternatives(key).some(other=>other!==key&&raw.includes(other))))warn('Выберите один из взаимоисключающих вариантов.');
 if(!keys.some(key=>!['rest','walkfinish'].includes(key)))warn('Добавьте хотя бы одну остановку.');
 if(i===2&&route!=='home'&&!['fortress','shortfort','exhibit','blin'].some(has))
  warn('В Изборске нет остановок. Выберите место или маршрут «Раньше домой».');
 const hours={prikaz:[600,1080],tiles:[660,1080],exhibit:[600,1020],fortress:[600,1020],shortfort:[600,1020]};
 const original=keys.length===base.length&&base.every((key,n)=>keys[n]===key);
 let cursor=spec[primary.steps[0][0]].start;
 const evening=['dinner','helga','rublev'].some(has);
 for(const key of keys){
  const ref=spec[key],museum=hours[key];
  let start=cursor+(rows.length?ref.gap:0),duration=ref.duration;
  if(original)start=ref.start;
  else{
   if(!rows.length)start=ref.start;
   if(key==='breakfast'&&i===2)start=ref.start;
   if(key==='driveizb')start=Math.max(ref.start,has('breakfast')?cursor+15:cursor);
   if(key==='lunchcity'||key==='blin'||key==='fairlong'||key==='fairshort')start=Math.max(start,key==='lunchcity'?705:key==='blin'?735:780);
   if(museum)start=Math.max(start,museum[0]);
   if(key==='rest'&&evening){
    // Free time can shrink, but moving to the restaurant still needs 15 minutes.
    duration=Math.max(0,1095-start);
    if(!duration)continue;
   }
   if(['dinner','helga','rublev'].includes(key))start=Math.max(start,ref.start);
   if(key==='show'){
    start=960;
    if(cursor>960)warn('К 16:00 на вертеп не успеваем. Приход ко Двору Постникова в '+clock(cursor)+'. Уберите одну из остановок до него.');
    else if(cursor>940)warn('Приход ко Двору Постникова в '+clock(cursor)+'. Чтобы быть там к 15:40, сократите прогулку.',false);
   }
  }
  const end=start+duration;
  rows.push({key,id:key,start,end,time:clock(start)+'–'+clock(end)});
  cursor=Math.max(cursor,end);
  if(museum&&(start<museum[0]||end>museum[1])){
   warn('«'+api.data.events[key].title+'» не укладывается в часы '+clock(museum[0])+'–'+clock(museum[1])+'. Сократите программу и сверьте праздничное расписание.');
  }
 }
 const lastWalk=Math.max(0,...rows.filter(s=>api.data.events[s.key]?.inside?.startsWith('На улице')).map(s=>s.end));
 if(lastWalk>960)warn('Прогулка закончится в '+clock(lastWalk)+'. Чтобы успеть засветло, уберите часть остановок до 16:00.');
 if(rows.some(s=>s.key==='home'&&s.start>840))warn('Выезд из Изборска позже 14:00. Проверьте запас времени на дорогу.',false);
 if(cursor>=1440)warn('Поездка закончится на следующие сутки. Сократите план.');
 return {rows,warnings,blocked};
}


let decision=null;
function baseFor(i,route){
 let ids=jointOptions(i,route).base;
 const agreed=['helga','rublev'].filter(id=>people.every(p=>place(p,i,id).vote===1));
 const dinner=agreed.length===1?agreed[0]:realPlace(i,'dinner');
 if(!i&&!api.state.puppet)ids=jointToggle(i,route,ids,'tiles',true);
 if(i<2&&dinner!=='dinner')ids=jointToggle(i,route,ids,dinner,true);
 return ids;
}

// Same inputs on both phones. No local settings, network calls or random tie-breakers.
function truceRound(i){
 if(!both(i)||!stable(i))return '';
 const pair=people.map(p=>rows[ids(p,'ready.'+i)]);
 return pair.every(x=>x?.value&&x.revision)?pair.map(x=>x.revision).join(':'):'';
}
function truceItems(p,i){
 const data=get(p,'truce.'+i);
 return data?.round===truceRound(i)?data.items:[];
}
const truceAnswer=(p,i,key)=>truceItems(p,i).find(x=>x.key===key)||{key,vote:0,text:''};
const truceReady=(i,key)=>people.every(p=>truceAnswer(p,i,key).vote===1&&!pending[ids(p,'truce.'+i)]);
const truceTerms=[
 [/тепл|согре|мороз|м[её]рз|помещен|холод/,['teapause','prikaz','tiles','choosecraft','exhibit','blin'],'тепло'],
 [/устал|поменьше|покороче|без спешки|недолго|коротк/,['slowarrival','fairshort','teapause','shortfort','homeearly'],'короткие прогулки'],
 [/раньше домой|пораньше|домой засветло/,['homeearly'],'ранний выезд'],
 [/высп|поспать|позже|попозже|поздн/,['breakfast'],'поздний старт'],
 [/рем[её]сл|мастер|сувенир|изразц|узор|промысл/,['tiles','choosecraft','exhibit','fairshort'],'ремёсла'],
 [/погул|прогул|пешком|набереж|рек[иеу]|реки|у воды/,['krom','golden','christmaswalk','fortress','shortfort'],'прогулка'],
 [/истори|старин|крепост|башн|древн/,['prikaz','dovmont','krom','fortress'],'история'],
 [/коляд|ярмар|шеств|праздник/,['fairshort','fairlong','christmaswalk'],'праздник'],
 [/ча[йяю]|кофе/,['teapause','choosecraft','blin'],'чай'],
 [/снет|рыб|щуч/,['rublev'],'местная рыба']
];
function trucePrefs(i,p){
 const variants=api.data.days[i].variants,route=choice(p,i);
 const picked=variants.find(v=>v.id===route);
 const votes=dayPlaces[i].map(k=>[k,place(p,i,k)]);
 const yes=votes.filter(([,a])=>a.vote>0).map(([k])=>k);
 const veto=votes.filter(([,a])=>a.vote<0).map(([k])=>k);
 const minus=variants.filter(v=>feedback(p,v.id).minus).map(v=>v.id);
 const liked=new Set(picked?.steps.map(([k])=>k).filter(k=>dayPlaces[i].includes(k))||[]);
 for(const k of veto)liked.delete(k);
 const notes=[...votes.map(([k,a])=>[eventFor(k).title,a.text]),...variants.map(v=>[v.name,feedback(p,v.id).text])].filter(([,t])=>t.trim());
 const words=notes.map(([,t])=>t.toLowerCase()).join('. ');
 // Only use explicit cues from short phrases. The full remarks remain readable.
 const cues=new Set(),hints=new Set(),avoid=new Set();
 for(const part of words.split(/[.!?,;\n]+/)){
  const gentle=/не хочу (?:много|долго)|не (?:зам[её]рз|м[её]рз)|без спешки/.test(part);
  if(gentle){cues.add('короткие прогулки');for(const k of ['teapause','fairshort','shortfort','choosecraft','tiles'])hints.add(k)}
  for(const [match,list,label] of truceTerms){
   if(!match.test(part))continue;
   if(/(?:^|\s)(?:не|никак\S*|без)\s/.test(part)){
    if(!gentle)for(const k of list)avoid.add(k);
   }else{cues.add(label);for(const k of list)hints.add(k)}
  }
 }
 return {route,yes,veto,minus,liked,hints,avoid,notes,cues};
}
function truceMismatch(i,prefs){
 if(!truceRound(i))return false;
 const [a,b]=prefs||people.map(p=>trucePrefs(i,p));
 const wants=x=>[...new Set([...x.liked,...x.yes])];
 const conflicts=(x,y)=>y.minus.includes(x.route)||wants(x).some(k=>y.veto.includes(k)||y.avoid.has(k)&&!x.avoid.has(k));
 return !!(a.route&&b.route&&a.route!==b.route||conflicts(a,b)||conflicts(b,a)
  ||a.yes.length&&b.yes.length&&!same(a.yes,b.yes)
  ||wants(a).length&&wants(b).length&&!same(wants(a).sort(),wants(b).sort())
  ||a.cues.size&&b.cues.size&&!same([...a.cues].sort(),[...b.cues].sort()));
}
function truceIdeas(i,prefs){
 const reject=new Set(prefs.flatMap(x=>x.veto)),yes=new Set(prefs.flatMap(x=>x.yes));
 const blocked=new Set(prefs.flatMap(x=>x.minus));
 const agreed=[...yes].filter(k=>prefs.every(x=>x.yes.includes(k)));
 for(const [x,y] of [['fairshort','fairlong'],['fortress','shortfort']]){
  if(reject.has(x)&&!yes.has(y))reject.add(y);
  if(reject.has(y)&&!yes.has(x))reject.add(x)
 }
 const pool=new Map(),routeOptions=api.data.days[i].variants;
 const meals=agreed.filter(k=>['helga','rublev'].includes(k));
 const votes=['helga','rublev'].filter(k=>yes.has(k)&&!reject.has(k));
 const dinners=meals.length===1?meals:votes.length===1?votes:['dinner',...votes];
 function candidate(route,steps){
  if(blocked.has(route))return;
  const raw=steps.split(' ').filter(k=>k&&!reject.has(k));
  if(i===1&&raw[0]==='breakfast'&&raw[1]==='lunchcity')raw.shift();
  const keys=jointToggle(i,route,raw,null,false);
  const sights=keys.filter(k=>dayPlaces[i].includes(k));
  if(!sights.length||keys.some(k=>reject.has(k)))return;
  if(i===2&&route!=='home'&&!keys.some(k=>['exhibit','fortress','shortfort'].includes(k)))return;
  if(i===0&&!keys.includes('show')&&!keys.includes('tiles')&&!keys.includes('krom')&&!keys.includes('prikaz')&&!keys.includes('golden'))return;
  if(i===1&&!sights.some(k=>!['helga','rublev','tic'].includes(k)))return;
  const result=jointSchedule(i,route,keys);
  if(result.blocked||result.warnings.length||result.rows.some(x=>x.end<=x.start))return;
  const outdoor=result.rows.filter(x=>api.data.events[x.key]?.inside?.startsWith('На улице')).reduce((n,x)=>n+x.end-x.start,0);
  const score=prefs.map(x=>{
   let n=0;
   for(const k of keys){
    if(x.yes.includes(k))n+=18;
    if(x.liked.has(k))n+=4;
    if(x.hints.has(k))n+=k==='homeearly'?10:5;
    if(x.avoid.has(k))n-=12;
   }
   if(x.cues.has('короткие прогулки')||x.cues.has('тепло'))n-=outdoor/15;
   if(x.cues.has('поздний старт')&&result.rows[0].start<600)n-=4;
   if(x.route===route)n+=4;
   if(x.route==='slow')n+=keys.includes('slowarrival')?5:-1;
   if(x.route==='quiet'&&keys.includes('breakfast'))n+=4;
   if(x.route==='soft'&&keys.includes('breakfast'))n+=4;
   if(x.route==='warm'&&keys.includes('prikaz'))n+=3;
   if(x.route==='craft'&&keys.includes('tiles'))n+=3;
   if(x.route==='folk'&&keys.includes('fairlong'))n+=4;
   if(x.route==='home'&&!keys.includes('homeearly'))n-=Math.max(0,result.rows.at(-1).end-1080)/25;
   return n
  });
  const common=agreed.filter(k=>keys.includes(k)).length;
  const attractions=sights.filter(k=>!['helga','rublev','tic','teapause'].includes(k));
  const total=score[0]+score[1]+Math.min(...score)*.7+common*50-2*Math.max(0,attractions.length-3)
    +(i===0&&keys.includes('show')?4:0)+(i===1&&keys.some(k=>k.startsWith('fair'))?2:0);
  const shape=keys.join('-'),key=route+'-'+shape;
  if(pool.has(shape)&&pool.get(shape).total>=total)return;
  pool.set(shape,{route,ids:keys,key,sights,attractions,total,common,outdoor,score,rows:result.rows})
 }
 if(i===0){
  const before=[
   ['walk','luncharrival dovmont krom golden'],['walk','luncharrival krom teapause'],
   ['warm','luncharrival dovmont prikaz teapause'],['warm','luncharrival prikaz golden'],
   ['walk','luncharrival dovmont krom teapause'],['warm','luncharrival krom prikaz'],
   ['slow','slowarrival krom'],['slow','slowarrival golden'],['slow','slowarrival teapause'],
   ['walk','luncharrival dovmont golden teapause'],['warm','luncharrival prikaz teapause']
  ];
  for(const [r,m] of before)for(const show of ['show','tiles'])for(const dinner of dinners){
   if(reject.has(show)&&!['show','tiles'].every(k=>reject.has(k)))continue;
   candidate(r,[m,'postarrival',show,'rest',dinner].join(' '))
  }
 }else if(i===1){
  const early=[['folk','tic christmaswalk'],['craft','tiles'],['quiet','breakfast christmaswalk'],
   ['craft','breakfast tiles'],['quiet','breakfast'],['folk','christmaswalk']];
  const later=['fairlong','fairshort choosecraft','fairshort golden','choosecraft golden','fairshort','golden','choosecraft'];
  for(const [r,start] of early)for(const visit of later)for(const dinner of dinners){
   if(start==='breakfast'&&!visit.includes('fair'))continue;
   if(reject.has('christmaswalk')&&start.includes('tic'))continue;
   candidate(r,[start,'lunchcity',visit,'walkfinish rest',dinner].join(' '));
  }
 }else{
  for(const stops of ['fortress izbwalk exhibit','shortfort izbwalk exhibit','fortress','shortfort','exhibit']){
   candidate('full','driveizb '+stops+' blin home')
  }
  for(const f of ['shortfort','fortress',''])candidate('soft','breakfast driveizb exhibit blin '+f+' home');
  candidate('home','breakfast prikaz pack homeearly');
 }
 // Prioritize agreements, then offer a genuinely different focus or a shorter outing.
 const all=[...pool.values()];
 const maxCommon=Math.max(0,...all.map(x=>x.common));
 const eligible=all.filter(x=>x.common===maxCommon);
 const picked=[];
 for(let slot=0;slot<3;slot++){
  let best=null,points=-Infinity;
  for(const x of eligible){
   if(picked.includes(x))continue;
   const diff=picked.map(y=>[...new Set([...y.sights,...x.sights])].filter(k=>k!=='tic'&&x.sights.includes(k)!==y.sights.includes(k)).length);
   if(diff.includes(0))continue;
   if(slot===2&&eligible.some(z=>!picked.includes(z)&&z.outdoor<Math.min(...picked.map(y=>y.outdoor))&&picked.every(y=>!same(z.attractions,y.attractions)))&&x.outdoor>=Math.min(...picked.map(y=>y.outdoor)))continue;
   const variety=diff.length?Math.min(...diff):0;
   const added=x.sights.filter(k=>prefs.every(p=>!p.liked.has(k)&&!p.yes.includes(k))).length;
   const novel=routeOptions.some(v=>v.id===x.route&&same(v.steps.map(([k])=>k),x.ids))?0:4;
   const gain=x.total+(slot===0?novel*3:novel)+variety*5+(slot===1&&picked[0].route!==x.route?6:0)+(slot===1?Math.min(2,added)*5:0)+(slot===2?-(x.outdoor/6)-x.sights.length*3:0);
   if(gain>points){best=x;points=gain}
  }
  if(best)picked.push(best)
 }
 return picked;
}


const truceTitles={
 dovmont:'Довмонтов город',krom:'Кром',golden:'набережная',prikaz:'Приказная палата',
 tiles:'изразцы',show:'вертеп',teapause:'чай',christmaswalk:'праздничный маршрут',
 fairshort:'заглянуть на ярмарку',fairlong:'ярмарка на 2,5 часа',choosecraft:'лавка и чай',
 helga:'Helga',rublev:'«Рублёв»',fortress:'крепость',shortfort:'40 минут у крепости',
 exhibit:'выставка промыслов',blin:'«Блинная»',tic:'карта города'
};
function describeTruce(i,t){
 const names=t.sights.filter(k=>k!=='tic').map(k=>truceTitles[k]||titleOf(k));
 const line=names.join(' · ');
 const labels=[];
 if(i===2){
  const home=t.rows.find(x=>x.key==='home'||x.key==='homeearly');
  labels.push('Домой в '+api.clock(home.start));
  if(t.route==='home')labels.push('без Изборска');
 }else{
  if(i===0&&t.ids.includes('slowarrival'))labels.push('Долгий обед');
  if(i===1&&t.ids.includes('breakfast'))labels.push('Старт в '+api.clock(t.rows[0].start));
  if(t.outdoor)labels.push('на улице ≈ '+t.outdoor+' мин');
  if(i===0&&t.ids.includes('show'))labels.push('начало в 16:00');
 }
 const meta=labels.join(' · ');
 return [line.charAt(0).toUpperCase()+line.slice(1),meta.charAt(0).toUpperCase()+meta.slice(1)]
}
function truceCard(i,t,n,edit){
 const key=t.key,chosen=decision.applied===key,ok=truceReady(i,key);
 const [title,detail]=describeTruce(i,t);
 const mine=truceAnswer(me,i,key),talk=decision.talk===key;
 const submitted=people.map(p=>{
  const x=truceAnswer(p,i,key);
  return x.vote||x.text?`<div class="truce-reply">${avatar(p)}<div><b>${names[p]}${x.vote===1?' · Нравится':x.vote===-1?' · Не подходит':''}</b>${x.text?'<p>'+api.esc(x.text)+'</p>':''}</div></div>`:''
 }).join('');
 const words=decision.drafts[key]??mine.text;
 const note=i===1&&!t.ids.some(k=>k.startsWith('fair'))?'':i===2&&t.route==='home'?'':constraintsFor(i,t.ids);
 const others=decision.ideas.filter(x=>x.key!==key);
 const brief=n===0?'Попробовать вместе':n===2&&others.every(x=>x.outdoor>t.outdoor)?'Меньше времени на улице':n===2?'Ещё одно сочетание':'Другой вариант';
 return `<details class="truce-card${ok?' truce-match':''}" data-idea="${key}" ${n===0?'open':''}>
 <summary><span><em>${brief}</em><strong>${title}</strong><small>${ok?'Обоим нравится':detail||'Посмотреть по часам'}</small></span></summary>
 <div class="truce-inside">
 <details class="truce-hours"><summary>По часам</summary>${sharedTimes(i,t.rows)}</details>
 ${note?'<p class="truce-verify">'+note+'</p>':''}
 ${submitted}
 ${edit?`<div class="truce-controls">
 <button data-truce-vote="1" aria-pressed="${mine.vote===1}">Нравится</button>
 <button data-truce-vote="-1" aria-pressed="${mine.vote===-1}">Не подходит</button>
 <button data-truce-talk aria-expanded="${talk}">Обсудить</button></div>
 ${talk?`<div class="truce-say"><label>Комментарий к варианту<textarea data-truce-note rows="2" maxlength="350" placeholder="Что оставить или изменить?">${api.esc(words)}</textarea></label>
 <button class="gilt" data-truce-send>${mine.text?'Сохранить':'Отправить'}</button>${mine.text?'<button data-truce-clear>Убрать отзыв</button>':''}</div>`:''}
 ${ok?`<button class="gilt take-truce" data-truce-apply>${chosen?'К расписанию':'Взять за основу'}</button>`:''}`:''}
 </div></details>`
}
function truceBlock(i,edit){
 const prefs=people.map(p=>trucePrefs(i,p));
 if(!truceMismatch(i,prefs))return '';
 const ideas=truceIdeas(i,prefs);
 decision.ideas=ideas;
 const hints=[...new Set(prefs.flatMap(x=>[...x.cues]))];
 const notes=prefs.map((p,j)=>p.notes.map(([k,t])=>`<p><b>${names[people[j]]} · ${api.esc(k)}</b><br>${api.esc(t)}</p>`).join('')).join('');
 const common=prefs[0].yes.filter(k=>prefs[1].yes.includes(k)).map(k=>truceTitles[k]);
 if(!edit){
  const withFeedback=ideas.filter(t=>people.some(p=>{const x=truceAnswer(p,i,t.key);return x.text||x.vote}));
  if(!withFeedback.length)return '';
  return `<details class="truce-archive"><summary>Как мы выбирали</summary>${withFeedback.map(t=>truceCard(i,t,1,false)).join('')}</details>`
 }
 const info=common.length?'Оба отметили «Хочу» — '+common.join(', ')+'. ':'';
 const explanation=ideas.length?'После двух «Нравится» вариант можно взять за основу. Время в пути и на прогулках примерное.':'Нет подходящего сочетания по времени и вашим отметкам. Соберите день вручную ниже.';
 return `<section class="truce" aria-label="А если так?">
 <h4>А если так?</h4><p>${info}${explanation}</p>
 ${notes?`<details class="truce-context"><summary>Ваши отзывы${hints.length?' · '+hints.slice(0,3).join(', '):''}</summary>${notes}</details>`:''}
 ${ideas.map((t,n)=>truceCard(i,t,n,true)).join('')}
 <small data-status role="status"></small>
 <button data-truce-manual>Собрать день вручную</button>
 </section>`
}
function truceAction(btn){
 const d=decision,i=d?.i;
 if(!d?.edit||!truceRound(i)||d.round!==truceRound(i))return;
 const el=btn.closest('[data-idea]'),key=el?.dataset.idea;
 const t=d.ideas?.find(item=>item.key===key);
 if(!t)return;
 const x=truceAnswer(me,i,key),b=btn.dataset;
 if('truceTalk' in b){
  d.talk=d.talk===key?'':key;
  paintDecision();
  if(d.talk)$('#decide [data-truce-note]')?.focus();return;
 }
 if('truceApply' in b){
  if(!truceReady(i,key))return;
  d.route=t.route;d.ids=t.ids.slice();d.applied=key;
  paintDecision();scrollToEl($('#decide .draft-list'));return;
 }
 const next={...x};
 if('truceVote' in b){
  next.vote=x.vote===+b.truceVote?0:+b.truceVote;
 }else if('truceSend' in b||'truceClear' in b){
  const area=el.querySelector('textarea');
  if(!area)return;
  next.text='truceClear' in b?'':area.value.trim().slice(0,350);
  if('truceSend' in b&&!next.text){area.setCustomValidity('Напишите, что хочется изменить.');area.reportValidity();return}
  delete d.drafts[key];d.talk='';
 }else return;
 const items=truceItems(me,i).filter(a=>a.key!==key&&d.ideas.some(t=>t.key===a.key));
 if(next.vote||next.text)items.push(next);
 mark(me,'truce.'+i,{round:d.round,items});
 paintDecision();sync();
}
// Keep expanded suggestions and an unfinished note intact across polling.
function paintDecision(){
 const box=$('#decide'),pane=$('#decision-body'),focus=document.activeElement;
 const previous=box.open&&pane.dataset.round===decision?.round&&pane.dataset.day===String(decision?.i);
 const pos=box.scrollTop;
 const states=new Map();
 if(previous)for(const el of pane.querySelectorAll('details')){
  states.set([el.closest('[data-idea]')?.dataset.idea,el.classList[0]].join('/'),el.open);
 }
 const anchor=previous&&focus?.closest('[data-idea]');
 const part=anchor&&[...anchor.querySelectorAll('button,textarea,summary')].indexOf(focus);
 const caret=anchor&&focus.tagName==='TEXTAREA'?[focus.selectionStart,focus.selectionEnd]:null;
 paintDecisionContent();
 if(!decision)return;
 pane.dataset.round=decision.round;pane.dataset.day=String(decision.i);
 if(previous){
  for(const el of pane.querySelectorAll('details')){
   const key=[el.closest('[data-idea]')?.dataset.idea,el.classList[0]].join('/');
   if(states.has(key))el.open=states.get(key);
  }
  if(anchor&&part>=0){
   const el=pane.querySelector('[data-idea="'+anchor.dataset.idea+'"]')?.querySelectorAll('button,textarea,summary')[part];
   if(el&&el.tagName===focus.tagName){el.focus({preventScroll:true});if(caret)el.setSelectionRange(...caret)}
  }
  box.scrollTop=pos;
 }
 status()
}

function showDecision(i,edit=false){
 dismiss($('#book'));dismiss($('#ride'));
 if(!both(i)||!stable(i)){openDay(i);return}
 const existing=planFor(i),route=existing?.route||choice(me,i)||choice(other(),i)||api.data.days[i].default;
 decision={i,route,round:truceRound(i),drafts:{},edit:!existing||edit,ids:existing?.ids.slice()||baseFor(i,route),snapshot:JSON.stringify(existing||null)};
 paintDecision();modal('decide');
}
function consensusLines(i){
 return people.map(p=>{
  const likes=dayPlaces[i].filter(id=>place(p,i,id).vote===1).map(titleOf);
  const no=dayPlaces[i].filter(id=>place(p,i,id).vote===-1).map(titleOf);
  const noRoutes=api.data.days[i].variants.filter(v=>feedback(p,v.id).minus).map(v=>api.esc(v.name));
  const wanted=choice(p,i);
  return `<div class="preference">${avatar(p)}<div><strong>${wanted?api.esc(variantName(i,wanted)):'Без маршрута'}</strong>${likes.length?`<p>Хочу · ${likes.join(', ')}</p>`:''}${no.length+noRoutes.length?`<p>Пропустить · ${no.concat(noRoutes).join(', ')}</p>`:''}</div></div>`
 }).join('')
}
function suggestions(i,r,ids){
 const opt=jointOptions(i,r);
 return opt.options.filter(id=>!opt.fixed.includes(id)).map(id=>{
  const yes=people.filter(p=>place(p,i,id).vote>0).map(avatar).join('');
  const no=people.filter(p=>place(p,i,id).vote<0).map(p=>names[p]).join(', ');
  return `<label class="option-row"><input type="checkbox" data-checkpoint="${id}" ${ids.includes(id)?'checked':''}><span>${titleOf(id)}${no?`<small>Пропустить · ${no}</small>`:''}</span><span class="pics">${yes}</span></label>`
 }).join('')
}
function sharedTimes(i,rows){
 return `<ol class="consensus-times">${rows.map(s=>`<li><span>${api.esc(s.time)}</span><b>${titleOf(s.id)}</b>${mapOf(s.id)}</li>`).join('')}</ol>`
}
function constraintsFor(i,ids){
 return !i&&ids.includes('show')?'На вертеп в 16:00 нужны места.':i===1&&ids.some(x=>x.startsWith('fair'))?'Время ярмарки и шествия сверьте с афишей.':i===2&&ids.includes('exhibit')?'Проверьте праздничные часы выставки.':'';
}
function paintDecisionContent(){
 if(!decision)return;
 const {i,route,ids,edit,snapshot}=decision,d=api.data.days[i],plan=planFor(i),content=$('#decision-body');
 $('#decision-date').textContent=d.date;
 if(!both(i)){content.innerHTML='<p>Выбор снова открыт. Сравнение появится после двух «Готово».</p>';return}
 if(!stable(i)){content.innerHTML='<p data-status></p><button class="gilt" data-dismiss>К маршруту</button>';status();return}
 if(decision.round!==truceRound(i)){content.innerHTML='<p>Выбор дня изменился.</p><button data-decide="'+i+'">Сравнить заново</button>';return}
 if(JSON.stringify(plan||null)!==snapshot){
  if(decision.submitted||(!decision.edit&&plan?.confirmed)){showDecision(i);$('#decide').scrollTop=0;return}
  content.innerHTML=`<p>Другой путешественник обновил план.</p><button class="gilt" data-decide="${i}">Открыть новый вариант</button>`;return
 }
 const result=jointSchedule(i,route,ids);
 const note=constraintsFor(i,ids);
 const header=edit?'Соберите общий день':plan.confirmed?'Вы согласовали день':plan.owner===me?'Ждём второго ответа':'Проверьте предложение';
 const intro=edit?`<div class="compare-both">${consensusLines(i)}</div>${truceBlock(i,true)}
 <label class="foundation">За основу<select id="route-basis">${d.variants.map(v=>`<option value="${v.id}" ${v.id===route?'selected':''}>${api.esc(v.name)}</option>`).join('')}</select></label>
 <p class="dec-note">Отметьте места для общего плана. Время пересчитается по исходным интервалам маршрута.</p>
 <div id="joint-places">${suggestions(i,route,ids)}</div>`:
 `<p class="proposer">${avatar(plan.owner)}${api.esc(variantName(i,route))}</p>${truceBlock(i,false)}`;
 const buttons=edit?`<button class="gilt" id="send-plan" ${result.blocked?'disabled':''}>Предложить план</button>${plan?`<button data-decide="${i}">Отмена</button>`:''}`:
 plan.confirmed?`<button class="gilt" data-onroad="${i}">В пути</button>`:
 `${plan.owner!==me?`<button class="gilt" id="accept-plan" ${result.blocked?'disabled':''}>Подтвердить план</button>`:''}<button data-amend="${i}">${plan.owner===me?'Изменить предложение':'Предложить другой'}</button>`;
 const explanation=edit?'После отправки второй путешественник сможет подтвердить план или предложить другой.':plan.confirmed?'В разделе «В пути» у вас одно расписание.':'Оба должны согласиться с одной версией.';
 content.innerHTML=`<h3>${header}</h3>${intro}<div class="draft-list"><h4>По часам</h4>${decision.applied?'<p class="truce-used">Вариант добавлен в черновик. Проверьте расписание и нажмите «Предложить план».</p>':''}${sharedTimes(i,result.rows)}</div>${result.warnings.map(t=>`<p class="duet-warning">${api.esc(t)}</p>`).join('')}${note?`<p class="dec-note">${note}</p>`:''}
 <p class="dec-note">${explanation}</p><div class="joint-actions">${buttons}</div>`;
}
function submitDecision(accept){
 if(!decision)return;
 const {i,route,ids,snapshot}=decision,plan=planFor(i);
 if(!both(i)||!stable(i)||snapshot!==JSON.stringify(plan||null)||jointSchedule(i,route,ids).blocked){paintDecision();return}
 if(accept&&(!plan||plan.confirmed||plan.owner===me))return;
 const val=accept?{...plan,confirmed:true}:{owner:me,route,ids:ids.slice(),confirmed:false};
 if(same(plan,val)){showDecision(i);return}
 decision.submitted=true;mark('both','plan.'+i,val);render();sync()
}
function replaceDecision(change){
 const pane=$('#decide'),y=pane.scrollTop;change();paintDecision();pane.scrollTop=y;
}
function preview(i,id){
 mode[i]='routes';api.view(i,id);scrollToEl($('#shown-'+i))
}
function selectRoute(i,id){
 if(done(me,i))return;
 const selected=choice(me,i)===id;
 if(!selected&&feedback(me,id).minus)mark(me,'comment.'+id,{...feedback(me,id),minus:false});
 mark(me,'choice.'+i,selected?'':id);
 if(!selected&&api.variant(i).id!==id)api.view(i,id);else render()
}
function review(i,id,point=false){
 const key=namespace+':draft:'+me+':'+(point?'place.'+i+'.':'')+id;
 const val=point?place(me,i,id):feedback(me,id);
 const saved=point?{text:val.text,minus:val.vote===-1}:val;
 const draft=read(key,null);
 reply={who:me,i,id,key,point};
 $('#reply-person').innerHTML=avatar(me)+names[me]+' · '+api.data.days[i].date;
 $('#reply-heading').textContent=point?eventFor(id).title:variantName(i,id);
 $('#words').maxLength=point?600:700;
 $('#words').value=(draft||saved).text;
 $('#minus').checked=(done(me,i)?saved:(draft||saved)).minus;
 $('#minus').disabled=done(me,i);
 $('#erase').hidden=!saved.text&&!saved.minus&&!draft;
 $('#erase').textContent=done(me,i)?'Убрать текст':'Удалить отзыв';
 $('#words').setCustomValidity('');modal('reply')
}
function response(){return {text:$('#words').value.trim(),minus:$('#minus').checked}}
function saveReply(clear=false){
 if(!reply)return;
 const {i,id,who,key,point}=reply;
 const val=clear?{minus:done(who,i)&&$('#minus').checked,text:''}:response();
 if(!clear&&!val.text&&!val.minus){$('#words').focus();$('#words').setCustomValidity('Напишите комментарий или закройте окно.');$('#words').reportValidity();return}
 if(point){
  const old=place(who,i,id);
  const vote=done(who,i)?old.vote:val.minus?-1:old.vote>0?1:0;
  mark(who,`place.${i}.${id}`,{vote,text:val.text});
 }else{
  if(done(who,i))val.minus=feedback(who,id).minus;
  else if(val.minus&&choice(who,i)===id)mark(who,'choice.'+i,'');
  mark(who,'comment.'+id,val);
 }
 write(key,null);dismiss($('#reply'));reply=null;render()
}
function paintRide(){
 const i=journeyDay,time=moscow(),today=time.i===i,joint=official(i),v=api.variant(i);
 const plan=joint?jointSchedule(i,joint.route,joint.ids):api.schedule(i);
 const first=today?plan.rows.findIndex(x=>time.now<x.end):0;
 const items=plan.rows.map((x,n)=>{
  const e=joint?eventFor(x.id):api.item(i,x),here=n===first;
  const label=today&&here?(time.now<x.start?'Дальше':'Сейчас'):'';
  const id=joint?x.id:realPlace(i,x.id);
  return `<li class="${here?'here':''}"><button data-read-stop="${id}"><span>${api.esc(x.time)} ${label}</span><strong>${api.esc(e.title)}</strong></button>${here?`<p>${api.esc(e.where)}</p>`:''}${mapOf(id)}</li>`
 });
 const hint=constraintsFor(i,plan.rows.map(x=>x.id));
 $('#ride-heading').textContent=api.data.days[i].date;
 $('#ride-content').innerHTML=`<div class="ride-dates">${[0,1,2].map(n=>`<button data-ride-day="${n}" aria-pressed="${n===i}">${6+n} янв.</button>`).join('')}</div>
 <p class="ride-variant">${joint?avatar('a')+avatar('b')+'Общий план':'Предпросмотр · '+api.esc(v.name)}</p>
 ${!joint?`<button class="compare" data-book>День ещё не согласован. Наш выбор</button>`:''}
 ${today&&first===-1?'<p>На сегодня всё.</p>':''}
 ${hint?`<p>${hint}</p>`:''}
 <ol class="ride-list">${items.slice(Math.max(0,first)).join('')}</ol>
 ${first>0?`<details><summary>Прошедшие остановки</summary><ol class="ride-list">${items.slice(0,first).join('')}</ol></details>`:''}`
}
function stopInfo(id){
 const e=eventFor(id);
 $('#point-title').textContent=e.title;
 $('#point-info').innerHTML=`<p>${api.esc(e.where)}</p><p>${api.esc(e.desc||'')}</p><p>${api.esc(e.practical||'')}</p>${mapOf(id)}${notes(journeyDay,id,true)}`;
 modal('point')
}

function openRide(i=undefined){
 dismiss($('#book'));
 const now=moscow();journeyDay=i??(now.i<0?api.state.day:now.i);
 const pick=preferred(journeyDay);
 if(api.state.day!==journeyDay||api.state.moods[journeyDay]!==pick)api.view(journeyDay,pick);
 paintRide();modal('ride');$('#ride').scrollTop=0
}

async function share(){
 const area=$('#invite-area'),field=area.querySelector('input'),label=area.querySelector('p');
 area.hidden=false;field.value=invite;
 try{await navigator.clipboard.writeText(invite);label.textContent='Ссылка на GitHub скопирована. Отправьте её второму путешественнику.'}
 catch{field.focus();field.select();label.textContent='Скопируйте ссылку и отправьте её второму путешественнику.'}
}
const storyKey=()=>namespace+':story-read:'+me;
function atCover(){
 if(location.hash&&!tokenHash.test(location.hash)){
  try{history.replaceState(null,'',location.pathname+location.search)}catch{}
 }
 window.scrollTo({top:0,left:0,behavior:'instant'});
}
function tellStory(){
 const girl=me==='a';
 const tale=$('#story');
 $('#tale-once').textContent='В Сочельник '+(girl?'девочке':'мальчику')+' на варежку упала звезда. В одном её лучике сияли купола, в другом шумела ярмарка.';
 $('#tale-question').textContent='— Как же нам выбрать одну дорогу на двоих? — '+(girl?'спросила девочка.':'спросил мальчик.');
 $('#tale-friend').textContent=girl?'мальчику':'девочке';
 dismiss($('#book'));dismiss($('#identify'));
 atCover();
 modal('story');
 tale.querySelector('.tale-scroll').scrollTop=0;
 $('#story-title').focus({preventScroll:true});
}
function startFromCover(){
 const tale=$('#story');
 if(!tale.open||tale.classList.contains('is-leaving'))return;
 write(storyKey(),true);
 atCover();
 const finish=()=>{
  dismiss(tale);tale.classList.remove('is-leaving');
  document.documentElement.classList.remove('visiting');
  $('.header').focus({preventScroll:true});
  atCover();
 };
 if(quiet()||!tale.animate){finish();return}
 tale.classList.add('is-leaving');
 tale.animate([{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(-8px)'}],{duration:245,easing:'ease-in'}).finished.then(finish,finish)
}
function showEntry(){
 identity();modal('identify')
}
window.connectTrip=bindings=>{
 api=bindings;
 if('IntersectionObserver' in window)new IntersectionObserver(([e])=>document.body.classList.toggle('past-cover',!e.isIntersecting)).observe($('.header'));
 $('#portraits').innerHTML=people.map(p=>'<button data-person="'+p+'">'+'<img class="greeter" src="'+(p==='a'?'hello-girl':'hello')+'.svg" width="184" height="256" alt=""><strong>'+names[p]+'</strong><small>Выбрать</small></button>').join('');
 $('#identify').addEventListener('cancel',e=>{if(!me)e.preventDefault()});
 $('#story').addEventListener('cancel',e=>{e.preventDefault();startFromCover()});
 $('#story-start').addEventListener('click',startFromCover);
 $('#reply-form').addEventListener('submit',e=>{e.preventDefault();saveReply()});
 $('#reply-form').addEventListener('input',()=>{$('#words').setCustomValidity('');if(reply)write(reply.key,response())});
 $('#reply').addEventListener('close',()=>$('#words').setCustomValidity(''));
 $('#book').addEventListener('close',()=>{$('#invite-area').hidden=true;$('#invite-area input').value=''});
 document.addEventListener('click',e=>{
  const t=e.target.closest('button,a');if(!t)return;
  const d=t.dataset;
  if(t.hasAttribute('data-dismiss')||t.hasAttribute('data-exit')){dismiss(t.closest('dialog'));return}

 if(d.person){
  if(changed()&&me&&me!==d.person){$('.join-note').textContent='Дождитесь сохранения на этом телефоне, затем смените героя.';sync();return}
  const prev=me;
  me=d.person;write(namespace+':me',me);
  if(prev!==me){
   ready=false;
   for(const key of Object.keys(rows))if(!key.startsWith('both:')&&!key.endsWith(':profile'))delete rows[key];
   for(const k of Object.keys(rows))if(k.startsWith('both:plan.'))delete rows[k];
   api.state.moods=api.data.days.map(d=>d.default);api.state.edits={};api.state.dinners=['later','later'];api.state.puppet=true;
   mode.fill('routes');
  }
  mark(me,'profile',true);restore();
  document.documentElement.classList.remove('visiting');
  tellStory();sync();return
 }
 if(!me)return;
 if('restaurant' in d){
   e.stopImmediatePropagation();const i=+d.dinnerDay;
   if(done(me,i)){api.notify('Чтобы изменить отметки, нажмите «Изменить выбор» в этом дне.');return}
   savePlace(i,d.restaurant,1);
   api.notify(place(me,i,d.restaurant).vote===1?'Ресторан отмечен в разделе «Места».':'Отметка снята.');return
  }
  if('identity' in d){dismiss($('#book'));showEntry();return}
 if('book' in d){dismiss($('#ride'));renderBook();status();modal('book');sync();return}
 if('story' in d){tellStory();return}
 if('invite' in d){share();return}
 if('way' in d){openRide();return}
 if('rideDay' in d){openRide(+d.rideDay);return}
 if('readStop' in d){stopInfo(d.readStop);return}
 if('review' in d){
  dismiss($('#book'));mode[+d.review]='routes';api.view(+d.review,d.route||preferred(+d.review));
  scrollToEl($('#planner'));return
 }
 if('topicks' in d){scrollToEl($('#planner'));return}
 if('mode' in d){switchMode(+d.index,d.mode);return}
 if('when' in d){preview(+d.index,d.when);return}
 if('pick' in d){selectRoute(+d.index,d.pick);return}
 if('note' in d){review(+d.index,d.note);return}
 if('place' in d){savePlace(+d.index,d.place,+d.opinion);return}
 if('placeText' in d){review(+d.index,d.placeText,true);return}
 if('ready' in d){readyAction(+d.ready);return}
 if('decide' in d){showDecision(+d.decide);return}
 if('truceManual' in d){scrollToEl($('#decide .foundation'));return}
 if(t.closest('[data-idea]')){truceAction(t);return}
 if('amend' in d){showDecision(+d.amend,true);return}
 if('onroad' in d){dismiss($('#decide'));openRide(+d.onroad);return}
 if(t.id==='send-plan'||t.id==='accept-plan'){submitDecision(t.id==='accept-plan');return}
 if(t.id==='rethink'){
   dismiss($('#again'));mark(me,'ready.'+reopenDay,false);render();sync();return
 }

if(t.id==='erase'){saveReply(true);return}
 });

 $('#decide').addEventListener('input',e=>{if(decision&&e.target.hasAttribute('data-truce-note')){decision.drafts[decision.talk]=e.target.value;e.target.setCustomValidity('')}});
 $('#decide').addEventListener('change',e=>{
  if(!decision||!decision.edit||e.target.matches("textarea"))return;
  const d=decision;d.applied='';
  if(e.target.id==='route-basis')replaceDecision(()=>{d.route=e.target.value;d.ids=baseFor(d.i,d.route)});
  else if(e.target.hasAttribute('data-checkpoint'))replaceDecision(()=>{d.ids=jointToggle(d.i,d.route,d.ids,e.target.dataset.checkpoint,e.target.checked)});
 });
 $('#decide').addEventListener('close',()=>{decision=null});

 applyShared();window.onScheduleSave=onSave;
 if(!location.hash||incoming){
  try{history.scrollRestoration='manual'}catch{}
  atCover()
 }
 if(me){
  restore();document.documentElement.classList.remove('visiting');
  if(!read(storyKey(),false))tellStory();
 }
 else showEntry();
 sync();
 window.addEventListener('online',sync);window.addEventListener('offline',status);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){sync();if($('#ride').open)paintRide()}});
 window.addEventListener('pageshow',e=>{if(e.persisted)sync()});
 setInterval(()=>{if(!document.hidden){sync();if($('#ride').open)paintRide()}},6500);
 if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
};
})();
