(() => {
  const section = document.getElementById('drive');
  const portrait = section.querySelector('.garage-cover');
  const poster = section.querySelector('.garage-poster');
  const posterImage = poster.querySelector('img');
  const posterSource = poster.querySelector('source');
  const eyes = section.querySelector('#openingEyes');
  const stage = section.querySelector('.drive-frame');
  const film = section.querySelector('.departure-film');
  const passFilm = section.querySelector('.parked-pass');
  const still = section.querySelector('.drive-still');
  const motionChoice = section.querySelector('.motion-choice');
  const tall = matchMedia('(max-aspect-ratio: 94/100)');
  const soundButton = section.querySelector('.departure-sound');
  const roadSound = document.getElementById('road-sound');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const reducedData = matchMedia('(prefers-reduced-data: reduce)');
  const saveData = () => reducedData.matches || navigator.connection?.saveData === true;
  const useStills = () => openingMode === 'stills' || (!fullDrive && (reduced.matches || saveData()));
  const coverHash = () => ['#drive', '#garage-cover'].includes(location.hash);
  const directWork = !opensDrive;
  const navigation = performance.getEntriesByType('navigation')[0]?.type;
  const resumeReading = navigation === 'back_forward';
  const outfitKey = 'ap-underground.look.v1';
  let updateLook = true, plateReady = false, plateVersion = 0;
  let phase = '', driveFrame = 0, driveProgress = 0, lastScenePosition = -1, lastAudioY = window.scrollY;
  let garageSettled = false;
  let bridge, sceneState = 'idle', sceneVisible = false, departureDecoded = false;
  let audioContext, audio, connecting, soundOn = false, soundChange = 0;
  const replay = section.querySelector('.opening-replay');
  const driveCue = section.querySelector('.drive-cue');
  const automatic = () => phase === 'eyes' || phase === 'portrait' || phase === 'pass';
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  const clamp = value => Math.max(0, Math.min(1, value));
  const exhaustFilm = window.createExhaustFilm(section.querySelector('.exhaust-film'), tall, scheduleDrive);
  let parkedRevs = 0, holdingThrottle = false;

  function soundLabel() {
    soundButton.hidden = !AudioContextClass || !section.hasAttribute('data-scroll');
    roadSound.hidden = !AudioContextClass;
    for (const control of [soundButton, roadSound]) {
      control.setAttribute('aria-pressed', String(soundOn));
      control.textContent = soundOn ? 'Sound on' : 'Sound off';
    }
  }
  // Keep a single distance coordinate on the apron and down the project road.
  // Native scrolling supplies the velocity on either side of the garage door.
  function soundDistance() {
    const span = Math.max(1, section.offsetHeight - stage.offsetHeight);
    return Math.max(0, -section.getBoundingClientRect().top / span) * 1.60;
  }
  function mute(cancelRev = true) {
    const change = ++soundChange;
    if (cancelRev) rev.cancel();
    soundOn = false;
    audio?.end();
    audio = null;
    connecting = null;
    if (audioContext) setTimeout(() => {
      if (change === soundChange && !soundOn) audioContext.suspend().catch(() => {});
    }, 110);
    soundLabel();
  }
  function ensureSound() {
    if (!AudioContextClass) return Promise.resolve(null);
    const change = soundChange;
    soundOn = true;
    soundLabel();
    try {
      audioContext ??= new AudioContextClass({latencyHint:'interactive'});
      const unlocked = audioContext.resume();
      if (audio) return unlocked.then(() => audio);
      connecting ??= Promise.all([unlocked, import('./garage/original/drive-sound.js')])
        .then(([, {connectDeparture}]) => {
          if (change !== soundChange) return null;
          audio = connectDeparture(audioContext, soundDistance());
          return audio;
        }).catch(() => { if (change === soundChange) mute(false); return null; });
      return Promise.all([unlocked, connecting]).then(([, engine]) => engine);
    } catch {
      if (change === soundChange) mute(false);
      return Promise.resolve(null);
    }
  }
  for (const control of [soundButton, roadSound]) {
    control.addEventListener('click', () => { if (soundOn) mute(); else ensureSound().catch(() => mute()); });
  }
  const rev = window.bindParkedRev(section.querySelector('.parked-rev'), {
    enableSound:ensureSound,
    exhaust(on) {
      holdingThrottle = on;
      if (on) parkedRevs++;
      if (sceneVisible) bridge.rev(on, parkedRevs >= 7);
    },
    onPop(strength) {
      if (phase !== 'rear' || window.scrollY > 1 || document.hidden) return;
      if (sceneVisible) bridge.pop(strength, parkedRevs >= 7);
      else exhaustFilm.pop(strength, parkedRevs >= 7);
    },
    onClear() {
      exhaustFilm.clear();
      if (sceneVisible) bridge.clearRev();
    }
  });

  function scheduleDrive() {
    if (!driveFrame) driveFrame = requestAnimationFrame(paintDrive);
  }
  function seekDrive() {
    if (!Number.isFinite(film.duration) || film.seeking) return;
    // One seek per distinct departure frame, even on a 120 Hz touch panel.
    const fps = 60;
    const frame = Math.round(driveProgress * Math.max(0, Math.round(film.duration * fps) - 1));
    if (Math.round(film.currentTime * fps) !== frame) film.currentTime = frame / fps;
  }
  film.addEventListener('loadedmetadata', seekDrive);
  film.addEventListener('seeked', seekDrive);
  film.addEventListener('loadeddata', () => {
    departureDecoded = true;
    scheduleDrive();
  });
  let stagedDeparture = '', departureURL = '';
  function warmDrive() {
    if (sceneState !== 'idle' || document.hidden || useStills() || saveData() ||
        !automatic() || !window.stageDriveTake || !passFilm.buffered.length ||
        !(passFilm.buffered.end(passFilm.buffered.length - 1) >= passFilm.duration - .1)) return;
    // Phones always use the filmed garage. Start filling their decoder as
    // soon as the pass is safe; keep the desktop GPU probe out of the wink.
    if (phase === 'eyes' && !matchMedia('(pointer: coarse)').matches) return;
    if (accelerated ??= hasAcceleratedGraphics()) return;
    sceneState = 'recorded';
    const file = 'garage/art/departure-' + (tall.matches ? 'tall' : 'wide') + '.mp4';
    window.stageDriveTake(file).then(url => {
      if (film.hasAttribute('src') || useStills()) return;
      stagedDeparture = file;
      departureURL = url;
      loadFilm(film,'departure');
    });
    window.APRoad?.warmEntrance();
  }
  let accelerated;
  passFilm.addEventListener('canplaythrough', warmDrive);
  passFilm.addEventListener('progress', warmDrive);
  film.addEventListener('error', () => {
    if (departureURL && film.src === departureURL && departureURL.startsWith('blob:')) {
      departureURL = stagedDeparture = '';
      loadFilm(film,'departure');
    }
  });
  function loadFilm(video, shot) {
    const source = 'garage/art/' + shot + '-' + (tall.matches ? 'tall' : 'wide');
    const src = source+'.mp4' === stagedDeparture ? departureURL : source+'.mp4';
    if (video.getAttribute('src') !== src) {
      if (video === film) departureDecoded = false;
      video.poster = source + '.webp';
      video.preload = 'auto';
      video.src = src;
      video.load();
    }
  }
  function hasAcceleratedGraphics() {
    // The first live scene upload can stall an integrated GPU for seconds.
    // On touch screens the captured camera also avoids competing with touch input.
    if (matchMedia('(pointer: coarse)').matches) return false;
    let context;
    try {
      context = document.createElement('canvas').getContext('webgl2', {
        failIfMajorPerformanceCaveat:true, antialias:false, depth:false, stencil:false
      });
      if (!context) return false;
      const info = context.getExtension('WEBGL_debug_renderer_info');
      const renderer = context.getParameter(info?.UNMASKED_RENDERER_WEBGL || context.RENDERER);
      return !/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render|intel|iris|uhd graphics|radeon\(tm\) graphics/i.test(renderer);
    } catch { return false; }
    finally { context?.getExtension('WEBGL_lose_context')?.loseContext(); }
  }
  function prepareScene() {
    if (sceneState !== 'idle' || useStills()) return;
    if (!portrait.hasAttribute('src')) {
      if (saveData() || /2g|3g/.test(navigator.connection?.effectiveType || '') || !(accelerated ??= hasAcceleratedGraphics())) {
        sceneState = 'recorded';
        return;
      }
      // The iframe owns the native garage. The opening photograph and recorded
      // camera run in the parent, so phones never build the hidden canvas scene.
      portrait.src = portrait.dataset.src + (fullDrive ? '&full-motion' : '');
      return;
    }
    if (!bridge) return;
    sceneState = 'loading';
    bridge.prepare().then(() => {
      if (sceneState === 'loading') sceneState = 'ready';
      scheduleDrive();
    }).catch(() => { sceneState = 'failed'; scheduleDrive(); });
  }
  function showCover() {
    if (sceneVisible) bridge.cover();
    sceneVisible = false;
    lastScenePosition = -1;
    bridge?.animatePortrait(false);
    delete portrait.dataset.scene;
    delete section.dataset.driving;
    passFilm.style.opacity = '0';
    film.style.opacity = '0';
  }
  const stills = [
    [.10, 'pass', 'The headlights and front quarter of the parked M4.'],
    [.30, 'profile', 'The parked M4 in profile.'],
    [.53, 'departure', 'The M4 at the garage shutter, seen from behind.'],
    [.78, 'exit', 'The M4 beyond the raised garage door.']
  ];
  function showStill(progress) {
    const shot = stills.filter(([start]) => progress >= start).pop();
    if (!shot) { still.hidden = true; return; }
    const [, file, description] = shot;
    const name = 'garage/art/' + file + '-' + (tall.matches ? 'tall' : 'wide') + '.webp';
    if (still.getAttribute('src') !== name) {
      still.alt = description;
      still.src = name;
    }
    still.hidden = false;
  }
  function nativeFrame(u, opacity) {
    const first = !sceneVisible;
    if (!sceneVisible || u !== lastScenePosition) bridge.show(u);
    if (first && u === 0 && holdingThrottle) bridge.rev(true, parkedRevs >= 7);
    bridge.blend(opacity);
    sceneVisible = true;
    lastScenePosition = u;
    portrait.dataset.scene = '';
    passFilm.style.opacity = film.style.opacity = '0';
    still.hidden = true;
  }
  // Measure the trip from a real approach draw through its next animation frame.
  // Pauses between scroll events never enter this window.
  const approachFrames = [];
  let approachSample = 0, sampledDistance = -1;
  function resetApproachFrames() {
    cancelAnimationFrame(approachSample);
    approachSample = 0;
    sampledDistance = -1;
    approachFrames.length = 0;
  }
  function hasCoastBudget() {
    if (document.hidden || saveData() || approachFrames.length < 4) return false;
    const smooth = approachFrames.filter(duration => duration <= 48).length;
    return smooth >= Math.ceil(approachFrames.length * .75) && approachFrames.at(-1) < 80;
  }
  // A wheel notch may move 100+ CSS pixels in one event. Ease only the
  // camera between those positions, keeping native touch and links immediate.
  let cameraY = scrollY, wheelUntil = 0, cameraTime = 0;
  window.addEventListener('wheel', event => {
    if (!event.ctrlKey && phase === 'rear' && !useStills() && !document.querySelector('dialog[open]') &&
        (event.deltaMode || Math.abs(event.deltaY) >= 40)) wheelUntil = performance.now()+165;
  },{passive:true});
  function resetCamera() { wheelUntil = 0; cameraY = scrollY; }
  for (const type of ['touchstart','pointerdown','keydown','resize','hashchange']) {
    window.addEventListener(type, resetCamera, {passive:true});
  }
  window.APDriveRoad = {
    resetCamera,
    cameraPosition(now,request) {
      const delta = scrollY-cameraY;
      if (now >= wheelUntil || !scrollY || Math.abs(delta) > 540 || Math.abs(delta) < 1) {
        cameraY = scrollY;
      } else {
        if (now !== cameraTime) {
          const dt = now-cameraTime;
          cameraY += delta * (1-Math.exp(-(dt > 55 || dt < 0 ? 16.67 : dt)/42));
        }
        request();
      }
      cameraTime = now;
      return cameraY;
    },
    coastReady:() => portrait.contentDocument?.documentElement.hasAttribute('data-coast-ready') === true,
    hasCoastBudget,
    ready:() => sceneState === 'ready' && Boolean(bridge?.roadFrame) && !useStills() && !saveData(),
    show(pose, places) {
      if (!this.ready()) return false;
      // The coastal scenery starts loading at 116 metres on the 157-metre route.
      const sample = !approachSample && pose.distance >= 116 && pose.distance < 157 &&
        pose.distance !== sampledDistance && !pose.seatProgress && !document.hidden && !saveData();
      const start = sample ? performance.now() : 0;
      if (!bridge.roadFrame(pose, places)) return false;
      if (sample) {
        sampledDistance = pose.distance;
        approachSample = requestAnimationFrame(() => {
          approachSample = 0;
          if (document.hidden || saveData()) return;
          approachFrames.push(performance.now() - start);
          if (approachFrames.length > 8) approachFrames.shift();
        });
      }
      if (!section.hasAttribute('data-gallery-mode')) {
        section.dataset.galleryMode = '';
        stage.inert = true;
        bridge.blend(1);
        portrait.dataset.scene = '';
        passFilm.style.opacity = film.style.opacity = '0';
        still.hidden = true;
      }
      sceneVisible = true;
      lastScenePosition = -1;
      return true;
    },
    leave() {
      if (!section.hasAttribute('data-gallery-mode')) return;
      resetApproachFrames();
      delete section.dataset.galleryMode;
      stage.inert = false;
      lastScenePosition = -1;
      scheduleDrive();
    }
  };
  function paintPass(position, opacity, manual) {
    // Let the movie decoder play the original camera move at its authored rate.
    // On devices that block video, animate the same parked camera coordinates.
    // Start the next decoder only after the current take has buffered.
    // The live GPU scene still waits until the end of the pass.
    if (sceneState === 'idle' && accelerated === undefined) warmDrive();
    if (manual || position > .80) prepareScene();
    if (!manual) {
      still.hidden = true;
      if (passFilm.readyState < 2 || passFilm.seeking) return;
      passFilm.style.opacity = String(opacity);
      if (opacity === 1) bridge?.animatePortrait(false);
    } else if (sceneState === 'ready') {
      still.hidden = true;
      nativeFrame(position - 1, opacity);
    } else if (manual === 'seek' && Number.isFinite(passFilm.duration)) {
      // Keep the last decoded camera frame visible during the next seek.
      if (passFilm.seeking || passFilm.readyState < 2) return;
      still.hidden = true;
      const at = position * (passFilm.duration - 1 / 60);
      if (Math.abs(passFilm.currentTime - at) >= 1 / 120) passFilm.currentTime = at;
      passFilm.style.opacity = String(opacity);
    } else {
      passFilm.style.opacity = '0';
      showStill(position < .32 ? .10 : position < .72 ? .30 : .53);
    }
  }
  function paintDrive(now = performance.now()) {
    driveFrame = 0;
    // Once the street fills the window, the garage stays at its exit mark.
    // Its dimensions are needed again only when the visitor scrolls back.
    const covered = window.APRoad?.coversGarage();
    if (covered && phase === 'rear' && !audio) {
      driveProgress = section.hasAttribute('data-scroll') ? 1 : 0;
      if (!garageSettled) {
        rev.setAvailable(false);
        replay.hidden = driveCue.hidden = true;
        garageSettled = true;
      }
      return;
    }
    garageSettled = false;
    const box = covered ? null : section.getBoundingClientRect();
    const camera = window.APDriveRoad.cameraPosition(now,scheduleDrive);
    const progress = covered ? 1 : clamp((camera-scrollY-box.top) / Math.max(1, section.offsetHeight - stage.offsetHeight));
    const active = section.hasAttribute('data-scroll');
    const visible = !covered && canSeePortrait(box, false);
    driveProgress = phase === 'rear' && active ? progress : 0;
    const u = driveProgress * 1.60;
    const parked = phase === 'rear' && active && visible && window.scrollY <= 1;
    rev.setAvailable(parked);
    replay.hidden = !parked;
    driveCue.hidden = !parked;
    if (audio) {
      const road = window.APRoad;
      const along = road?.progress();
      if (along > 0 && along < road.arrivalProgress && !document.hidden && !document.querySelector('dialog[open]')) {
        if (lastAudioY !== window.scrollY) audio.drive(soundDistance(), true, road.listeningAt?.(along));
      } else if (!visible || !active || u <= .48 || along >= road?.arrivalProgress) audio.park(soundDistance());
      else if (lastAudioY !== window.scrollY) audio.drive(u);
    }
    lastAudioY = window.scrollY;
    if (section.hasAttribute('data-gallery-mode') && window.APRoad?.progress() > 0) return;
    if (automatic()) return;
    if (!active) {
      showCover();
      if (visible && poster.querySelector('img[src]')) showStill(progress);
      else still.hidden = true;
      return;
    }
    still.hidden = true;
    // A deep link can open the issue while the portrait is still unmounted.
    if (!visible || !poster.querySelector('img[src]') || !eyes.hidden) return;
    section.toggleAttribute('data-driving', progress > 0);
    prepareScene();
    if (sceneState === 'ready' && !exhaustFilm.active) {
      nativeFrame(u, 1);
    } else if (u === 0 && passFilm.ended) {
      // Keep the exact final camera frame on screen while the 3D room warms up.
      passFilm.style.opacity = '1';
      film.style.opacity = '0';
    } else {
      loadFilm(film, 'departure');
      seekDrive();
      film.style.opacity = departureDecoded ? '1' : '0';
      passFilm.style.opacity = !departureDecoded && passFilm.ended ? '1' : '0';
      if (!departureDecoded && !passFilm.ended) showStill(driveProgress > .5 ? .78 : .53);
      bridge?.animatePortrait(false);
    }
  }
  function syncTravel() {
    const quiet = useStills();
    section.toggleAttribute('data-stills', quiet);
    section.toggleAttribute('data-scroll', !quiet);
    motionChoice.hidden = !(quiet || reduced.matches || saveData());
    motionChoice.href = quiet ? '?opening=full' : '?opening=stills';
    motionChoice.textContent = quiet ? 'Play full opening' : 'Use stills';
    if (quiet && soundOn) mute();
    soundLabel();
    scheduleDrive();
  }

  function canSeePortrait(box = section.getBoundingClientRect(), roadCovers = window.APRoad?.coversGarage()) {
    return box.bottom > 1 && box.top < innerHeight && !document.hidden &&
      !document.querySelector('dialog[open]') && !roadCovers;
  }
  function decodePlate() {
    const version = ++plateVersion;
    plateReady = false;
    const ready = () => {
      if (version !== plateVersion || !posterImage.naturalWidth) return;
      plateReady = true;
      if (phase === 'eyes' && !useStills()) loadFilm(passFilm, 'pass');
    };
    if (posterImage.decode) posterImage.decode().then(ready, () => {
      if (posterImage.complete) ready();
    });
    else if (posterImage.complete) ready();
  }
  function mountPortrait() {
    if (!updateLook) return;
    updateLook = false;
    const {wide,tall} = openingPortraitFiles();
    if (posterImage.getAttribute('src') === wide) return;
    posterSource.srcset = tall;
    posterImage.src = wide;
    decodePlate();
  }
  posterImage.addEventListener('load', decodePlate);
  posterImage.addEventListener('error', () => {
    ++plateVersion;
    const failed = posterImage.getAttribute('src');
    if (failed.startsWith('garage/looks/')) {
      posterSource.srcset = 'garage/original/cover-portrait.webp';
      posterImage.src = 'garage/original/cover-wide.webp';
    } else if (failed === 'garage/original/cover-wide.webp') {
      // Both photographs are unavailable. Use the opening camera's actual
      // first frame as the plate, with the same decode gate before the wink.
      posterSource.srcset = 'garage/art/pass-tall.webp';
      posterImage.src = 'garage/art/pass-wide.webp';
    } else {
      plateReady = true;
      if (automatic()) skipOpening();
    }
  });
  portrait.addEventListener('load', () => {
    const liveStage = portrait.contentDocument?.getElementById('stage');
    if (!liveStage) return;
    bridge = portrait.contentWindow.apGarageDrive;
    bridge?.animatePortrait(false);
    portrait.contentWindow.addEventListener('ap-drive-context-lost', () => {
      if (sceneVisible) bridge.cover();
      sceneState = 'failed';
      sceneVisible = false;
      window.dispatchEvent(new Event('ap-road-context-lost'));
      delete portrait.dataset.scene;
      scheduleDrive();
    });
    scheduleDrive();
  });
  const playback = createOpeningPlayback({film:passFilm, onPhase:setPhase, paintPass, portraitReady:() => plateReady});
  let wheelQuietUntil = 0, wheelTimer = 0, gatedTouch = false;
  const heldKeys = new Set();
  function setPhase(next) {
    phase = section.dataset.phase = next;
    const locked = automatic() && !useStills();
    if (locked) {
      window.addEventListener('wheel', guardWheel, {passive:false});
      window.addEventListener('touchmove', guardTouch, {passive:false});
    } else {
      releaseWheel();
      if (!gatedTouch) window.removeEventListener('touchmove', guardTouch);
    }
    if (locked && !document.documentElement.hasAttribute('data-opening-lock')) {
      history.scrollRestoration = 'manual';
      window.scrollTo(0, 0);
      document.documentElement.dataset.openingLock = '';
    } else if (!locked) {
      delete document.documentElement.dataset.openingLock;
      history.scrollRestoration = 'auto';
    }
    section.toggleAttribute('data-ready', next !== 'eyes');
    section.toggleAttribute('data-portrait-shot', (next === 'portrait' || next === 'pass') && !useStills());
    if (next === 'eyes') {
      showCover();
      still.hidden = true;
      eyes.hidden = false;
      mountPortrait();
      if (plateReady && !useStills()) loadFilm(passFilm, 'pass');
    } else if (next === 'portrait') {
      mountPortrait();
      warmDrive();
      setTimeout(() => { if (phase === 'portrait') eyes.hidden = true; }, 540);
    } else {
      eyes.hidden = true;
    }
    scheduleDrive();
  }
  function skipOpening() {
    playback.stop();
    setPhase(useStills() ? 'stills' : 'rear');
  }
  function refreshOutfit() {
    updateLook = true;
    if (poster.querySelector('img[src]') && canSeePortrait() && !document.hidden) mountPortrait();
  }
  window.addEventListener('storage', event => {
    if (event.key === outfitKey || event.key === null) refreshOutfit();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && updateLook && poster.querySelector('img[src]') && canSeePortrait()) mountPortrait();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) refreshOutfit();
    if (automatic() && !useStills()) window.scrollTo(0, 0);
    else if (!directWork && canSeePortrait()) mountPortrait();
    scheduleDrive();
  });
  window.addEventListener('scroll', () => {
    if (automatic()) {
      if (useStills() && window.scrollY > 1) skipOpening();
      else {
        if (window.scrollY !== 0) window.scrollTo(0, 0);
        return;
      }
    }
    const covered = window.APRoad?.coversGarage(window.scrollY);
    if (updateLook && !covered && canSeePortrait(undefined, false)) mountPortrait();
    if (!location.hash && !entryParams.has('open')) {
      const reading = covered && Boolean(history.state?.apReadingIssue) || section.getBoundingClientRect().bottom <= 1;
      if (reading !== Boolean(history.state?.apReadingIssue)) {
        history.replaceState({...history.state, apReadingIssue:reading}, '');
      }
    }
    if (!covered || !garageSettled || audio) scheduleDrive();
  }, {passive:true});
  // Ignore the rest of a gesture that began before the rear camera settled.
  function releaseWheel() {
    clearTimeout(wheelTimer);
    if (automatic() && !useStills()) return;
    const remaining = wheelQuietUntil - performance.now();
    if (remaining > 0) wheelTimer = setTimeout(releaseWheel, Math.ceil(remaining));
    else window.removeEventListener('wheel', guardWheel);
  }
  function guardWheel(event) {
    if (!event.deltaY || event.ctrlKey || event.metaKey || useStills()) return;
    const now = performance.now();
    if (automatic() || (phase === 'rear' && now < wheelQuietUntil)) {
      wheelQuietUntil = now + 160;
      event.preventDefault();
    }
  }
  window.addEventListener('touchstart', () => { gatedTouch = automatic() && !useStills(); }, {passive:true});
  function guardTouch(event) {
    if (gatedTouch && event.touches.length === 1) event.preventDefault();
  }
  function releaseTouch(event) {
    if (event.touches.length || !gatedTouch) return;
    gatedTouch = false;
    if (!automatic() || useStills()) window.removeEventListener('touchmove', guardTouch);
  }
  window.addEventListener('touchend', releaseTouch, {passive:true});
  window.addEventListener('touchcancel', releaseTouch, {passive:true});
  window.addEventListener('keydown', event => {
    if (!['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].includes(event.key) ||
        event.target.closest?.('button,a,input,select,textarea,[contenteditable]')) return;
    if ((automatic() && !useStills()) || (event.repeat && heldKeys.has(event.key))) {
      event.preventDefault();
      heldKeys.add(event.key);
    }
  });
  window.addEventListener('keyup', event => heldKeys.delete(event.key));
  window.addEventListener('blur', () => { heldKeys.clear(); gatedTouch = false; });
  window.addEventListener('hashchange', () => {
    if (coverHash()) playback.play(useStills());
    else if (automatic()) skipOpening();
    scheduleDrive();
  });
  function changePreference() {
    const wasQuiet = section.hasAttribute('data-stills');
    resetApproachFrames();
    syncTravel();
    if (wasQuiet === useStills()) return;
    if (useStills()) skipOpening();
    else if (phase === 'stills') {
      if (window.scrollY <= 1 && canSeePortrait()) playback.play();
      else setPhase('rear');
    }
  }
  reduced.addEventListener('change', changePreference);
  reducedData.addEventListener('change', changePreference);
  navigator.connection?.addEventListener?.('change', changePreference);
  function resetDriveState() {
    resetApproachFrames();
    lastAudioY = window.scrollY;
    audio?.park(soundDistance());
    scheduleDrive();
  }
  window.addEventListener('resize', resetDriveState);
  window.addEventListener('pagehide', resetDriveState);
  document.addEventListener('visibilitychange', resetDriveState);
  for (const skip of document.querySelectorAll('.opening-skip,.skip[href="#work"]')) {
    skip.addEventListener('click', () => { if (automatic()) skipOpening(); });
  }
  replay.addEventListener('click', () => {
    section.querySelector('.opening-skip').focus({preventScroll:true});
    playback.play(useStills());
  });
  syncTravel();
  if (!directWork && !resumeReading) playback.play(useStills());
  else {
    skipOpening();
    if (!directWork && !resumeReading && canSeePortrait()) mountPortrait();
  }
})();
