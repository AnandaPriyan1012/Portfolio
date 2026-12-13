(() => {
  'use strict';
  const route = document.getElementById('work');
  const garage = document.getElementById('drive');
  const liveAscent = entryParams.get('render') === 'live';
  let coveredByPanel = document.hidden || !!document.querySelector('#detail[open],#route-directory[open]');
  const stage = route.querySelector('.gallery-stage');
  const canvas = stage.querySelector('.road-world');
  const boards = [...stage.querySelectorAll('.gallery-board')];
  // The captured roadway still has eight physical windows. The unnumbered
  // gallery between the studio and the kitchen is scenery only.
  const featured = boards.filter(board => !board.hasAttribute('data-passage'));
  const anchors = boards.map(board => document.getElementById('stop-' + board.dataset.case));
  // The second desk reuses the bay's camera stop. A separate link in
  // the caption provides a stable keyboard target regardless of projection.
  const studio = stage.querySelector('.board-ac');
  const dictation = document.createElement('a');
  dictation.className = 'dictation-screen';
  dictation.href = '#stilltype';
  dictation.setAttribute('aria-label','Open Stilltype');
  dictation.tabIndex = -1;
  dictation.hidden = true;
  studio.after(dictation);
  const cinemaBoard = stage.querySelector('.board-va');
  const cinema = window.createScreeningRoom?.(cinemaBoard, document.getElementById('screen-control'));
  const seatPlayer = cinema && window.createCinemaSeatPlayer?.(cinema, requestReturn, skipSeatMove);
  const seatLayer = document.createElement('div');
  seatLayer.className = 'cinema-flight';
  stage.append(seatLayer);
  let seatFilm;
  function skipSeatMove() {
    if (!seat) return;
    seat.skip = true;
    schedule();
  }
  function prepareProjector() {
    if (!seatFilm && seatPlayer) seatFilm = window.createCinemaSeatFilm?.(seatLayer, seatPlayer.video);
    return seatFilm;
  }
  const places = window.createRoadPlaces(boards);
  const playback = window.createRoadPlayback(stage, schedule);
  const lowData = matchMedia('(prefers-reduced-data: reduce)');
  const directory = document.getElementById('route-directory');
  const indexButton = document.getElementById('route-index');
  const caption = stage.querySelector('.road-caption');
  const open = document.getElementById('route-open');
  const arrival = document.getElementById('arrival');
  const email=arrival.querySelector('a[href^="mailto:"]');
  const copy=arrival.querySelector('#copy-address');
  const status=arrival.querySelector('.copy-feedback');
  let feedbackTimer;
  if (navigator.clipboard?.writeText) {
    copy.hidden=false;
    copy.addEventListener('click',async()=>{
      clearTimeout(feedbackTimer);
      try {
        await navigator.clipboard.writeText(email.href.slice(7));
        status.textContent='Email copied';
      } catch {
        const range=document.createRange();
        range.selectNodeContents(email.firstChild);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
        status.textContent='Select copy to save the address';
      }
      feedbackTimer=setTimeout(()=>{status.textContent='';},2200);
    });
  }
  const arrivalProgress = .996;
  const flightButton = document.getElementById('cliff-replay');
  const flightLabel=flightButton.querySelector('span');
  const flightLayer = document.createElement('div');
  flightLayer.className = 'cliff-film';
  flightLayer.setAttribute('aria-hidden','true');
  arrival.before(flightLayer);
  const companion = document.getElementById('road-companion');
  const pairedWork = new Map([
    ['hinge', ['drop-007', 'Shop Drop 007']],
    ['vantara', ['vantara', 'Watch with sound']],
    ['accuflow', ['accuflow', 'AcuFlow']],
    ['community', ['community', 'Project details']],
    ['studio', ['seventeen', 'Watch Seventeen · 0:20']]
  ]);
  const folio = document.getElementById('road-folio');
  const category = document.getElementById('road-category');
  const meter = stage.querySelector('.road-meter i');
  const controls = [stage.querySelector('.road-header'),caption,meter.parentElement];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = value => Math.max(0, Math.min(1, value));
  let road, frame = 0, current = -1, stops = [], lastHash = '', staticView = false;
  let stageSize, routeBounds, visibleRoutePosition;
  let projectedFrame = '';
  let medium = '';
  const flightDuration = 3500;
  const contactDissolve = 565;
  let cliffFilm, filmSetup, filmRequest, filmStatus, flight, skipArrival = false;
  let seat = null, warming = 0, warmed = false, warmPosition;
  const seatHash = '#cinema-seat';

  function viewportSize() {
    return stageSize ??= {width:stage.clientWidth, height:stage.clientHeight || innerHeight};
  }
  let shore;
  function warmShore() {
    const file='assets/shore-'+(matchMedia('(max-aspect-ratio:87/100)').matches?'tall':'wide')+'.webp';
    if(shore?.getAttribute('src')===file)return;
    shore=new Image();
    shore.decoding='async';
    shore.fetchPriority='low';
    shore.src=file;
    shore.decode?.().catch(()=>{});
  }
  function prepareFlight(still, explicit = false, retry = false) {
    const {width,height} = viewportSize();
    const setup = (width < height * .87 ? 'tall' : 'wide') + (still ? '-still' : '-film');
    if (!retry && setup === filmSetup) return;
    filmSetup = setup;
    filmStatus = 'pending';
    cliffFilm ??= window.createCliffFilm?.(flightLayer, flightDuration / 1000);
    if (!cliffFilm) { filmStatus = 'unavailable'; return; }
    const request = cliffFilm.prepare(still,explicit || !still,retry);
    filmRequest = request;
    function settle(ready) {
      if (request !== filmRequest) return;
      filmStatus = ready ? 'ready' : 'unavailable';
      // Stagger the two decoders. The photograph has the full jump to load.
      if (!skipArrival && !still) warmShore();
      schedule();
    }
    request.then(settle, () => settle(false));
  }
  function dissolveToContact(u) {
    const t = clamp(1 - (1 - u) * flightDuration / contactDissolve);
    const mix = t * t * (3 - 2 * t);
    if (mix === flight.mix) return;
    flight.mix = mix;
    arrival.style.setProperty('--contact-mix',mix.toFixed(4));
  }
  function endFlight() {
    if (!flight) return;
    flight = null;
    skipArrival = false;
    cliffFilm?.hide();
    delete arrival.dataset.shot;
    delete arrival.dataset.reveal;
    arrival.style.removeProperty('--contact-mix');
    flightButton.hidden = true;
  }
  function paintFlight(now, still) {
    if (!flight) flight = {
      u:skipArrival || still ? 1 : 0, last:0, requestedMotion:false,
        // The Blender take starts at the exact final road pose. Keep the
        // interactive coast as the opt-in live rendering path.
        filmed:!liveAscent || medium !== 'native' || !window.APDriveRoad?.coastReady() || !window.APDriveRoad.hasCoastBudget()
    };
    if (!flight.filmed && !flight.last && !skipArrival && !still) warmShore();
    const quiet = still && !flight.requestedMotion;
    if (quiet) flight.u = 1;
    if (medium === 'native' && !window.APDriveRoad?.ready()) {
      window.APDriveRoad?.leave();
      delete stage.dataset.native;
      medium = 'recorded';
      flight.filmed = true;
      flight.last = 0;
    }
    let photoOnly = false;
    if (flight.filmed && !(skipArrival && flight.u === 1)) {
      prepareFlight(quiet,flight.requestedMotion);
      if (filmStatus === 'pending') {
        arrival.dataset.shot = 'waiting';
        flight.last = 0;
        dissolveToContact(flight.u);
        flightButton.hidden = false;
        flightLabel.textContent = flight.u === 1 ? 'Play the jump' : 'Skip cinematic';
        return;
      }
      photoOnly = !quiet && !skipArrival && (filmStatus === 'unavailable' || !cliffFilm.canPlayMotion());
      if (photoOnly) flight.u = 1;
    }
    const held = coveredByPanel || document.hidden || directory.open;
    if (!held && flight.last && flight.u < 1) {
      // One clock. Read the frame already playing, without a second
      // video-frame callback queuing an animation frame one refresh late.
      const playhead = flight.filmed ? cliffFilm?.playhead() : undefined;
      if (Number.isFinite(playhead)) flight.u = Math.max(flight.u,playhead);
      else flight.u = clamp(flight.u + Math.max(0,now-flight.last)/flightDuration);
    }
    flight.last = held ? 0 : now;
    window.APDriveRoad?.flightAudio(flight.u);
    dissolveToContact(flight.u);
    if (!flight.filmed) {
      road.position(1,0,flight.u);
      if (!window.APDriveRoad.show(road.pose(),places)) {
        window.APDriveRoad.leave();
        delete stage.dataset.native;
        medium = 'recorded';
        flight.filmed = true;
        flight.last = 0;
        schedule();
        return;
      }
    } else {
      cliffFilm?.show(flight.u, flight.u < 1 && !held ? 1 : 0, flight.u === 1);
    }
    const phase = flight.u === 1 ? 'held' : 'playing';
    const label = phase === 'playing' ? 'Skip cinematic' : photoOnly || quiet || skipArrival ? 'Play the jump' : 'Replay the jump';
    if (arrival.dataset.shot !== phase) {
      arrival.toggleAttribute('data-reveal',phase==='held' && !skipArrival && !quiet && !photoOnly);
      arrival.dataset.shot = phase;
    }
    if (flightLabel.textContent !== label) flightLabel.textContent = label;
    if (flightButton.hidden) flightButton.hidden = false;
    if (flight.u < 1 && !held) schedule();
  }
  flightButton.addEventListener('click', () => {
    if (!flight) return;
    const replaying = flight.u >= 1;
    skipArrival = !replaying && flight.filmed && filmStatus === 'pending';
    flight.requestedMotion = replaying;
    if (replaying && flight.filmed && filmSetup?.endsWith('-film') && !cliffFilm?.canPlayMotion()) {
      prepareFlight(false,true,true);
    }
    flight.u = replaying ? 0 : 1;
    flight.last = 0;
    if (replaying && flight.filmed && filmStatus === 'ready' && cliffFilm.canPlayMotion()) cliffFilm.show(0,1);
    schedule();
  });

  function enterSeat(opener, linked = false) {
    if (seat || !seatPlayer || !road || staticView || !prepareProjector()) return false;
    playback.rest();
    seat = {p:progress(), u:0, goal:1, time:0, opener, waiting:false, backing:false,
      // A deliberate visit can play the glide even with OS auto-motion
      // disabled. Keep the explicit site switch and data saver in control.
      still:limitDrive() || (linked && reduced.matches) || lowData.matches || navigator.connection?.saveData};
    const entry = seat;
    if (!linked) history.pushState({apSeat:true}, '', seatHash);
    stage.dataset.cinemaSeat = 'entering';
    // Move the projector on the user gesture, before starting the unmuted film.
    if (medium !== 'native') seatFilm.admit();
    seatPlayer.enter(linked, opener === companion);
    if (medium !== 'native') prepareSeatFilm(entry);
    schedule();
    return true;
  }
  function prepareSeatFilm(entry) {
    entry.waiting = true;
    seatFilm.prepare(Boolean(entry.still)).then(ready => {
      if (seat !== entry) return;
      entry.waiting = false;
      entry.time = 0;
      if (!ready && entry.goal === 1) {
        // The ordinary film page still has the full trailer if a capture is unavailable.
        finishSeat();
        history.replaceState(null, '', '#vantara');
        window.dispatchEvent(new HashChangeEvent('hashchange'));
        return;
      }
      schedule();
    });
  }
  function startReturn() {
    if (!seat || !seat.goal) return;
    seat.goal = 0;
    seat.skip = false;
    seat.time = 0;
    seat.waiting = false;
    stage.dataset.cinemaSeat = 'leaving';
    seatPlayer.leave();
    schedule();
  }
  function requestReturn() {
    if (!seat || seat.backing) return;
    seat.backing = true;
    startReturn();
    if (location.hash !== seatHash) return;
    if (history.state?.apSeat) history.back();
    else history.replaceState(null, '', '#stop-vantara');
  }
  function finishSeat() {
    const old = seat;
    seat = null;
    seatFilm.hide();
    seatPlayer.finish();
    projectedFrame = '';
    delete stage.dataset.cinemaSeat;
    scrollToProgress(old.p);
    old.opener.focus({preventScroll:true});
    schedule();
  }
  function paintSeat(now) {
    if (seat.waiting) return;
    const duration = seat.goal ? 2690 : 2240;
    const elapsed = seat.time ? Math.max(0, now-seat.time) : 0;
    seat.time = now;
    seat.u = seat.still || seat.skip ? seat.goal :
      clamp(seat.u + elapsed/duration*(seat.goal ? 1 : -1));
    if (medium === 'native') {
      road.position(seat.p,seat.u);
      if (!window.APDriveRoad.show(road.pose(),places)) {
        medium = 'recorded';
        window.APDriveRoad.leave();
        delete stage.dataset.native;
        seatFilm.admit();
        prepareSeatFilm(seat);
        return;
      }
    } else {
      seatFilm.show(seat.u, seat.u === seat.goal ? 0 : (seat.goal ? 1 : -1));
      // The captured camera starts from the Vantara parking mark. Blend the
      // first few frames if the visitor tapped while still approaching it.
      seatLayer.style.opacity = String(clamp(seat.u/.13));
    }
    seatPlayer.setProgress(seat.u);
    if (seat.u !== seat.goal) schedule();
    else if (!seat.goal) finishSeat();
    else if (stage.dataset.cinemaSeat !== 'seated') {
      stage.dataset.cinemaSeat = 'seated';
      seatPlayer.settle();
    }
  }

  stage.addEventListener('click', event => {
    const target = event.target.closest('a');
    if (!target || target.hash !== '#vantara' || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!enterSeat(target === cinemaBoard ? open : target)) return;
    event.preventDefault();
    event.stopPropagation();
  });

  // The dissolve takes place while the garage camera is still pinned in its doorway.
  function bounds() {
    if (routeBounds) return routeBounds;
    const {height:viewport} = viewportSize();
    const start = route.offsetTop - viewport * 1.42;
    const measured = {start, span:Math.max(1, route.offsetHeight + viewport * .42), viewport};
    if (window.ResizeObserver) routeBounds = measured;
    return measured;
  }
  function progress() {
    const {start, span} = bounds();
    return window.APTrackingShot.positionAt((scrollY - start) / span);
  }
  function stageOpacity({start, viewport}, position = scrollY) {
    return clamp((position - start) / (viewport * .4));
  }
  function scrollToProgress(value) {
    window.APDriveRoad?.resetCamera();
    const {start, span} = bounds();
    window.scrollTo({top:start + window.APTrackingShot.timeAt(value) * span, behavior:'instant'});
  }
  function loadArt(board) {
    for (const image of board.querySelectorAll('img[data-file]:not([src])')) image.src = image.dataset.file;
  }
  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(paint);
  }
  function paintNow() {
    if (frame) cancelAnimationFrame(frame);
    paint();
  }
  function useStaticView() {
    staticView = true;
    document.documentElement.classList.remove('road-enabled');
    delete stage.dataset.native;
    delete stage.dataset.loading;
    stage.removeAttribute('style');
    controls.forEach(control => control.style.removeProperty('opacity'));
    window.APDriveRoad?.leave();
    playback.release();
    boards.forEach(board => {
      if (board.hasAttribute('data-passage')) return;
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
      // The stable caption is the corresponding link in keyboard order.
      boards.forEach(board => { board.tabIndex = -1; });
      road.position(0);
      setCaption(0);
    }
    if (road) {
      const layout = bounds();
      stops = boards.map((_, index) => road.stopProgress(index));
      const offset = route.offsetTop;
      anchors.forEach((anchor, index) => {
        if (!anchor) return;
        anchor.style.top = (layout.start + window.APTrackingShot.timeAt(stops[index]) * layout.span - offset) + 'px';
        if (boards[index] === studio) document.getElementById('stop-stilltype').style.top = anchor.style.top;
      });
    }
  }
  function setCaption(index) {
    if (current === index) return;
    current = index;
    const board = boards[index];
    if (!board || board.hasAttribute('data-passage')) return;
    folio.textContent = String(featured.indexOf(board) + 1).padStart(2, '0') + ' / ' + String(featured.length).padStart(2,'0');
    category.textContent = board === studio ? 'Offline dictation for Windows' : board.dataset.kind;
    const pair = pairedWork.get(board.dataset.case);
    companion.hidden = !pair;
    companion.closest('.road-caption-inner').toggleAttribute('data-studio', board === studio);
    if (pair) {
      companion.setAttribute('href', '#' + pair[0]);
      const arrow = document.createElement('i');
      arrow.setAttribute('aria-hidden','true');
      arrow.textContent = '↗';
      companion.replaceChildren(pair[1] + ' ', arrow);
    }
    const title = board === studio ? 'Stilltype' : board.dataset.name;
    for (const link of [open,companion]) link.toggleAttribute('data-film-play', board === cinemaBoard);
    open.href = board === studio ? '#stilltype' : board.getAttribute('href');
    open.firstElementChild.textContent = title;
    open.setAttribute('aria-label', board === cinemaBoard ? 'Watch Vantara with sound' :
      board.dataset.case==='community' ? 'Enter the Vallalar 3D gallery' : 'Open ' + title);
  }
  function paint(now = performance.now()) {
    frame = 0;
    if (seat) { paintSeat(now); return; }
    const inGallery = location.hash === '#vallalar-gallery';
    // A direct visit can open the overlay before the parked window decodes.
    // Permit its one pending paint, then leave the drive completely idle.
    const waitingForWindow = inGallery && stage.hasAttribute('data-loading') &&
      document.querySelector('#vallalar-walk[open][data-phase="loading"]');
    if (staticView || (coveredByPanel && !flight && !waitingForWindow)) return;
    const layout = bounds();
    const {start, span, viewport} = layout;
    const camera = window.APDriveRoad?.cameraPosition(now,schedule) ?? scrollY;
    const fade = stageOpacity(layout,camera);
    const p = window.APTrackingShot.positionAt((camera - start) / span);
    // A cold gallery link needs only the parked frame under the window
    // film. Let the bridge finish before reserving bandwidth for driving.
    const isStill = limitDrive() || Boolean(inGallery && (!medium || waitingForWindow));
    const quietFlight = isStill && (quietRoute || location.hash !== '#finale');
    const arrived = p >= arrivalProgress;
    visibleRoutePosition = fade >= .96 ? p : undefined;
    if (flight && arrived && fade > 0 && !stage.hasAttribute('data-loading')) { paintFlight(now,quietFlight); return; }
    if (!arrived) endFlight();
    const approach = playback.capture() ? 1.35 : .5;
    if (!road && scrollY >= start - viewport * approach) prepare();
    if (!road || fade === 0) {
      playback.stopCruise();
      projectedFrame = '';
      if (!staticView) cinema?.setNearby(false, false, false);
      window.APDriveRoad?.leave();
      delete stage.dataset.native;
      medium = '';
      if (road && scrollY > start - approach*viewport && !window.APDriveRoad?.ready()) {
        playback.sizeForCapture(viewportSize().width,viewport);
        // The opaque garage still covers the road. No preview needs painting.
        if (!isStill) playback.prime();
      }
      presentStage(fade);
      return;
    }
    if (!medium) medium = window.APDriveRoad?.ready() && !isStill ? 'native' : 'recorded';
    if (medium === 'native' && (!window.APDriveRoad.ready() || isStill)) medium = 'recorded';
    if (medium === 'recorded') {
      window.APDriveRoad?.leave();
      playback.sizeForCapture(viewportSize().width,viewport);
    } else playback.release();
    const index = stops.reduce((best, stop, i) => {
      if (isStill && boards[i].hasAttribute('data-passage')) return best;
      return Math.abs(stop - p) < Math.abs(stops[best] - p) ? i : best;
    }, 0);
    let native = false;
    if (medium === 'native') {
      road.position(p);
      native = window.APDriveRoad.show(road.pose(), places);
      if (!native) {
        medium = 'recorded';
        window.APDriveRoad.leave();
        playback.sizeForCapture(viewportSize().width,viewport);
        schedule();
      }
    }
    stage.toggleAttribute('data-native',native);
    let displayed;
    if (!native) {
      const parked = arrived ? 1 : stops[index];
      displayed = playback.display(p, arrived ? boards.length : index, parked, isStill, arrived);
      if (playback.unavailable(isStill)) { useStaticView(); return; }
      // Only the real exit shot is visible while the tunnel frames decode.
      stage.toggleAttribute('data-loading', displayed === null);
    } else {
      stage.removeAttribute('data-loading');
    }
    presentStage(fade);
    // Stage the film while four stops remain, including on a live road.
    const warmFlight = native && liveAscent ? p > .85 && !window.APDriveRoad.hasCoastBudget() : p >= stops[stops.length - 4];
    const waitingAtWindow = location.hash === '#stop-community' &&
      boards[index]?.dataset.case === 'community' && Math.abs(p-stops[index]) < .0015;
    if (warmFlight && !arrived && !inGallery && !waitingAtWindow) prepareFlight(quietFlight);
    // Decode the seat flight only if the visitor stops at Vantara. Tapping
    // the wall still starts preparation immediately via enterSeat().
    const warmSeat = !native && index===1 && fade>=.96 && !warmed && !isStill;
    if (warming && (!warmSeat || warmPosition !== scrollY)) {
      clearTimeout(warming);
      warming = 0;
    }
    if (warmSeat && !warming && seatPlayer) {
      warmPosition = scrollY;
      warming = setTimeout(() => {
        warming = 0;
        if (!seat && !document.hidden && scrollY === warmPosition && current === 1) {
          warmed = true;
          prepareProjector()?.prepare(false);
        }
      }, 1680);
    }
    // A video seek can span several scroll events. Keep the hit areas and
    // Vantara screen on the actual displayed frame until a new one arrives.
    const key = native || displayed == null ? '' :
      [displayed, index, fade >= .96, isStill, arrived].join('/');
    if (!key || projectedFrame !== key) {
      if (!native) road.position(displayed ?? p,0,0,playback.capture());
      paintBoards(index, fade >= .96, isStill, arrived, native);
    }
    projectedFrame = key;
    setCaption(index);
    caption.hidden = arrived || boards[index].hasAttribute('data-passage') || (!isStill && p > stops[stops.length-1] + .045);
    arrival.hidden = !arrived;
    meter.style.transform = 'scaleX(' + p + ')';
    if (arrived) paintFlight(now,quietFlight);
  }
  function paintBoards(index, fullyVisible, isStill, arrived, native) {
    for (const [i, board] of boards.entries()) {
      if (board.hasAttribute('data-passage')) continue;
      const projector = board === cinemaBoard;
      const s = road.station(i,true,!projector);
      const visible = s.visible && s.opacity > .01 && (!isStill || i === index) && !arrived;
      const near = visible && s.focus > .23;
      // Outside the cinema these transparent anchors only need to track
      // the filmed wall while clickable. Leave the distant ones alone.
      const show = projector ? visible : near;
      if (!projector && !show && board.style.visibility === 'hidden') continue;
      if (board === studio) {
        const available = near && fullyVisible && index === i;
        if (dictation.hidden === available) dictation.hidden = !available;
        if (available) dictation.style.transform = road.dictationScreen().transform;
      }
      if (board === cinemaBoard) {
        const focused = fullyVisible && index === i && near;
        cinema?.placeScreen(visible && !native ? road.screen() : null, s, playback.progress());
        cinema?.setNearby(visible && fullyVisible && s.depth < 24 && s.depth > 3, focused, visible);
      }
      board.style.visibility = show ? 'visible' : 'hidden';
      if (board.getAttribute('aria-hidden') !== String(!near)) board.setAttribute('aria-hidden', String(!near));
      board.toggleAttribute('data-near', near);
      if (!show) continue;
      if (!board.style.width) board.style.width = s.width + 'px';
      board.style.zIndex = String(100 - Math.min(99, Math.round(s.depth)));
      board.style.opacity = String(s.opacity);
      board.style.transform = s.transform;
    }
  }
  let lastFade = -1;
  function presentStage(fade) {
    // Upload the first video surface behind the departing car. A hidden
    // decoder can be ready without its first frame ever reaching the GPU.
    const warm = fade === 0 && Boolean(playback.capture()) && (scrollY>0 || garage.dataset.phase==='rear');
    const state=warm?-2:fade;
    if (state === lastFade) return;
    lastFade = state;
    stage.style.visibility = fade > 0 || warm ? 'visible' : 'hidden';
    // Keep both surfaces opaque. Preparing the road under the garage avoids
    // allocating a new compositing surface on the first wheel or touch event.
    stage.style.opacity = fade > 0 || warm ? '1' : '0';
    stage.style.zIndex = warm ? '0' : '';
    const opacity = warm ? '1' : String(fade * fade * (3 - 2 * fade));
    for (const control of controls) control.style.opacity = opacity;
    stage.style.pointerEvents = fade >= .96 ? 'auto' : 'none';
    if (stage.inert !== (fade < .96)) stage.inert = fade < .96;
  }
  function jumpTo(index) {
    prepare();
    if (staticView) { boards[index].scrollIntoView({block:'center'}); boards[index].focus({preventScroll:true}); return; }
    scrollToProgress(stops[index]);
    paintNow();
    open.focus({preventScroll:true});
  }
  const parkedIndex = document.getElementById('parked-index');
  let indexOpener = indexButton;
  const limitMotion = document.getElementById('route-motion');
  function syncMotionSwitch() {
    limitMotion.setAttribute('aria-checked',String(limitDrive()));
    limitMotion.lastElementChild.textContent = limitDrive() ? 'On' : 'Off';
    limitMotion.disabled = !fullDrive && (lowData.matches || !!navigator.connection?.saveData);
  }
  syncMotionSwitch();
  lowData.addEventListener('change',syncMotionSwitch);
  navigator.connection?.addEventListener?.('change',syncMotionSwitch);
  limitMotion.addEventListener('click',()=>{
    const position = progress(), onRoad = position > 0;
    quietRoute = !quietRoute;
    try { sessionStorage.setItem('ap-quiet-route', quietRoute ? '1' : '0'); } catch {}
    syncMotionSwitch();
    window.dispatchEvent(new Event('ap-motion-change'));
    // The two garage modes use different scroll heights. Re-anchor the
    // current shop before the dialog returns focus to the road.
    routeBounds=null;
    if(onRoad) scrollToProgress(position);
    if (quietRoute) playback.rest();
    schedule();
  });
  function openDirectory(event) {
    indexOpener = event?.currentTarget === parkedIndex ? parkedIndex : indexButton;
    if (!directory.open) directory.showModal();
    directory.querySelector('.directory-close').focus();
    if (flight) { flight.last = 0; schedule(); }
  }
  function closeDirectory() {
    directory.close();
    indexOpener.focus({preventScroll:true});
    if (location.hash === '#project-index') history.replaceState(history.state, '', '#work');
    if (flight) { flight.last = 0; schedule(); }
  }
  function followFragment() {
    const hash = location.hash;
    if (seat) {
      if (hash !== seatHash) startReturn();
    } else if (hash === seatHash) {
      jumpTo(1);
      if (!enterSeat(open,true)) location.replace('#vantara');
    } else if (hash === '#project-index') {
      if (!staticView) { prepare(); scrollToProgress(stops[0] || 0); paintNow(); }
      openDirectory();
    } else if (hash === '#about' || hash === '#contact' || hash === '#arrival' || hash === '#finale') {
      skipArrival = hash !== '#finale';
      if (flight) { flight.u = skipArrival ? 1 : 0; flight.last = 0; }
      if (staticView) arrival.scrollIntoView();
      else { scrollToProgress(1); paintNow(); }
    } else if (hash === '#stop-stilltype' || hash === '#stop-outside-in') {
      jumpTo(boards.indexOf(studio));
    } else if (hash.startsWith('#stop-')) {
      const i = boards.findIndex(board => '#stop-' + board.dataset.case === hash);
      if (i >= 0) jumpTo(i);
    }
    lastHash = hash;
  }
  indexButton.addEventListener('click', openDirectory);
  parkedIndex.addEventListener('click', openDirectory);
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
    if (link.closest('.features')) {
      // work.js saves the camera position before opening the project.
      directory.close();
      return;
    }
    event.preventDefault();
    directory.close();
    history.replaceState(history.state, '', link.hash);
    followFragment();
    if (link.hash === '#about') email.focus({preventScroll:true});
  });
  // A visitor may select the title while the camera is still looking
  // straight down the street. Use the very same road frames up to the
  // glass. Start at what was displayed, not at an outstanding wheel target.
  function parkVallalar(pan=false,signal){
    const index=boards.findIndex(b=>b.dataset.case==='community');
    if(!pan||staticView||!road||current!==index||visibleRoutePosition===undefined){
      jumpTo(index);return;
    }
    const native=medium==='native',target=stops[index];
    const from=native?visibleRoutePosition:playback.progress();
    const {timeAt,positionAt,last}=window.APTrackingShot;
    const start=timeAt(from),end=timeAt(target);
    const gap=Math.abs(end-start)*last;
    if(!Number.isFinite(gap)||gap<.75||gap>42){scrollToProgress(target);return}
    const duration=Math.min(720,110+gap*18);
    window.APDriveRoad?.resetCamera();
    return new Promise(resolve=>{
      const first=performance.now();
      function advance(now){
        if(signal.aborted||location.hash!=='#vallalar-gallery'){resolve();return}
        const u=document.hidden?1:clamp((now-first)/duration);
        const p=positionAt(start+(end-start)*u*u*(3-2*u));
        if(native){
          road.position(p);
          window.APDriveRoad.show(road.pose(),places);
        }else playback.display(p,index,target,false);
        if(u<1){requestAnimationFrame(advance);return}
        scrollToProgress(target);
        playback.rest();resolve();
      }
      requestAnimationFrame(advance);
    });
  }
  window.APRoad = {
    parkVallalar,
    flightProgress:()=>flight?.u,
    overlayChanged(covered) {
      coveredByPanel = covered;
      if (covered) playback.rest();
      if (flight) flight.last = 0;
      schedule();
    },
    reopenDirectory(hash, fromGarage) {
      openDirectory({currentTarget:fromGarage ? parkedIndex : indexButton});
      [...directory.querySelectorAll('.features a')].find(a => a.hash === hash)?.focus({preventScroll:true});
    },
    arrivalProgress,
    primeEntrance() {
      if (medium || staticView || progress() > 0 || !playback.capture()) return;
      if (!road) prepare();
      playback.prime();
      schedule();
    },
    warmEntrance() {
      if (medium || staticView || progress() > 0) return;
      const {width,height} = viewportSize();
      playback.warmEntrance(width,height);
      cinema?.primeMask(width / height < .87 ? 'tall' : 'wide');
    },
    coversGarage:(position = scrollY) => !staticView && position > bounds().start,
    progress:() => staticView ? undefined : progress(),
    listeningAt:p => road?.listeningAt(p) ?? 'garage',
    restore(value) {
      scrollToProgress(value);
      paintNow();
      (arrival.hidden ? open : email).focus({preventScroll:true});
    }
  };
  document.documentElement.classList.add('road-enabled');
  arrival.hidden = true;
  window.addEventListener('scroll', schedule, {passive:true});
  window.addEventListener('popstate', () => { if (seat && location.hash !== seatHash) startReturn(); });
  window.addEventListener('ap-road-context-lost', schedule);
  function resize() {
    const before = stageSize;
    const position = seat?.p ?? visibleRoutePosition;
    stageSize = null;
    routeBounds = null;
    projectedFrame = '';
    if (road) {
      const {width,height} = viewportSize();
      if (before && (width !== before.width || height !== before.height) && position !== undefined) {
        scrollToProgress(position);
      }
      if (medium === 'recorded') playback.sizeForCapture(width,height);
      road.position(progress());
      prepare();
    }
    schedule();
  }
  if (window.ResizeObserver) {
    const track = new ResizeObserver(() => { routeBounds = null; schedule(); });
    track.observe(route);
    track.observe(document.getElementById('drive'));
  }
  if (window.ResizeObserver) new ResizeObserver(([entry]) => {
    const {width,height} = entry.contentRect;
    if (stageSize && (Math.abs(stageSize.width - width) > .5 || Math.abs(stageSize.height - height) > .5)) resize();
  }).observe(stage);
  // Mobile browser chrome changes innerHeight throughout a swipe. Only
  // rebuild projections when the measured scene itself has changed.
  window.addEventListener('resize', () => {
    if (window.ResizeObserver && stageSize && stage.clientWidth === stageSize.width &&
        stage.clientHeight === stageSize.height) return;
    resize();
  });
  reduced.addEventListener('change', schedule);
  lowData.addEventListener('change', schedule);
  navigator.connection?.addEventListener?.('change', schedule);
  document.addEventListener('visibilitychange', () => {
    if (seat) seat.time=0;
    if (flight) {
      flight.last=0;
      if (document.hidden && filmStatus === 'ready' && flight.filmed) cliffFilm.show(flight.u,0,flight.u === 1);
    }
    schedule();
  });
  window.addEventListener('hashchange', () => {
    if (seat || (lastHash !== location.hash && !history.state?.apListing)) followFragment();
    schedule();
  });
  window.addEventListener('pageshow', schedule);
  paint();
  if (location.hash) requestAnimationFrame(followFragment);
})();
