(() => {
  'use strict';
  const base = new URL('.', document.currentScript.src);

  window.createScreeningRoom = function createScreeningRoom(board, control) {
    const face = board.querySelector('.board-face');
    const poster = face.querySelector('img[data-file]');
    const facade = new Image();
    facade.className = 'screening-facade';
    facade.alt = '';
    facade.decoding = 'async';
    const screen = document.createElement('div');
    screen.className = 'screening-aperture';
    const viewport = board.closest('.road-viewport');
    const video = document.createElement('video');
    video.id = 'vantara-wall-film';
    video.playsInline = true;
    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.preload = 'none';
    video.disableRemotePlayback = true;
    video.disablePictureInPicture = true;
    video.setAttribute('aria-hidden', 'true');
    video.tabIndex = -1;
    const sign = document.createElement('span');
    sign.className = 'screening-sign';
    sign.textContent = 'Vantara';
    sign.setAttribute('aria-hidden', 'true');
    screen.append(poster, video);
    face.replaceChildren(facade, screen, sign);
    face.classList.add('screening-facade-wall');
    control?.setAttribute('aria-controls', video.id);

    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const data = matchMedia('(prefers-reduced-data: reduce)');
    const connection = navigator.connection;
    const mayAutoplay = () => openingMode !== 'stills' && (fullDrive || !motion.matches) && !data.matches && !connection?.saveData;
    const dialogOpen = () => Boolean(document.querySelector('dialog[open]:not(.cinema-seat-controls)'));
    const sampler = document.createElement('canvas');
    sampler.width = 6;
    sampler.height = 4;
    const paint = sampler.getContext('2d', {willReadFrequently:true});
    let nearby = false, focused = false, visible = false;
    let manual = null, blocked = false, attempting = false, pageAway = false;
    let seat = null;
    // The amber stairwell shot makes a short, legible loop on the passing wall.
    const previewIn = 60.5, previewOut = 63.6;
    let previewOnly = true;
    let presentation = 0, playhead = previewIn, startAt = null, sampleEnabled = Boolean(paint);
    let lastLightSample = -1000;

    function mountFacade() {
      if (!facade.hasAttribute('src')) facade.src = new URL('assets/screening-room.webp', base).href;
      if (!poster.hasAttribute('src')) poster.src = new URL(poster.dataset.file, base).href;
    }
    // A window on the pavement and the projector inside its room sit on
    // different planes. Express the projector in the window's coordinates
    // so one real video works for the filmed drive, its hit area and the 3D scene.
    function placeScreen(projection, entrance, progress) {
      if (!projection?.visible || !viewport?.dataset.layer || !entrance.visible) {
        if (screen.hasAttribute('data-filmed')) {
          screen.removeAttribute('data-filmed');
          screen.style.removeProperty('width');
          screen.style.removeProperty('transform');
          screen.style.removeProperty('mask-position');
        }
        return;
      }
      if (!screen.hasAttribute('data-filmed')) screen.setAttribute('data-filmed', '');
      screen.style.width = projection.width + 'px';
      const relative = new DOMMatrix(entrance.transform).inverse().multiply(new DOMMatrix(projection.transform));
      screen.style.transform = relative.toString();
      // The photographed foreground (including the front seats and window pillars)
      // occludes the projection in exactly the same places as the live renderer.
      // Tiles 0–150 match the 60 fps drive past Vantara. Tile 289 is
      // reserved for the stationary window in the reduced-motion view.
      const tile = viewport.dataset.layer === 'stills' ? 289 : Math.round(720 * progress);
      screen.style.maskPosition = (100 * (tile % 18) / 17) + '% ' + (100 * Math.floor(tile / 18) / 16) + '%';
    }
    function wantsFilm() {
      if (document.hidden || pageAway || dialogOpen() || blocked) return false;
      if (seat) return seat.playing && !video.ended;
      return nearby && visible && (manual === 'play' || (manual === null && mayAutoplay()));
    }
    function label() {
      if (!control) return;
      control.hidden = Boolean(seat) || !focused || !nearby || document.hidden || pageAway || dialogOpen();
      const action = wantsFilm() ? 'Pause' : 'Play';
      control.textContent = action + ' screen';
      control.setAttribute('aria-label', action + ' Vantara on the screening-room wall');
    }
    function releaseStream() {
      if (!video.hasAttribute('src')) return;
      if (startAt === null && video.currentTime > 0) playhead = video.currentTime;
      startAt = null;
      video.removeAttribute('src');
      video.load();
      screen.removeAttribute('data-projecting');
    }
    function sync() {
      label();
      if (!wantsFilm()) {
        presentation++;
        attempting = false;
        if (!video.paused) video.pause();
        if (!seat && (!nearby || !visible || document.hidden || pageAway || !mayAutoplay() && manual !== 'play')) releaseStream();
        return;
      }
      if (video.error) releaseStream();
      if (attempting || !video.paused) return;
      if (!video.hasAttribute('src')) {
        // The same texture is viewed both from the road and from the seat.
        // Account for the closer view now so taking a seat never reloads it.
        const width = Math.max(screen.getBoundingClientRect().width, innerWidth * .72);
        const pixels = width * (window.devicePixelRatio || 1);
        const file = pixels > 680 && !data.matches && !connection?.saveData
          ? 'vantara-masquerade-web-720p.mp4' : 'vantara-masquerade-480p.mp4';
        startAt = playhead;
        video.src = new URL('media/' + file, base).href;
      }
      const version = ++presentation;
      attempting = true;
      video.play().then(() => {
        if (version === presentation) attempting = false;
      }).catch(() => {
        if (version !== presentation) return;
        attempting = false;
        blocked = true;
        screen.removeAttribute('data-projecting');
        label();
        if (seat) video.dispatchEvent(new Event('seatplaybackblocked'));
      });
    }
    video.addEventListener('loadedmetadata', () => {
      if (startAt === null || !Number.isFinite(video.duration)) return;
      startAt = Math.min(startAt, Math.max(0, video.duration - .25));
      video.currentTime = startAt;
    });
    function showFrame(now, frame) {
      if (video.paused || video.seeking || video.readyState < 2 || !wantsFilm()) return;
      if (startAt !== null && (frame?.mediaTime ?? video.currentTime) < startAt - .10) {
        if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(showFrame);
        return;
      }
      startAt = null;
      screen.setAttribute('data-projecting', '');
    }
    function presentFrame() {
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(showFrame);
      else showFrame();
    }
    video.addEventListener('playing', presentFrame);
    video.addEventListener('seeked', presentFrame);
    // Sample only the projected film. Native timeupdates stop with playback.
    video.addEventListener('timeupdate', () => {
      if (previewOnly && !video.paused && !video.seeking && video.currentTime >= previewOut) {
        video.currentTime = previewIn;
      }
      if (!video.requestVideoFrameCallback && !screen.hasAttribute('data-projecting')) showFrame();
      const now = performance.now();
      // The recorded wall has baked lighting. Both live spill surfaces are
      // hidden in this mode, so avoid a synchronous video-to-CPU readback.
      if (viewport?.dataset.layer || !sampleEnabled || !nearby || motion.matches || video.paused || video.readyState < 2 ||
          now - lastLightSample < 390 || !screen.hasAttribute('data-projecting')) return;
      lastLightSample = now;
      try {
        paint.drawImage(video, 0, 0, 6, 4);
        const rgba = paint.getImageData(0, 0, 6, 4).data;
        let r = 0, g = 0, b = 0;
        for (let i = 0; i < rgba.length; i += 4) {
          r += rgba[i]; g += rgba[i + 1]; b += rgba[i + 2];
        }
        const peak = Math.max(r, g, b, 1);
        const channel = value => Math.round(42 + 183 * value / peak);
        face.style.setProperty('--projector-rgb', [r,g,b].map(channel).join(' '));
        face.style.setProperty('--spill-strength', (.07 + .26 * peak / (24 * 255)).toFixed(3));
      } catch { sampleEnabled = false; }
    });
    control?.addEventListener('click', () => {
      manual = wantsFilm() ? 'pause' : 'play';
      blocked = false;
      sync();
    });
    function preferenceChanged() {
      manual = null;
      blocked = false;
      sync();
    }
    motion.addEventListener('change', preferenceChanged);
    data.addEventListener('change', preferenceChanged);
    connection?.addEventListener('change', preferenceChanged);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pagehide', () => { pageAway = true; sync(); });
    window.addEventListener('pageshow', () => { pageAway = false; sync(); });
    const modals = new MutationObserver(sync);
    for (const dialog of document.querySelectorAll('dialog')) {
      modals.observe(dialog, {attributes:true, attributeFilter:['open']});
    }
    return {
      video,
      takeSeat(muted) {
        if (seat) return;
        previewOnly = false;
        seat = {playing:true, previousBlock:blocked};
        blocked = false;
        video.loop = false;
        video.muted = muted;
        if (video.ended) video.currentTime = 0;
        sync();
      },
      setSeatPlaying(playing) {
        if (!seat) return;
        seat.playing = playing;
        blocked = false;
        if (playing && video.ended) video.currentTime = 0;
        sync();
      },
      releaseSeat() {
        if (!seat) return;
        video.muted = true;
        video.volume = 1;
        video.loop = true;
        blocked = seat.previousBlock;
        seat = null;
        sync();
      },
      placeScreen,
      setNearby(nextNear, nextFocus = nextNear, nextVisible = nextNear) {
        if (nearby === nextNear && focused === nextFocus && visible === nextVisible) return;
        nearby = nextNear;
        focused = nextFocus;
        visible = nextVisible;
        if (visible) mountFacade();
        sync();
      }
    };
  };
})();
