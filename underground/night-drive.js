(() => {
  'use strict';
  const route = document.getElementById('work');
  const stage = route.querySelector('.gallery-stage');
  const canvas = stage.querySelector('.road-world');
  const boards = [...stage.querySelectorAll('.gallery-board')];
  const anchors = [...route.querySelectorAll('.stop-anchor')];
  const directory = document.getElementById('route-directory');
  const indexButton = document.getElementById('route-index');
  const caption = stage.querySelector('.road-caption');
  const open = document.getElementById('route-open');
  const arrival = document.getElementById('arrival');
  const arrivalProgress = .959;
  const folio = document.getElementById('road-folio');
  const category = document.getElementById('road-category');
  const meter = stage.querySelector('.road-meter i');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fullOpening = new URLSearchParams(location.search).get('opening') === 'full';
  const clamp = value => Math.max(0, Math.min(1, value));
  let road, frame = 0, current = -1, stops = [], lastHash = '', staticView = false;

  // The dissolve takes place while the garage camera is still pinned in its doorway.
  function bounds() {
    const viewport = stage.clientHeight || innerHeight;
    const start = route.offsetTop - viewport * 1.42;
    return {start, span:Math.max(1, route.offsetTop + route.offsetHeight - viewport - start), viewport};
  }
  function progress() {
    const {start, span} = bounds();
    return clamp((scrollY - start) / span);
  }
  function stageOpacity({start, viewport}) {
    return clamp((scrollY - start) / (viewport * .4));
  }
  function scrollToProgress(value) {
    const {start, span} = bounds();
    window.scrollTo({top:start + clamp(value) * span, behavior:'instant'});
  }
  function loadArt(board) {
    const image = board.querySelector('img[data-file]');
    if (image && !image.hasAttribute('src')) image.src = image.dataset.file;
  }
  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(paint);
  }
  function useStaticView() {
    staticView = true;
    document.documentElement.classList.remove('road-enabled');
    boards.forEach(board => { loadArt(board); board.removeAttribute('tabindex'); });
    stage.inert = false;
    arrival.hidden = false;
    caption.hidden = true;
  }
  function prepare() {
    if (!road && !staticView) {
      road = window.createGalleryRoad?.(canvas, schedule);
      if (!road) { useStaticView(); return; }
      road.draw(0);
    }
    if (road) {
      const layout = bounds();
      stops = boards.map((_, index) => road.stopProgress(index));
      anchors.forEach((anchor, index) => {
        anchor.style.top = (layout.start + stops[index] * layout.span - route.offsetTop) + 'px';
      });
    }
  }
  function setCaption(index) {
    if (current === index) return;
    current = index;
    const board = boards[index];
    folio.textContent = String(index + 1).padStart(2, '0') + ' / 08';
    category.textContent = board.dataset.kind;
    open.href = board.getAttribute('href');
    open.firstElementChild.textContent = board.dataset.name;
    open.setAttribute('aria-label', 'Open ' + board.dataset.name);
  }
  function paint() {
    frame = 0;
    if (staticView) return;
    const layout = bounds();
    const {start, span, viewport} = layout;
    const fade = stageOpacity(layout);
    const p = clamp((scrollY - start) / span);
    stage.style.visibility = fade > 0 ? 'visible' : 'hidden';
    stage.style.opacity = String(fade * fade * (3 - 2 * fade));
    stage.style.pointerEvents = fade >= .96 ? 'auto' : 'none';
    stage.inert = fade < .96;
    if (!road && scrollY >= start - viewport * .5) prepare();
    if (!road || fade === 0) return;
    const isStill = reduced.matches && !fullOpening;
    const index = stops.reduce((best, stop, i) => Math.abs(stop - p) < Math.abs(stops[best] - p) ? i : best, 0);
    const arrived = p >= arrivalProgress;
    // In reduced motion, cuts are between parked views of the same eight hangings.
    road.draw(isStill ? (arrived ? 1 : stops[index]) : p);
    for (const [i, board] of boards.entries()) {
      const s = road.station(i);
      const visible = s.visible && s.opacity > .01 && (!isStill || i === index) && !arrived;
      const near = visible && s.focus > .23;
      board.style.visibility = visible ? 'visible' : 'hidden';
      board.setAttribute('aria-hidden', String(!near));
      board.tabIndex = -1; // The stable caption is the same link in the keyboard order.
      board.toggleAttribute('data-near', near);
      if (!visible) continue;
      loadArt(board);
      board.style.width = s.width.toFixed(2) + 'px';
      board.style.zIndex = String(100 - Math.min(99, Math.round(s.depth)));
      board.style.opacity = String(s.opacity);
      board.style.transform = 'translate3d(' + s.x.toFixed(2) + 'px,' + s.y.toFixed(2) + 'px,0) translate(-50%,-50%) perspective(' +
        Math.max(240,s.width * 3).toFixed(0) + 'px) rotateY(' + (s.side * -8) + 'deg)';
    }
    setCaption(index);
    caption.hidden = arrived;
    arrival.hidden = !arrived;
    meter.style.transform = 'scaleX(' + p + ')';
  }
  function jumpTo(index) {
    prepare();
    if (staticView) { boards[index].scrollIntoView({block:'center'}); boards[index].focus({preventScroll:true}); return; }
    scrollToProgress(stops[index]);
    paint();
    open.focus({preventScroll:true});
  }
  function openDirectory() {
    if (!directory.open) directory.showModal();
    directory.querySelector('.directory-close').focus();
  }
  function closeDirectory() {
    directory.close();
    indexButton.focus({preventScroll:true});
    if (location.hash === '#project-index') history.replaceState(history.state, '', '#work');
  }
  function followFragment() {
    const hash = location.hash;
    if (hash === '#project-index') {
      if (!staticView) { prepare(); scrollToProgress(stops[0] || 0); paint(); }
      openDirectory();
    } else if (hash === '#about' || hash === '#contact' || hash === '#arrival') {
      if (staticView) arrival.scrollIntoView();
      else { scrollToProgress(1); paint(); }
    } else if (hash.startsWith('#stop-')) {
      const i = boards.findIndex(board => '#stop-' + board.dataset.case === hash);
      if (i >= 0) jumpTo(i);
    }
    lastHash = hash;
  }
  indexButton.addEventListener('click', openDirectory);
  directory.querySelector('.directory-close').addEventListener('click', closeDirectory);
  directory.addEventListener('cancel', event => { event.preventDefault(); closeDirectory(); });
  directory.addEventListener('click', event => {
    if (event.target === directory) {
      const r = directory.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) closeDirectory();
      return;
    }
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    directory.close();
    history.replaceState(history.state, '', link.hash);
    followFragment();
    if (link.hash === '#about') arrival.querySelector('a').focus({preventScroll:true});
  });
  window.APRoad = {
    arrivalProgress,
    coversGarage:() => !staticView && stageOpacity(bounds()) >= 1,
    progress:() => staticView ? undefined : progress(),
    restore(value) {
      scrollToProgress(value);
      paint();
      (arrival.hidden ? open : arrival.querySelector('a')).focus({preventScroll:true});
    }
  };
  document.documentElement.classList.add('road-enabled');
  window.addEventListener('scroll', schedule, {passive:true});
  function resize() {
    if (road) {
      road.draw(progress());
      prepare();
    }
    schedule();
  }
  window.addEventListener('resize', resize);
  reduced.addEventListener('change', schedule);
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('hashchange', () => {
    if (lastHash !== location.hash && !history.state?.apListing) followFragment();
    schedule();
  });
  window.addEventListener('pageshow', schedule);
  paint();
  if (location.hash) requestAnimationFrame(followFragment);
})();
