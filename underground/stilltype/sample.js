(() => {
  const $ = id => document.getElementById(id);
  const sample = $('sample'), run = $('run'), reset = $('reset');
  const film = document.querySelector('dialog'), video = film.querySelector('video');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const bars = document.querySelector('.echo');
  for (let i = 0; i < 89; i++) {
    const bar = document.createElement('i');
    const height = Math.abs(Math.sin(i * .24) * Math.cos(i * 1.193));
    bar.style.height = (3 + 86 * height ** 1.35) + '%';
    bar.style.animationDelay = (-i * .073) + 's';
    bars.append(bar);
  }

  let cleaning = 0;
  function original() {
    clearTimeout(cleaning);
    cleaning = 0;
    delete sample.dataset.step;
    $('first').textContent = 'l';
    $('state').textContent = 'As spoken';
    run.hidden = false;
    reset.hidden = true;
    run.focus({preventScroll:true});
  }

  function clean() {
    if (cleaning || run.hidden) return;
    sample.dataset.step = 'mark';
    $('state').textContent = 'Correcting…';
    cleaning = setTimeout(() => {
      sample.dataset.step = 'clean';
      $('first').textContent = 'L';
      $('state').textContent = 'At your cursor';
      reset.hidden = false;
      if (document.activeElement === run) reset.focus({preventScroll:true});
      run.hidden = true;
      cleaning = 0;
    }, reduced.matches ? 0 : 1050);
  }

  run.addEventListener('click', clean);
  reset.addEventListener('click', original);
  document.addEventListener('keydown', e => {
    if (e.key !== 'F8' || film.open || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    sample.scrollIntoView({block:'center', behavior:reduced.matches ? 'instant' : 'smooth'});
    if (!cleaning) run.hidden ? original() : clean();
  });

  for (const a of document.querySelectorAll('[data-play]')) {
    a.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      e.preventDefault();
      film.showModal();
      if (!video.getAttribute('src')) video.src = a.getAttribute('href');
      video.currentTime = 0;
      video.play().catch(() => {});
    });
  }
  $('close').addEventListener('click', () => film.close());
  film.addEventListener('close', () => video.pause());
  document.addEventListener('visibilitychange', () => { if (document.hidden) video.pause(); });
})();
