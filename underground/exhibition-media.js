(() => {
  const targets = new Set(document.querySelectorAll('main [data-preview]'));
  const modal = document.getElementById('detail');
  const margin = navigator.connection?.saveData ? 0 : 330;
  const observer = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => {
        if (modal.open) return;
        for (const entry of entries) if (entry.isIntersecting) expose(entry.target);
      }, {rootMargin: margin + 'px 0px'})
    : null;

  function expose(target) {
    if (!targets.delete(target)) return;
    observer?.unobserve(target);
    for (const item of target.querySelectorAll('[data-srcset],[data-src],[data-href]')) {
      if (item.dataset.srcset) item.setAttribute('srcset', item.dataset.srcset);
      if (item.dataset.src) item.setAttribute('src', item.dataset.src);
      if (item.dataset.href) item.setAttribute('href', item.dataset.href);
    }
    target.dataset.loaded = '';
  }

  function check() {
    if (modal.open) return;
    const visible = [];
    for (const target of targets) {
      const bounds = target.getBoundingClientRect();
      if (bounds.width && bounds.bottom >= -margin && bounds.top <= innerHeight + margin) visible.push(target);
    }
    visible.forEach(expose);
  }

  for (const target of targets) observer?.observe(target);
  if (!observer) {
    window.addEventListener('scroll',check,{passive:true});
    requestAnimationFrame(check);
  }
  window.addEventListener('pageshow', event => { if (event.persisted) check(); });
  modal.addEventListener('close',() => requestAnimationFrame(check));
})();
