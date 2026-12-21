(()=>{
  const stage=document.querySelector('.crystal-stage');
  if(!stage)return;
  const figures=[...stage.querySelectorAll('pskov-figure')];
  const picks=[...stage.querySelectorAll('[data-figure]')];
  const spin=document.getElementById('figure-spin');
  const turn=document.getElementById('figure-turn');
  const hint=document.getElementById('figure-hint');
  const current=()=>figures.find(f=>!f.hidden);
  function sync(){
    const f=current(),unavailable=f.dataset.fallback==='true'||typeof f.play!=='function';
    spin.disabled=turn.disabled=unavailable;
    spin.textContent=f.playing?'Остановить':'Вращать';
    spin.setAttribute('aria-pressed',String(!!f.playing));
    hint.textContent=unavailable?'Хрустальная фигурка — статичное изображение':'Потяните фигурку, чтобы рассмотреть со всех сторон';
  }
  picks.forEach(b=>b.addEventListener('click',()=>{
    figures.forEach(f=>{f.pause?.();f.hidden=f.getAttribute('model')!==b.dataset.figure});
    picks.forEach(p=>p.setAttribute('aria-pressed',String(p===b)));sync();
  }));
  spin.addEventListener('click',()=>{const f=current();f.playing?f.pause?.():f.play?.();sync()});
  turn.addEventListener('click',()=>{const f=current();f.turn?.((f.angle||0)+30);sync()});
  stage.addEventListener('spinchange',sync);stage.addEventListener('fallback',sync);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  reduced.addEventListener('change',e=>{if(e.matches){figures.forEach(f=>f.pause?.());sync()}});
  customElements.whenDefined('pskov-figure').then(()=>{
    figures.forEach(f=>{
      f.setAttribute('aria-describedby','figure-hint');
      const canvas=f.shadowRoot?.querySelector('canvas');
      canvas?.addEventListener('webglcontextlost',()=>{
        f.pause();f.dataset.fallback='true';canvas.hidden=true;
        f.shadowRoot.querySelector('img').hidden=false;
        f.setAttribute('role','img');f.setAttribute('aria-label',f.getAttribute('aria-label').replace(', поворот',''));
        for(const a of ['tabindex','aria-valuemin','aria-valuemax','aria-valuenow','aria-valuetext'])f.removeAttribute(a);
        sync();
      });
    });sync();
  });
})();
