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
    const stage = board.closest('.gallery-stage');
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
    const mayAutoplay = () => (fullDrive || !motion.matches) && !data.matches && !connection?.saveData;
    const dialogOpen = () => Boolean(document.querySelector('dialog[open]:not(.cinema-seat-controls)'));
    const sampler = document.createElement('canvas');
    sampler.width = 6;
    sampler.height = 4;
    const paint = sampler.getContext('2d', {willReadFrequently:true});
    let nearby = false, focused = false, visible = false;
    let manual = null, blocked = false, attempting = false, pageAway = false;
    let seat = null;
    // Only the opening reveal (4.36–9.32s, original video packets) runs in
    // the shop window. The full cut always has an independent time origin.
    const preview = 'vantara-window.mp4';
    let presentation = 0, sampleEnabled = Boolean(paint);
    let lastLightSample = -1000;
    let releaseTimer = 0, maskImage;
    let parkedTimer = 0, passingFrame = -1;

    function primeMask(profile) {
      const src = new URL('garage/art/projector-mask-'+profile+'.webp',base).href;
      if (maskImage?.src === src) return;
      maskImage = new Image();
      maskImage.decoding = 'async';
      maskImage.fetchPriority = 'low';
      maskImage.src = src;
      maskImage.decode().catch(() => {}); // CSS requests it independently if needed.
    }

    function mountFacade() {
      if (!facade.hasAttribute('src')) facade.src = new URL('assets/screening-room.webp', base).href;
      if (!poster.hasAttribute('src')) poster.src = new URL(poster.dataset.file, base).href;
    }
    // A window on the pavement and the projector inside its room sit on
    // different planes. Express the projector in the window's coordinates
    // so one real video works for the filmed drive, its hit area and the 3D scene.
    function placeScreen(projection, entrance, progress) {
      if (!projection?.visible || !viewport?.dataset.layer || !entrance.visible) {
        passingFrame = -1;
        if (screen.hasAttribute('data-filmed')) {
          screen.removeAttribute('data-filmed');
          screen.style.removeProperty('width');
          screen.style.removeProperty('transform');
          screen.style.removeProperty('mask-position');
        }
        return;
      }
      if (!screen.hasAttribute('data-filmed')) screen.setAttribute('data-filmed', '');
      if (!screen.style.width) screen.style.width = projection.width + 'px';
      const relative = new DOMMatrix(entrance.transform).inverse().multiply(new DOMMatrix(projection.transform));
      screen.style.transform = relative.toString();
      // The photographed foreground (including the front seats and window pillars)
      // occludes the projection in exactly the same places as the live renderer.
      // Only frames 79–139 see the screen. Tile 61 is the parked view,
      // 62 is fully occluded. Each original mask is still 192 x 108.
      const frame = Math.round(720 * progress);
      passingFrame = viewport.dataset.layer === 'film' && frame >= 79 && frame <= 139 ? frame : -1;
      const tile = viewport.dataset.layer === 'stills' ? 61 :
        frame >= 79 && frame <= 139 ? frame-79 : 62;
      screen.style.maskPosition = (100 * (tile % 8) / 7) + '% ' + (100 * Math.floor(tile / 8) / 7) + '%';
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
      ++presentation;
      attempting = false;
      video.removeAttribute('src');
      video.load();
      screen.removeAttribute('data-projecting');
    }
    function sync() {
      clearTimeout(releaseTimer);
      label();
      if (!wantsFilm()) {
        presentation++;
        attempting = false;
        if (!video.paused) video.pause();
        if (!seat && (document.hidden || pageAway || !mayAutoplay() && manual !== 'play')) releaseStream();
        else if (!seat && (!nearby || !visible) && video.hasAttribute('src')) {
          // Pause at the window edge, then free the decoder after the pan.
          // A quick reverse can resume on the exact frame without reloading.
          screen.removeAttribute('data-projecting');
          releaseTimer = setTimeout(releaseStream, 1000);
        }
        return;
      }
      if (video.error) releaseStream();
      if (attempting || !video.paused) return;
      if (!video.hasAttribute('src')) {
        const file = seat ? (data.matches || connection?.saveData
          ? 'vantara-masquerade-480p.mp4' : 'vantara-masquerade-web-720p.mp4') : preview;
        video.src = new URL('media/' + file, base).href;
      }
      const version = ++presentation;
      attempting = true;
      video.play().then(() => {
        if (version !== presentation) return;
        attempting = false;
        // Unlock audio on the tap, but save the first frame and the score
        // for the audience. A slow trip through the window costs no footage.
        if (seat?.priming) {
          seat.playing = false;
          video.pause();
          if (video.currentTime > 0) video.currentTime = 0;
        }
      }).catch(() => {
        if (version !== presentation) return;
        attempting = false;
        blocked = true;
        screen.removeAttribute('data-projecting');
        label();
        if (seat) video.dispatchEvent(new Event('seatplaybackblocked'));
      });
    }
    function showFrame() {
      if (video.paused || video.seeking || video.readyState < 2 || !wantsFilm()) return;
      screen.setAttribute('data-projecting', '');
    }
    function presentFrame() {
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(showFrame);
      else showFrame();
    }
    video.addEventListener('playing', presentFrame);
    video.addEventListener('seeked', presentFrame);
    function matchWall() {
      // Only the short silent window loop can inherit a road timestamp.
      if (!seat && passingFrame >= 0 && video.readyState && video.duration < 5)
        video.currentTime = 3.88 + (passingFrame-79)/60;
    }
    video.addEventListener('loadedmetadata',matchWall);
    // Sample only the projected film. Native timeupdates stop with playback.
    video.addEventListener('timeupdate', () => {
      if (!video.requestVideoFrameCallback && !screen.hasAttribute('data-projecting')) showFrame();
      const now = performance.now();
      // The recorded wall has baked lighting. Both live spill surfaces are
      // hidden in this mode, so avoid a synchronous video-to-CPU readback.
      if (viewport?.dataset.layer || stage?.hasAttribute('data-native') || !sampleEnabled || !nearby || motion.matches || video.paused || video.readyState < 2 ||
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
    function setWall(nextNear, nextFocus, nextVisible) {
      if (nearby === nextNear && focused === nextFocus && visible === nextVisible) return;
      nearby = nextNear;
      focused = nextFocus;
      visible = nextVisible;
      if (visible && !viewport?.dataset.layer && !stage?.hasAttribute('data-native')) mountFacade();
      sync();
    }
    return {
      video,
      takeSeat(muted) {
        if (seat) return;
        clearTimeout(parkedTimer);
        // Also cancel a pending wall play() if the visitor tapped before
        // metadata arrived. Never let the preview's time or promise leak in.
        releaseStream();
        seat = {playing:true, priming:true, previousBlock:blocked};
        blocked = false;
        video.loop = false;
        video.muted = muted;
        sync();
      },
      setSeatPlaying(playing) {
        if (!seat) return;
        seat.priming = false;
        seat.playing = playing;
        blocked = false;
        if (playing && video.ended) video.currentTime = 0;
        sync();
      },
      releaseSeat() {
        if (!seat) return;
        releaseStream();
        video.muted = true;
        video.volume = 1;
        video.loop = true;
        blocked = seat.previousBlock;
        seat = null;
        sync();
      },
      placeScreen, primeMask,
      setNearby(nextNear, nextFocus = nextNear, nextVisible = nextNear) {
        clearTimeout(parkedTimer);
        // The moving 60 fps road already contains the animated projection,
        // behind the real pillar and seat masks. Run a second decoder only
        // when parked, continuing the same shot from the exact road frame.
        if (nextNear && nextVisible && viewport?.dataset.layer === 'film' && manual === null) {
          setWall(false,false,nextVisible);
          if (!nextFocus) return;
          const mark = scrollY;
          parkedTimer = setTimeout(() => {
            if (seat || passingFrame < 0 || Math.abs(scrollY-mark)>3) return;
            matchWall();
            setWall(true,nextFocus,nextVisible);
          }, location.hash === '#stop-vantara' ? 180 : 1050);
        } else setWall(nextNear,nextFocus,nextVisible);
      }
    };
  };
})();
