// A camera take rendered from the same waterfront scene as the live drive.
// The clip plays on the media clock. The contact photograph uses the same
// coastal camera without the car.
(() => {
  'use strict';
  const media = new URL('garage/art/', document.currentScript.src);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const lowData = matchMedia('(prefers-reduced-data: reduce)');

  window.createCliffFilm = function createCliffFilm(host, duration = 7) {
    let current, active = false, covered = false, progress = 0, direction = 0;
    let requestedStill = motion.matches, explicitlyPlaying = false;
    host.setAttribute('aria-hidden', 'true');
    host.style.pointerEvents = 'none';
    host.style.visibility = 'hidden';

    function profile() {
      return (host.clientWidth || innerWidth) / (host.clientHeight || innerHeight) < .87 ? 'tall' : 'wide';
    }
    const resize = window.ResizeObserver && new ResizeObserver(([entry]) => {
      if (!active || !current) return;
      const {width, height} = entry.contentRect;
      if (height && current.name !== (width / height < .87 ? 'tall' : 'wide')) prepare(requestedStill, explicitlyPlaying);
    });
    resize?.observe(host);
    function play() {
      const state = current, video = state.video;
      if (state.starting || state.blocked || !video.paused || video.ended) return;
      state.starting = true;
      video.play().catch(error => {
        if (error.name !== 'AbortError') state.blocked = true;
      }).finally(() => { state.starting = false; });
    }
    function present() {
      if (!current || !active) return;
      const {video, image} = current;
      const hold = current.still || progress >= 1 || current.failed || current.blocked;
      const stopped = covered || direction === 0 || hold;
      if (video && stopped) video.pause();
      if (covered) {
        host.style.visibility = 'hidden';
        return;
      }
      if (hold && image.complete && image.naturalWidth) {
        image.hidden = false;
        if (video) video.hidden = true;
        host.style.visibility = 'visible';
        return;
      }
      if (!video || video.readyState < 2 || current.failed) return;
      const target = progress * duration;
      const tolerance = stopped ? .5/24 : .32;
      if (!video.seeking && Math.abs(video.currentTime - target) > tolerance) video.currentTime = target;
      if (!stopped) play();
      if (!video.seeking) {
        image.hidden = true;
        video.hidden = false;
        host.style.visibility = 'visible';
      }
    }
    function prepare(still = motion.matches, explicit = false) {
      requestedStill = Boolean(still);
      explicitlyPlaying = explicit && !requestedStill;
      const saveData = lowData.matches || navigator.connection?.saveData === true;
      const name = profile(), low = requestedStill || ((motion.matches || saveData) && !explicitlyPlaying);
      if (current && current.name === name && current.still === low) return current.ready;
      const previous = current;
      if (previous?.video) {
        previous.video.pause();
        previous.video.removeAttribute('src');
        previous.video.load();
      }
      const state = current = {name, still:low, decoded:false, starting:false, blocked:false, failed:false};
      const image = state.image = new Image();
      image.alt = '';
      image.decoding = 'async';
      const style = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;';
      image.style.cssText = style;
      image.hidden = true;
      host.replaceChildren(image);
      host.style.visibility = 'hidden';
      image.src = new URL('cliff-' + name + '.webp', media).href;
      const posterReady = image.decode().then(() => {
        if (current === state) present();
        return current === state;
      }, () => false);
      if (low) { state.ready = posterReady; return state.ready; }

      const video = state.video = document.createElement('video');
      video.style.cssText = style;
      video.hidden = true;
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.disablePictureInPicture = true;
      video.tabIndex = -1;
      host.append(video);
      state.ready = new Promise(resolve => {
        let settled = false;
        const done = ok => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          resolve(current === state && ok);
        };
        // A platform may suppress video loads until a gesture. The photograph
        // still gives direct contact links and reduced-data visitors a destination.
        const timeout = setTimeout(() => {
          state.decoded = video.readyState >= 2;
          state.failed = !state.decoded;
          posterReady.then(done);
          if (current === state) present();
        }, 4800);
        video.addEventListener('loadeddata', () => {
          state.decoded = true;
          state.failed = false;
          done(true);
          if (current === state) present();
        }, {once:true});
        video.addEventListener('error', () => {
          state.failed = true;
          posterReady.then(done);
          if (current === state) present();
        }, {once:true});
        video.addEventListener('seeked', () => { if (current === state) present(); });
      });
      video.src = new URL('cliff-' + name + '.mp4', media).href;
      return state.ready;
    }
    function show(value, travel = 1, contactCovered = false) {
      active = true;
      covered = contactCovered;
      if (value === 0 && progress > 0 && current) current.blocked = false;
      progress = Math.max(0, Math.min(1, Number(value) || 0));
      direction = travel;
      if (!current || (!resize && current.name !== profile())) prepare(requestedStill, explicitlyPlaying);
      present();
    }
    function hide() {
      if (!active) return;
      active = false;
      host.style.visibility = 'hidden';
      if (current?.video) {
        current.video.pause();
        if (current.video.readyState >= 1) current.video.currentTime = 0;
        current.blocked = false;
      }
    }
    function canPlayMotion() {
      // A healthy video can briefly have metadata only while seeking back to frame zero.
      return Boolean(current?.decoded && !current.failed && !current.blocked);
    }
    function playhead() {
      if (canPlayMotion()) return Math.min(1, current.video.currentTime / duration);
    }
    return {prepare, show, hide, canPlayMotion, playhead};
  };
})();
