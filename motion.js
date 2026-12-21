(()=>{
 'use strict';
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const active=new Map(),detailTargets=new WeakMap(),seen=new WeakSet();
 const ease='cubic-bezier(.22,.75,.25,1)';
 function stop(el){const old=active.get(el);if(old){active.delete(el);old.animation.cancel();}}
 function run(el,frames,options,finish=()=>{}){
  stop(el);
  if(reduced.matches||typeof el.animate!=='function'){finish();return;}
  const animation=el.animate(frames,{duration:300,easing:ease,...options});
  const entry={animation,finish};active.set(el,entry);
  animation.finished.then(()=>{if(active.get(el)!==entry)return;active.delete(el);finish();}).catch(()=>{});
 }
 function isOpen(el){return detailTargets.has(el)?detailTargets.get(el):el.open;}
 function details(el,open){
  if(isOpen(el)===open&&!active.has(el))return;
  const start=el.getBoundingClientRect().height;
  stop(el);detailTargets.set(el,open);
  const finish=()=>{el.open=open;el.style.overflow='';detailTargets.delete(el);};
  if(reduced.matches||typeof el.animate!=='function'||!el.isConnected){finish();return;}
  el.open=true;
  const end=open?el.scrollHeight:el.querySelector('summary').getBoundingClientRect().height;
  el.style.overflow='hidden';
  run(el,[{height:start+'px'},{height:end+'px'}],{duration:Math.min(420,230+Math.abs(end-start)*.12)},finish);
 }
 function openDialog(el){
  stop(el);if(!el.open)el.showModal();
  run(el,[{opacity:0,transform:'translateY(14px) scale(.98)'},{opacity:1,transform:'translateY(0) scale(1)'}],{duration:260});
 }
 function closeDialog(el){
  if(!el.open)return;
  run(el,[{opacity:1,transform:'translateY(0) scale(1)'},{opacity:0,transform:'translateY(8px) scale(.985)'}],{duration:180},()=>el.close());
 }
 window.PskovMotion={details,isOpen,openDialog,closeDialog};
 document.addEventListener('click',e=>{
  if(e.button!==0||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
  const summary=e.target.closest('summary');
  if(!summary||!summary.parentElement.matches('.stop details,.source-book,.telegram-note'))return;
  e.preventDefault();details(summary.parentElement,!isOpen(summary.parentElement));
 });
 document.addEventListener('cancel',e=>{
  if(e.target.matches('.site-dialog')){e.preventDefault();closeDialog(e.target);}
 },true);
 const tabs=document.querySelector('.daytabs');
 const measure=()=>{if(tabs)document.documentElement.style.setProperty('--tabs-height',Math.ceil(tabs.getBoundingClientRect().height)+'px');};
 if(tabs&&typeof ResizeObserver!=='undefined')new ResizeObserver(measure).observe(tabs);
 measure();
 const reveal=el=>{
  if(seen.has(el))return;seen.add(el);
  run(el,[{opacity:0,transform:'translateY(15px)'},{opacity:1,transform:'translateY(0)'}],{duration:440});
 };
 if(typeof IntersectionObserver!=='undefined'){
  const observer=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{if(isIntersecting){observer.unobserve(target);reveal(target);}}),{threshold:.08});
  document.querySelectorAll('.section-head,.food-card,.notes-card').forEach(el=>observer.observe(el));
 }
 document.querySelectorAll('.hero-meta,#hero-title,.hero-copy,.hero-actions').forEach((el,i)=>run(el,[{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],{duration:460,delay:i*55}));
 function finishAll(){for(const [el,entry] of [...active]){active.delete(el);entry.animation.cancel();entry.finish();}}
 reduced.addEventListener('change',e=>{if(e.matches)finishAll();});
 window.addEventListener('beforeprint',finishAll,{capture:true});
})();
