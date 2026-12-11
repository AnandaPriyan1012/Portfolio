(() => {
  'use strict';
  const route = document.getElementById('work');
  const stage = route.querySelector('.gallery-stage');
  const canvas = stage.querySelector('.road-world');
  const boards = [...stage.querySelectorAll('.gallery-board')];
  const anchors = boards.map(board => document.getElementById('stop-' + board.dataset.case));
  const cinemaBoard = stage.querySelector('.board-va');
  const cinema = window.createScreeningRoom?.(cinemaBoard, document.getElementById('screen-control'));
  const walls = window.createRoadPlaces(boards, schedule);
  const playback = window.createRoadPlayback(stage, schedule);
  const lowData = matchMedia('(prefers-reduced-data: reduce)');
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
  let medium = '';
  const requestedWalls = new Set();
  cinemaBoard.addEventListener('click', () => {
    const film = cinemaBoard.querySelector('video');
    if (film?.readyState >= 2) cinemaBoard.dataset.filmStart = Math.floor(film.currentTime);
    else delete cinemaBoard.dataset.filmStart;
  });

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
    for (const image of board.querySelectorAll('img[data-file]:not([src])')) image.src = image.dataset.file;
  }
  function prepareWall(i) {
    if (requestedWalls.has(i)) return;
    requestedWalls.add(i);
    walls.prepare(i).catch(() => { requestedWalls.delete(i); });
  }
  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(paint);
  }
  function useStaticView() {
    staticView = true;
    document.documentElement.classList.remove('road-enabled');
    delete stage.dataset.native;
    delete stage.dataset.loading;
    stage.removeAttribute('style');
    window.APDriveRoad?.leave();
    playback.release();
    boards.forEach(board => {
      loadArt(board);
      board.removeAttribute('style');
      board.removeAttribute('aria-hidden');
      board.removeAttribute('tabindex');
    });
    cinema?.setNearby(false, false, true);
    stage.inert = false;
    arrival.hidden = false;
    caption.hidden = true;
  }
  function prepare() {
    if (!road && !staticView) {
      road = window.createGalleryRoad?.(canvas, schedule);
      if (!road) { useStaticView(); return; }
      road.position(0);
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
    const isStill = (reduced.matches && !fullOpening) || lowData.matches || navigator.connection?.saveData;
    stage.style.visibility = fade > 0 ? 'visible' : 'hidden';
    stage.style.opacity = fade > 0 ? '1' : '0';
    stage.style.setProperty('--route-ui',String(fade * fade * (3 - 2 * fade)));
    stage.style.pointerEvents = fade >= .96 ? 'auto' : 'none';
    stage.inert = fade < .96;
    if (!road && scrollY >= start - viewport * .5) prepare();
    if (!road || fade === 0) {
      if (!staticView) cinema?.setNearby(false, false, false);
      window.APDriveRoad?.leave();
      delete stage.dataset.native;
      medium = '';
      if (road && scrollY > start - .45*viewport && !window.APDriveRoad?.ready()) {
        playback.sizeForCapture();
        playback.display(0,0,stops[0],isStill);
      }
      return;
    }
    if (!medium) medium = window.APDriveRoad?.ready() && !isStill ? 'native' : 'recorded';
    if (medium === 'native' && (!window.APDriveRoad.ready() || isStill)) medium = 'recorded';
    if (medium === 'recorded') {
      window.APDriveRoad?.leave();
      playback.sizeForCapture();
    } else playback.release();
    road.position(p);
    const index = stops.reduce((best, stop, i) => Math.abs(stop - p) < Math.abs(stops[best] - p) ? i : best, 0);
    const arrived = p >= arrivalProgress;
    let native = false;
    if (medium === 'native') {
      for (let i = Math.max(0,index-1); i <= Math.min(boards.length-1,index+2); i++) prepareWall(i);
      native = window.APDriveRoad.show(road.pose(), walls.places);
      if (!native) {
        medium = 'recorded';
        window.APDriveRoad.leave();
        playback.sizeForCapture();
        schedule();
      }
    }
    stage.toggleAttribute('data-native',native);
    if (!native) {
      const parked = arrived ? 1 : stops[index];
      const displayed = playback.display(p, arrived ? boards.length : index, parked, isStill);
      if (playback.unavailable(isStill)) { useStaticView(); return; }
      // Only the real exit shot is visible while the tunnel frames decode.
      stage.toggleAttribute('data-loading', displayed === null);
      if (displayed !== null) road.position(displayed);
    } else {
      stage.removeAttribute('data-loading');
    }
    for (const [i, board] of boards.entries()) {
      const s = road.station(i);
      const visible = s.visible && s.opacity > .01 && (!isStill || i === index) && !arrived;
      const near = visible && s.focus > .23;
      if (board === cinemaBoard) {
        const focused = fade >= .96 && index === i && near;
        cinema?.setNearby(visible && fade >= .96 && s.depth < 24 && s.depth > 3, focused, visible);
      }
      board.style.visibility = visible ? 'visible' : 'hidden';
      board.setAttribute('aria-hidden', String(!near));
      board.tabIndex = -1; // The stable caption is the same link in the keyboard order.
      board.toggleAttribute('data-near', near);
      if (!visible) continue;
      board.style.width = s.width.toFixed(2) + 'px';
      board.style.zIndex = String(100 - Math.min(99, Math.round(s.depth)));
      board.style.opacity = String(s.opacity);
      board.style.transform = s.transform;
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
  window.addEventListener('ap-road-context-lost', schedule);
  function resize() {
    if (road) {
      if (medium === 'recorded') playback.sizeForCapture();
      road.position(progress());
      prepare();
    }
    schedule();
  }
  window.addEventListener('resize', resize);
  reduced.addEventListener('change', schedule);
  lowData.addEventListener('change', schedule);
  navigator.connection?.addEventListener?.('change', schedule);
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('hashchange', () => {
    if (lastHash !== location.hash && !history.state?.apListing) followFragment();
    schedule();
  });
  window.addEventListener('pageshow', schedule);
  paint();
  if (location.hash) requestAnimationFrame(followFragment);
})();
