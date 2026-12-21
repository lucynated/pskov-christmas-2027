(()=>{
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),hover=matchMedia('(hover: hover)');
 const blocks=new WeakSet(),figures=new WeakSet();
 const pause=block=>block.querySelectorAll('pskov-figure').forEach(f=>f.pause?.());
 const play=block=>{if(!reduced.matches)block.querySelectorAll('pskov-figure').forEach(f=>f.play?.())};
 function prepare(){
  document.querySelectorAll('[data-figure-block]').forEach(block=>{
   if(blocks.has(block))return;blocks.add(block);
   block.addEventListener('pointerenter',e=>{if(hover.matches&&e.pointerType!=='touch')play(block)});
   block.addEventListener('pointerleave',()=>pause(block));
   block.addEventListener('focusin',()=>play(block));
   block.addEventListener('focusout',e=>{if(!block.contains(e.relatedTarget))pause(block)});
   if(hover.matches&&block.matches(':hover'))play(block);
  });
  document.querySelectorAll('pskov-figure').forEach(f=>{
   if(figures.has(f))return;figures.add(f);
   f.setAttribute('title','Наведите, чтобы вращать. На телефоне нажмите на фигурку.');
   // Selecting a still ornament opens its day when the 3D viewer cannot start.
   f.addEventListener('click',()=>{if(f.dataset.fallback)f.closest('.day-card')?.querySelector('.day-card-select')?.click()});
   const canvas=f.shadowRoot?.querySelector('canvas');
   function fallback(){
    f.pause?.();f.dataset.fallback='true';if(canvas)canvas.hidden=true;
    const poster=f.shadowRoot?.querySelector('img');if(poster)poster.hidden=false;
    f.setAttribute('role','img');f.setAttribute('aria-label',(f.getAttribute('aria-label')||'Хрустальная фигурка').replace(', поворот',''));f.removeAttribute('title');
    ['tabindex','aria-valuemin','aria-valuemax','aria-valuenow','aria-valuetext'].forEach(a=>f.removeAttribute(a));
   }
   canvas?.addEventListener('webglcontextlost',fallback);f.addEventListener('fallback',fallback);if(f.dataset.fallback)fallback();
  });
 }
 reduced.addEventListener('change',e=>{if(e.matches)document.querySelectorAll('[data-figure-block]').forEach(pause)});
 customElements.whenDefined('pskov-figure').then(()=>{prepare();new MutationObserver(rs=>{if(rs.some(r=>r.addedNodes.length))prepare()}).observe(document.getElementById('panels'),{childList:true,subtree:true})});
})();
