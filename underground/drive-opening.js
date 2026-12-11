(() => {
  const section = document.getElementById('drive');
  const portrait = section.querySelector('.garage-cover');
  const poster = section.querySelector('.garage-poster');
  const eyes = section.querySelector('#openingEyes');
  const stage = section.querySelector('.drive-frame');
  const film = section.querySelector('.departure-film');
  const passFilm = section.querySelector('.parked-pass');
  const still = section.querySelector('.drive-still');
  const motionChoice = section.querySelector('.motion-choice');
  const tall = matchMedia('(max-aspect-ratio: 94/100)');
  const soundButton = section.querySelector('.departure-sound');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const reducedData = matchMedia('(prefers-reduced-data: reduce)');
  const saveData = () => reducedData.matches || navigator.connection?.saveData === true;
  const fullOpening = new URLSearchParams(location.search).get('opening') === 'full';
  const useStills = () => !fullOpening && (reduced.matches || saveData());
  const coverHash = () => ['#drive', '#garage-cover'].includes(location.hash);
  const directWork = Boolean((location.hash && !coverHash()) || new URLSearchParams(location.search).has('open'));
  const navigation = performance.getEntriesByType('navigation')[0]?.type;
  const restoring = navigation === 'back_forward' || navigation === 'reload';
  const outfitKey = 'ap-underground.look.v1';
  let updateLook = true;
  let frame = 0, deadline = 0, opening, finished = false, lastY = window.scrollY;
  let driveFrame = 0, passProgress = 0, driveProgress = 0, lastScenePosition = -1, lastAudioY = window.scrollY;
  let bridge, sceneState = 'idle', sceneVisible = false;
  let audioContext, audio, soundOn = false, soundChange = 0;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  const clamp = value => Math.max(0, Math.min(1, value));

  function soundLabel() {
    soundButton.hidden = !AudioContextClass || !section.hasAttribute('data-scroll');
    soundButton.setAttribute('aria-pressed', String(soundOn));
    soundButton.textContent = soundOn ? 'Sound on' : 'Sound off';
  }
  function mute() {
    const change = ++soundChange;
    soundOn = false;
    audio?.end();
    audio = null;
    if (audioContext) setTimeout(() => {
      if (change === soundChange) audioContext.suspend().catch(() => {});
    }, 110);
    soundLabel();
  }
  soundButton.addEventListener('click', async () => {
    if (soundOn) { mute(); return; }
    const change = ++soundChange;
    soundOn = true;
    soundLabel();
    try {
      audioContext ??= new AudioContextClass({latencyHint:'interactive'});
      const [{connectDeparture}] = await Promise.all([
        import('./garage/original/drive-sound.js'), audioContext.resume()
      ]);
      if (change === soundChange) audio = connectDeparture(audioContext, driveProgress * 1.60);
    } catch {
      if (change === soundChange) mute();
    }
  });

  function scheduleDrive() {
    if (!driveFrame) driveFrame = requestAnimationFrame(paintDrive);
  }
  function seekFilm(video) {
    if (!Number.isFinite(video.duration) || video.seeking) return;
    const position = video === passFilm ? passProgress : driveProgress;
    const time = position * Math.max(0, video.duration - 1 / 24);
    if (Math.abs(video.currentTime - time) >= 1 / 48) video.currentTime = time;
  }
  for (const video of [passFilm, film]) {
    video.addEventListener('loadedmetadata', () => seekFilm(video));
    video.addEventListener('seeked', () => seekFilm(video));
  }
  function showFilm(onPass, opacity) {
    const video = onPass ? passFilm : film;
    const previous = onPass ? film : passFilm;
    const source = 'garage/art/' + (onPass ? 'pass-' : 'departure-') + (tall.matches ? 'tall' : 'wide');
    if (video.getAttribute('src') !== source + '.mp4') {
      video.poster = source + '.webp';
      video.src = source + '.mp4';
      video.load();
    }
    seekFilm(video);
    video.style.opacity = String(opacity);
    previous.style.opacity = '0';
  }
  function prepareScene() {
    if (!bridge || sceneState !== 'idle' || /2g|3g/.test(navigator.connection?.effectiveType || '')) return;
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
    bridge?.animatePortrait(true);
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
  function paintDrive() {
    driveFrame = 0;
    const box = section.getBoundingClientRect();
    const distance = Math.max(1, section.offsetHeight - stage.offsetHeight);
    const progress = clamp(-box.top / distance);
    const active = section.hasAttribute('data-scroll');
    const visible = box.bottom > 1 && box.top < innerHeight && !document.hidden && !document.querySelector('dialog[open]');
    passProgress = clamp((progress - .07) / (.43 - .07));
    driveProgress = active ? clamp((progress - .46) / (1 - .46)) : 0;
    const onPass = progress < .46;
    const u = onPass ? passProgress - 1 : driveProgress * 1.60;
    if (audio) {
      if (!visible || !active || u <= .36) audio.park(Math.max(0, u));
      else if (lastAudioY !== window.scrollY) audio.drive(u);
    }
    lastAudioY = window.scrollY;
    if (!active || !progress) {
      showCover();
      if (!active && visible && poster.querySelector('img[src]')) showStill(progress);
      else still.hidden = true;
      return;
    }
    still.hidden = true;
    // A deep link can open the issue while the portrait is still unmounted.
    if (!visible || !poster.querySelector('img[src]') || !eyes.hidden) return;
    const dissolve = clamp(progress / .055);
    section.toggleAttribute('data-driving', !onPass);
    prepareScene();
    if (sceneState === 'ready') {
      if (!sceneVisible || u !== lastScenePosition) bridge.show(u);
      bridge.blend(dissolve);
      sceneVisible = true;
      lastScenePosition = u;
      portrait.dataset.scene = '';
      passFilm.style.opacity = '0';
      film.style.opacity = '0';
    } else {
      // Both the film and the live scene follow the same camera and scroll position.
      showFilm(onPass, dissolve);
      bridge?.animatePortrait(dissolve < 1);
    }
  }
  function syncTravel() {
    const quiet = useStills();
    section.toggleAttribute('data-stills', quiet);
    section.toggleAttribute('data-scroll', !quiet);
    motionChoice.hidden = !(reduced.matches || saveData());
    motionChoice.href = fullOpening ? './' : '?opening=full';
    motionChoice.textContent = fullOpening ? 'Use stills' : 'Play full opening';
    if (quiet && soundOn) mute();
    soundLabel();
    scheduleDrive();
  }

  function canSeePortrait() {
    if (document.querySelector('dialog[open]')) return false;
    return section.getBoundingClientRect().bottom > 1;
  }
  function selectedLook() {
    try {
      const choice = JSON.parse(localStorage.getItem(outfitKey));
      if (![0, 1, 2, 3].includes(choice?.colour)) return;
      if (choice.index === 0) return 'crew-' + choice.colour;
      if (choice.index === 1) return 'overcoat';
      if (choice.index === 2) return 'formal';
    } catch { /* The default portrait also works with storage disabled. */ }
  }
  function mountPortrait() {
    if (updateLook) {
      const image = poster.querySelector('img'), source = poster.querySelector('source');
      const look = selectedLook();
      const wide = look ? 'garage/looks/' + look + '-wide.webp' : image.dataset.src;
      if (image.getAttribute('src') !== wide) {
        source.srcset = look ? 'garage/looks/' + look + '-portrait.webp' : source.dataset.srcset;
        image.src = wide;
      }
      updateLook = false;
    }
    if (eyes.hidden && !useStills() && !portrait.hasAttribute('src')) {
      portrait.src = portrait.dataset.src + (fullOpening ? '&full-motion' : '');
    }
  }
  portrait.addEventListener('load', () => {
    const liveStage = portrait.contentDocument?.getElementById('stage');
    if (!liveStage) return;
    bridge = portrait.contentWindow.apGarageDrive;
    portrait.contentWindow.addEventListener('ap-drive-context-lost', () => {
      if (sceneVisible) bridge.cover();
      sceneState = 'failed';
      sceneVisible = false;
      delete portrait.dataset.scene;
      scheduleDrive();
    });
    scheduleDrive();
    // This photographic foreground changes from a combined person/car mask
    // to the car mask when the live figure is ready. Keep its clip composited
    // in Chromium so the full photograph cannot cover the name and plate.
    liveStage.querySelector('#foreground').style.willChange = 'clip-path';
    let revealFrame = 0;
    function present() {
      cancelAnimationFrame(revealFrame);
      if (!liveStage.classList.contains('portrait-figure-live')) {
        delete portrait.dataset.live;
        return;
      }
      // Keep the finished photograph visible until the clipped foreground
      // and lettering have painted together in the embedded portrait.
      revealFrame = requestAnimationFrame(() => {
        revealFrame = requestAnimationFrame(() => { portrait.dataset.live = ''; });
      });
    }
    new MutationObserver(present).observe(liveStage, {attributes:true, attributeFilter:['class']});
    present();
  });
  function finishIntro() {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(frame);
    clearTimeout(deadline);
    section.dataset.ready = '';
    function showPortrait() {
      eyes.hidden = true;
      if (poster.querySelector('img').hasAttribute('src') && canSeePortrait()) mountPortrait();
      scheduleDrive();
    }
    if (useStills()) showPortrait();
    else setTimeout(showPortrait, 300);
  }
  let start;
  function drawEyes(now) {
    const progress = Math.min(1, (now - start) / headlightScreenDuration);
    opening.draw(progress, false);
    if (progress === 1) finishIntro();
    else frame = requestAnimationFrame(drawEyes);
  }
  if (!directWork && !restoring) mountPortrait();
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
    if (!directWork && restoring) requestAnimationFrame(() => { if (canSeePortrait()) mountPortrait(); });
  });
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (y > 0) finishIntro();
    if (y < lastY && (updateLook || !portrait.hasAttribute('src')) && canSeePortrait()) mountPortrait();
    lastY = y;
    scheduleDrive();
  }, {passive:true});
  window.addEventListener('hashchange', () => {
    if (coverHash()) mountPortrait();
    finishIntro();
  });
  reduced.addEventListener('change', () => {
    if (useStills()) finishIntro();
    else if (poster.querySelector('img').hasAttribute('src')) mountPortrait();
    syncTravel();
  });
  reducedData.addEventListener('change', syncTravel);
  navigator.connection?.addEventListener?.('change', syncTravel);
  function resetDriveAudio() {
    lastAudioY = window.scrollY;
    audio?.park(driveProgress * 1.60);
    scheduleDrive();
  }
  window.addEventListener('resize', resetDriveAudio);
  window.addEventListener('pageshow', resetDriveAudio);
  window.addEventListener('pagehide', resetDriveAudio);
  document.addEventListener('visibilitychange', resetDriveAudio);
  syncTravel();
  section.querySelector('.opening-skip').addEventListener('click', finishIntro);

  if (useStills() || directWork || location.hash || window.scrollY > 4 || navigation === 'back_forward' || typeof createHeadlightScreen !== 'function') {
    finishIntro();
    return;
  }
  try { opening = createHeadlightScreen(); } catch { opening = null; }
  if (!opening) { finishIntro(); return; }
  opening.draw(0, false);
  // Count the four-second cue from its first picture; drawing the lamp
  // stencil can otherwise consume part of the wink on a slower device.
  start = performance.now();
  deadline = setTimeout(finishIntro, headlightScreenDuration);
  frame = requestAnimationFrame(drawEyes);
})();
