(()=>{
 'use strict';
 const hero=document.querySelector('.identity-hero'),box=hero.querySelector('.journey');
 const stage=box.querySelector('.journey-stage'),medal=stage.querySelector('.keepsake'),art=Array.from(stage.querySelectorAll('.journey-cards img'));
 const dates=Array.from(box.querySelectorAll('[data-journey-day]'));
 const cards=Array.from(document.querySelectorAll('.day-card[data-open-day]'));
 const play=box.querySelector('#journey-play'),letter=box.querySelector('#journey-letter');
 const action=hero.querySelector('.hero-actions .btn');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const hover=matchMedia('(any-hover:hover)');
 let selected=Number(document.querySelector('.daytab[aria-selected=true]').dataset.tab);
 let current=selected,running=false,timer=0;
 const setLabel=(button,label)=>{button.setAttribute('aria-label',label);button.title=label};
 const emblems=['Снегурочка','Ангел','Ёлка'];
 const names=['Сочельник','Рождество','Изборск'];
 const toy=stage.querySelector('.medal-toy'),edge=stage.querySelector('.medal-edge');
 cards.forEach(card=>{const img=card.querySelector('pskov-figure img').cloneNode(false);img.alt='';img.draggable=false;toy.append(img)});
 let angle=0,raf=0,hold=0,inside=false,visible=true,drag=null,ignoreClick=false;
 const mod=(a,n=360)=>((a%n)+n)%n;
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const resetMotion=()=>{cancelAnimationFrame(raf);clearTimeout(hold);raf=hold=0};
 function paint(a){
  angle=a;
  edge.style.opacity=String(clamp(1-22*Math.abs(Math.cos(a*Math.PI/180)),0,1));
  medal.style.transform='rotateY('+a+'deg)';
  const reverse=mod(a+90)>=180;
  if(stage.getAttribute('aria-pressed')!==String(reverse)){
   stage.setAttribute('aria-pressed',String(reverse));
   stage.setAttribute('aria-label',reverse?emblems[current]+' · вернуть путешественников':'Показать символ дня · '+emblems[current]);
  }
 }
 function turnTo(target,ms,done){
  resetMotion();
  const from=angle,delta=target-from;
  if(reduce.matches||!visible||document.hidden||Math.abs(delta)<.2){paint(mod(target));done?.();return}
  const start=performance.now();
  const tick=now=>{
   const t=clamp((now-start)/ms,0,1);
   const eased=t*t*(3-2*t);
   paint(from+delta*eased);
   if(t<1)raf=requestAnimationFrame(tick);
   else{raf=0;paint(mod(target));done?.()}
  };
  raf=requestAnimationFrame(tick);
 }
 function faceFront(){
  turnTo(Math.round(angle/360)*360,Math.max(260,Math.min(820,Math.abs(mod(angle+180)-180)*5)));
 }
 function hoverTurn(){
  if(!inside||running||drag||reduce.matches||document.hidden||!visible||document.querySelector('dialog[open]'))return;
  const target=(Math.floor((angle+.2)/180)+1)*180;
  turnTo(target,1450,()=>{hold=setTimeout(hoverTurn,mod(target)===180?980:2300)});
 }
 box.addEventListener('pointerenter',e=>{
  if(e.pointerType==='touch'||!hover.matches)return;
  inside=true;
  if(!reduce.matches&&!drag&&!running){resetMotion();hold=setTimeout(hoverTurn,110)}
 });
 box.addEventListener('pointerleave',e=>{
  if(e.pointerType==='touch')return;
  inside=false;if(!drag&&!reduce.matches)faceFront()
 });
 function draw(i){
  current=i;hero.dataset.scene=String(i);
  const day=(6+i)+' января';
  const early=i===2&&hero.hasAttribute('data-early');
  stage.querySelector('.medal-day').textContent=day;
  stage.querySelector('.medal-place').textContent=early?'Домой':names[i];
  stage.setAttribute('aria-label',stage.getAttribute('aria-pressed')==='true'?emblems[i]+' · вернуть путешественников':'Показать символ дня · '+emblems[i]);
  action.textContent='План на '+day;
  letter.dataset.postcard=i;setLabel(letter,'Открытка на '+day);
  dates.forEach((b,n)=>{
   b.setAttribute('aria-pressed',String(n===i));
   if(n===i)art[n].removeAttribute('aria-hidden');else art[n].setAttribute('aria-hidden','true');
   cards[n].toggleAttribute('data-current',n===i);
  });
 }
 function stop(){
  running=false;clearTimeout(timer);play.removeAttribute('data-playing');
  setLabel(play,'Пройти маршрут по открыткам');
 }
 function choose(i){
  stop();faceFront();selected=i;draw(i);
  document.dispatchEvent(new CustomEvent('pskov-select',{detail:i}));
 }
 dates.forEach((b,i)=>b.addEventListener('click',()=>choose(i)));
 document.addEventListener('pskov-day',e=>{stop();faceFront();selected=e.detail;draw(selected)});
 document.addEventListener('pskov-mood',()=>{if(!running)draw(selected)});
 function next(){
  clearTimeout(timer);
  if(!running)return;
  timer=setTimeout(()=>{
   if(current===2){stop();draw(selected);return}
   draw(current+1);next();
  },3500);
 }
 play.addEventListener('click',()=>{
  if(running){choose(current);return}
  faceFront();running=true;play.setAttribute('data-playing','');setLabel(play,'Остановить на этом дне');
  draw(0);next();
 });
 action.addEventListener('click',()=>{if(running)choose(current)});
 letter.addEventListener('click',()=>{if(running)choose(current);faceFront()});
 // Touch motion is local to the two-sided illustration. A vertical gesture belongs to the page.
 stage.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||drag)return;
  if(running)choose(current);
  resetMotion();ignoreClick=false;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastTime:e.timeStamp,start:angle,
    gain:205/Math.max(160,medal.offsetWidth),speed:0,axis:''};
  if(e.isTrusted)stage.setPointerCapture?.(e.pointerId);
 });
 stage.addEventListener('pointermove',e=>{
  const d=drag;if(!d||d.id!==e.pointerId)return;
  const dx=e.clientX-d.x,dy=e.clientY-d.y;
  if(!d.axis&&Math.hypot(dx,dy)>5){d.axis=Math.abs(dx)>Math.abs(dy)?'x':'y';ignoreClick=true}
  if(d.axis!=='x')return;
  stage.dataset.dragging='';
  d.speed=(e.clientX-d.lastX)*d.gain/Math.max(10,e.timeStamp-d.lastTime);
  d.lastX=e.clientX;d.lastTime=e.timeStamp;
  paint(d.start+dx*d.gain);
 });
 function finishDrag(e){
  const d=drag;if(!d||e.pointerId!==d.id)return;
  drag=null;delete stage.dataset.dragging;
  if(d.axis==='x'&&e.type==='pointerup'){
   const velocity=e.timeStamp-d.lastTime<90&&!reduce.matches?clamp(d.speed*68,-54,54):0;
   const target=Math.round((angle+velocity)/180)*180;
   turnTo(target,clamp(240+Math.abs(target-angle)*2,230,670));
  }else if(d.axis||e.type!=='pointerup'){ignoreClick=true;faceFront()}
 }
 for(const evt of ['pointercancel','pointerup','lostpointercapture'])stage.addEventListener(evt,finishDrag);
 function flip(dir){
  if(running)choose(current);
  turnTo((dir>0?Math.floor((angle+1)/180)+1:Math.ceil((angle-1)/180)-1)*180,800);
 }
 stage.addEventListener('click',e=>{if(!ignoreClick||e.detail===0)flip(1);ignoreClick=false});
 stage.addEventListener('dragstart',e=>e.preventDefault());
 stage.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight','Enter',' ','Home','Escape'].includes(e.key))return;
  e.preventDefault();if(e.repeat)return;
  if(e.key==='Home'||e.key==='Escape')faceFront();else flip(e.key==='ArrowLeft'?-1:1);
 });
 function rest(){
  resetMotion();drag=null;inside=false;delete stage.dataset.dragging;paint(0);
  if(running){stop();draw(selected)}
 }
 if('IntersectionObserver' in window)new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(!visible)rest()}).observe(box);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)rest()});
 box.addEventListener('keydown',e=>{if(e.key==='Escape'&&running)choose(current)});
 reduce.addEventListener?.('change',rest);
 // A keepsake uses the same transparent artwork, ice corners and lettering as the page.
 const souvenir=document.getElementById('souvenir'),picture=document.getElementById('souvenir-preview');
 const save=document.getElementById('souvenir-download');
 let serial=0,objectURL;
 function release(){
  serial++;
  if(objectURL)URL.revokeObjectURL(objectURL);
  objectURL=null;picture.removeAttribute('src');save.removeAttribute('href');
 }
 souvenir.addEventListener('close',release);
 function corner(name){
  const image=new Image();
  image.src=getComputedStyle(hero).getPropertyValue(name).trim().replace(/^url\(["']?|["']?\)$/g,'');
  return image;
 }
 async function keepsake(i){
  if(souvenir.open)return;
  const id=++serial;
  const place=i===2&&!document.querySelector('#panel-2 [data-mood="home"][aria-pressed=true]')?'Изборск':'Псков';
  const title=['Сочельник','Рождество',place==='Изборск'?'Изборск':'Дорога домой'][i];
  const date=(6+i)+' января 2027',tone=['#3d566b','#694248','#365550'][i];
  const original=art[i];
  picture.alt=title+' · '+date+'. '+original.alt;
  picture.style.backgroundColor=tone;
  picture.src=original.src;
  save.removeAttribute('href');save.setAttribute('aria-busy','true');save.textContent='Готовим открытку…';
  if(window.PskovMotion)window.PskovMotion.openDialog(souvenir);else souvenir.showModal();
  try{
   const left=corner('--rime-left'),right=corner('--rime-right');
   await Promise.all([left.decode(),right.decode(),original.decode(),document.fonts.load('100px "ST-Bilibin"','Рождество')]);
   if(serial!==id||!souvenir.open)return;
   const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=1500;
   const ctx=canvas.getContext('2d');
   ctx.fillStyle=tone;ctx.fillRect(0,0,1200,1500);
   const light=ctx.createRadialGradient(595,570,0,595,570,1000);
   light.addColorStop(0,'#ffe5bb2d');light.addColorStop(1,'#04172435');
   ctx.fillStyle=light;ctx.fillRect(0,0,1200,1500);
   ctx.globalAlpha=.64;ctx.drawImage(left,0,1000,500,500);ctx.drawImage(right,680,0,520,520);ctx.globalAlpha=1;
   ctx.save();ctx.shadowColor='#06172877';ctx.shadowBlur=37;ctx.shadowOffsetY=18;
   const width=1050*original.naturalWidth/original.naturalHeight;
   ctx.drawImage(original,(1200-width)/2,74,width,1050);ctx.restore();
   ctx.fillStyle='#eed3a5';ctx.textAlign='center';ctx.font='46px "ST-Bilibin",Georgia,serif';
   ctx.fillText((place===title?'Псковская земля':place)+'  ·  '+date,600,1245,890);
   ctx.fillStyle='#fff5e5';ctx.font='108px "ST-Bilibin",Georgia,serif';ctx.fillText(title,600,1383,900);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
   if(serial!==id||!souvenir.open)return;
   if(!blob)throw new Error('PNG unavailable');
   objectURL=URL.createObjectURL(blob);
   picture.src=objectURL;save.href=objectURL;save.download=place+' — '+date+'.png';
  }catch{
   if(serial!==id||!souvenir.open)return;
   save.href=original.src;save.download=place+' — '+date+'.webp';
  }finally{
   if(serial===id){save.removeAttribute('aria-busy');save.textContent='Скачать открытку'}
  }
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-postcard]');if(b)keepsake(Number(b.dataset.postcard));
 });
 draw(selected);
})();
