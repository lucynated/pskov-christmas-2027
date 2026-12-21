(()=>{
 'use strict';
 const hero=document.querySelector('.identity-hero'),box=hero.querySelector('.journey');
 const stage=box.querySelector('.journey-stage'),art=Array.from(stage.querySelectorAll('img'));
 const dates=Array.from(box.querySelectorAll('[data-journey-day]'));
 const mode=box.querySelector('#journey-mode'),play=box.querySelector('#journey-play'),status=box.querySelector('.journey-status');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const hover=matchMedia('(hover:hover)');
 let selected=Number(document.querySelector('.daytab[aria-selected=true]').dataset.tab);
 let current=selected,scene=null,live=false,busy=false,running=false,timer=0,touch;
 const setLabel=(button,label)=>{button.setAttribute('aria-label',label);button.title=label};
 const hint=()=>{status.textContent=live?(hover.matches&&!reduce.matches?'Наведите на пару или поверните её мышью.':'Потяните в сторону, чтобы повернуть пару.'):''};
 let spin=0,previous=0;
 function stopSpin(){cancelAnimationFrame(spin);spin=previous=0}
 function turn(now){
  if(!live||reduce.matches||running||document.hidden||!scene.inside||scene.trip){stopSpin();return}
  if(previous)scene.angle+=Math.min(64,now-previous)*Math.PI/10000;
  previous=now;scene.redraw();spin=requestAnimationFrame(turn);
 }
 stage.addEventListener('pointerenter',e=>{
  if(live&&hover.matches&&e.pointerType!=='touch'&&!spin&&!reduce.matches)spin=requestAnimationFrame(turn);
 });
 stage.addEventListener('pointerleave',stopSpin);
 stage.addEventListener('keydown',stopSpin,true);
 function draw(i){
  current=i;hero.dataset.scene=String(i);
  dates.forEach((b,n)=>{
   b.setAttribute('aria-pressed',String(n===i));
   if(n===i&&!live)art[n].removeAttribute('aria-hidden');
   else art[n].setAttribute('aria-hidden','true');
  });
  if(scene&&scene.getAttribute('day')!==String(i))scene.setAttribute('day',String(i));
 }
 function stop(){
  running=false;clearTimeout(timer);play.removeAttribute('data-playing');
  setLabel(play,live?'Пройти маршрут в 3D':'Пройти маршрут по открыткам');
 }
 function choose(i){
  stopSpin();stop();selected=i;draw(i);if(!busy)hint();
  document.dispatchEvent(new CustomEvent('pskov-select',{detail:i}));
 }
 dates.forEach((b,i)=>b.addEventListener('click',()=>choose(i)));
 document.addEventListener('pskov-day',e=>{stop();selected=e.detail;draw(selected)});
 function next(){
  clearTimeout(timer);
  if(!running)return;
  timer=setTimeout(()=>{
   if(current===2){stop();draw(selected);return}
   draw(current+1);
   if(!live||!scene.trip)next();
  },live?2300:3200);
 }
 play.addEventListener('click',()=>{
  if(busy)return;
  stopSpin();
  if(running){choose(current);return}
  running=true;play.setAttribute('data-playing','');setLabel(play,'Остановить на этом дне');
  if(live)scene.setPaused(true);
  draw(0);
  if(live){scene.trip=null;scene.day=0;scene.angle=0;scene.setPaused(false)}
  next();
 });
 // A user can swipe the illustrations, or rotate the live model using the same area.
 stage.addEventListener('pointerdown',e=>{
  stopSpin();
  if(!e.isPrimary||e.button!==0)return;
  if(running)choose(current);
  if(live)return;
  touch={x:e.clientX,y:e.clientY,id:e.pointerId};
  stage.setPointerCapture?.(e.pointerId);
 });
 stage.addEventListener('pointercancel',()=>touch=null);
 stage.addEventListener('pointerup',e=>{
  if(!touch||touch.id!==e.pointerId||live)return;
  const dx=e.clientX-touch.x,dy=e.clientY-touch.y;touch=null;
  if(Math.abs(dx)>38&&Math.abs(dx)>Math.abs(dy)*1.4)choose((current+(dx<0?1:2))%3);
 });
 stage.addEventListener('dragstart',e=>e.preventDefault());
 // Never keep a slideshow running or change the plan while a reader is elsewhere.
 const returnToDay=()=>{if(running){stop();draw(selected)}};
 if('IntersectionObserver' in window)new IntersectionObserver(([e])=>{if(!e.isIntersecting)returnToDay()}).observe(box);
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden)returnToDay();
  if(live)scene.setPaused(document.hidden);
 });
 box.addEventListener('keydown',e=>{if(e.key==='Escape'&&running)choose(current)});
 reduce.addEventListener('change',()=>{
  if(!scene)return;
  stopSpin();if(live)hint();
  scene.reduced=reduce.matches;
  if(reduce.matches){scene.trip=null;scene.day=current;scene.redraw();if(running)next()}
 });
 function showScene(on){
  stopSpin();
  busy=false;mode.removeAttribute('aria-busy');mode.disabled=false;
  live=on;box.classList.toggle('is-live',on);
  mode.setAttribute('aria-pressed',String(on));
  setLabel(mode,on?'Вернуться к открыткам':'Посмотреть путешественников в 3D');
  mode.querySelector('span').textContent=on?'2D':'3D';
  if(scene){
   scene.inert=!on;scene.setAttribute('aria-hidden',String(!on));scene.angle=0;
   scene.toggleAttribute('postcard',!on);scene.setPaused(!on||document.hidden);
  }
  draw(current);hint();stop();
 }
 function fallback(){
  showScene(false);
  status.textContent='3D недоступно. Открытки можно листать по датам.';
  mode.hidden=true;mode.style.display='none';
 }
 function prepare(){
  if(!customElements.get('pskov-journey')){fallback();return}
  scene=document.createElement('pskov-journey');scene.setAttribute('day',String(current));
  scene.inert=true;scene.setAttribute('aria-hidden','true');
  scene.addEventListener('unavailable',fallback,{once:true});
  scene.addEventListener('prepared',()=>{
   if(mode.hidden)return;
   requestAnimationFrame(()=>showScene(true));
  },{once:true});
  scene.addEventListener('arrival',next);
  stage.append(scene);
  scene.querySelector('canvas')?.addEventListener('webglcontextlost',fallback,{once:true});
 }
 mode.addEventListener('click',()=>{
  if(busy)return;
  if(running)choose(current);
  if(scene){showScene(!live);return}
  if(!window.customElements||!window.WebGL2RenderingContext||!window.ResizeObserver||!window.IntersectionObserver){fallback();return}
  // A browser can expose the interface with GPU contexts disabled.
  const gl=document.createElement('canvas').getContext('webgl2',{powerPreference:'low-power'});
  if(!gl){fallback();return}
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  busy=true;mode.disabled=true;mode.setAttribute('aria-busy','true');
  status.textContent='Готовим объёмную сцену…';
  if(customElements.get('pskov-journey')){prepare();return}
  const script=document.createElement('script');script.src='travelers.js?v=20261221-5';
  script.onload=prepare;script.onerror=()=>{busy=false;mode.disabled=false;mode.removeAttribute('aria-busy');status.textContent='Сцена не загрузилась. Нажмите 3D ещё раз.'};
  document.head.append(script);
 });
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
