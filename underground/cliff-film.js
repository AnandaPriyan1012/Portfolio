// A camera take rendered from the same waterfront scene as the live drive.
// The clip plays on the media clock and the final frame leads into the shore.
(() => {
  'use strict';
  const media = new URL('garage/art/', document.currentScript.src);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const lowData = matchMedia('(prefers-reduced-data: reduce)');
  let localVideoSupport;
  function supportsLocalVideo() {
    if (localVideoSupport) return localVideoSupport;
    // Some mobile media backends advertise H.264 support but accept only HTTP
    // video URLs. Test two tiny frames before choosing how to fetch the take.
    localVideoSupport = new Promise(resolve => {
      const controller = new AbortController();
      const probe = document.createElement('video');
      let url;
      function finish(supported) {
        clearTimeout(deadline);
        controller.abort();
        probe.onloadeddata = probe.onerror = null;
        probe.removeAttribute('src');
        probe.load();
        if (url) URL.revokeObjectURL(url);
        resolve(supported);
      }
      const deadline = setTimeout(() => finish(false),1500);
      probe.muted = probe.playsInline = true;
      probe.preload = 'auto';
      probe.onloadeddata = () => finish(true);
      probe.onerror = () => finish(false);
      fetch(new URL('decoder-check.mp4',media),{signal:controller.signal})
        .then(response => {
          if (!response.ok) throw new Error('Decoder check unavailable');
          return response.blob();
        }).then(blob => {
          if (controller.signal.aborted) return;
          url = URL.createObjectURL(blob);
          probe.src = url;
        }).catch(() => { if (!controller.signal.aborted) finish(false); });
    });
    return localVideoSupport;
  }

  // The scroll-controlled takes need random access. Stage each once in
  // memory so reverse gestures don't open a series of remote range requests.
  // Keep the original HTTP path on players that cannot decode blob URLs.
  const takes = new Map();
  window.reuseDriveTake = function(url,data) {
    const address = new URL(url,document.baseURI).href;
    if (!data) return address;
    const objectURL = URL.createObjectURL(data instanceof Blob ? data : new Blob([data],{type:'video/mp4'}));
    takes.set(address,Promise.resolve(objectURL));
    return objectURL;
  };
  window.stageDriveTake = function(url, priority='auto') {
    const address = new URL(url,document.baseURI).href;
    if (takes.has(address)) return takes.get(address);
    const task = supportsLocalVideo().then(async supported => {
      if (!supported) return address;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8500);
      try {
        const response = await fetch(address,{signal:controller.signal,priority});
        if (!response.ok || response.status === 206) return address;
        return URL.createObjectURL(await response.blob());
      } catch { return address; }
      finally { clearTimeout(timer); }
    });
    // There are only two takes per orientation. Document teardown releases
    // the URLs; keeping them alive lets visitors rewind and replay immediately.
    takes.set(address,task);
    return task;
  };

  window.createCliffFilm = function createCliffFilm(host, duration = 7) {
    let current, active = false, covered = false, progress = 0, direction = 0;
    let requestedStill = motion.matches, explicitlyPlaying = false;
    let pendingFrame;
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
    function cancelFrame() {
      if (!pendingFrame) return;
      const {video, token, timer} = pendingFrame;
      clearTimeout(timer);
      if (token !== undefined) video.cancelVideoFrameCallback?.(token);
      pendingFrame = null;
    }
    function wakeFrame() {
      const wake = pendingFrame?.wake;
      cancelFrame();
      wake?.();
    }
    function nextFrame(wake) {
      const video = current?.video;
      if (!video || !active || covered || pendingFrame) return;
      if (video.ended) { wake(); return; }
      const next = pendingFrame = {video, wake};
      if (video.requestVideoFrameCallback) next.token = video.requestVideoFrameCallback(wakeFrame);
      // A stalled decoder may have no frame to deliver. Recheck playback and
      // the contact controls until frames resume, including on older players.
      next.timer = setTimeout(wakeFrame,next.token === undefined ? 1000/60 : 180);
    }
    function surface(name) {
      if (current.surface === name) return;
      current.surface = name;
      const visible = name !== 'covered';
      if (visible) {
        current.image.hidden = name !== 'still';
        if (current.video) current.video.hidden = name !== 'film';
      }
      host.style.visibility = visible ? 'visible' : 'hidden';
    }
    function present() {
      if (!current || !active) return;
      const {video, image} = current;
      const hold = current.still || progress >= 1 || current.failed || current.blocked;
      const stopped = covered || direction === 0 || hold;
      if (stopped) {
        cancelFrame();
        if (video && !video.paused) video.pause();
      }
      if (covered) {
        surface('covered');
        // Leave the decoder on the landing frame while the end titles resolve.
        // A replay seeks explicitly through show(0), as does leaving the coast.
        return;
      }
      if (hold && image.complete && image.naturalWidth) {
        surface('still');
        return;
      }
      if (!video || video.readyState < 2 || current.failed) return;
      const target = progress * duration;
      const tolerance = stopped ? .5/60 : .32;
      if (!video.seeking && Math.abs(video.currentTime - target) > tolerance) video.currentTime = target;
      if (!stopped) play();
      if (!video.seeking) surface('film');
    }
    function prepare(still = motion.matches, explicit = false, retry = false) {
      requestedStill = Boolean(still);
      explicitlyPlaying = explicit && !requestedStill;
      const saveData = lowData.matches || navigator.connection?.saveData === true;
      const name = profile(), low = requestedStill || ((motion.matches || saveData) && !explicitlyPlaying);
      if (!retry && current && current.name === name && current.still === low) return current.ready;
      const previous = current;
      cancelFrame();
      previous?.cancel?.();
      if (previous?.video) {
        previous.video.pause();
        previous.video.removeAttribute('src');
        previous.video.load();
      }
      if (previous?.localURL) URL.revokeObjectURL(previous.localURL);
      const state = current = {name, still:low, decoded:false, starting:false, blocked:false, failed:false};
      const image = state.image = new Image();
      image.alt = '';
      image.decoding = 'async';
      const style = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;';
      image.style.cssText = style;
      image.hidden = true;
      host.replaceChildren(image);
      host.style.visibility = 'hidden';
      // The poster is a fallback. Do not decode two large photographs
      // alongside the first frame of the airborne camera take.
      function loadPoster() {
        image.src = new URL('cliff-' + name + '.webp', media).href;
        return image.decode().then(() => {
          if (current === state) present();
          return current === state;
        }, () => false);
      }
      if (low) { state.ready = loadPoster(); return state.ready; }

      const video = state.video = document.createElement('video');
      video.style.cssText = style;
      video.hidden = true;
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.disablePictureInPicture = true;
      video.tabIndex = -1;
      host.append(video);
      const source = new URL('cliff-' + name + '.mp4', media).href;
      // Mobile range requests can compete with the road film, even when the
      // first frame has decoded. Stage one complete take before it goes on screen.
      const stageFile = name === 'tall' || matchMedia('(pointer: coarse)').matches;
      const controller = new AbortController();
      state.ready = new Promise(resolve => {
        let settled = false, usingLocalFile = false;
        let timeout;
        function done(ok) {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          resolve(current === state && ok);
        }
        state.cancel = () => {
          controller.abort();
          done(false);
        };
        function fail() {
          if (current !== state || state.failed) return;
          state.failed = true;
          controller.abort();
          loadPoster().then(done);
          if (current === state) present();
        }
        function acceptVideo() {
          if (current !== state || state.failed || video.readyState < 2) return;
          state.decoded = true;
          done(true);
          present();
        }
        function checkBuffer(event) {
          if (settled || video.readyState < 2) return;
          if (stageFile && !usingLocalFile) {
            const range = video.buffered;
            // Some native players never expose TimeRanges. They do signal
            // canplaythrough once their own HTTP pipeline is ready.
            const nativeReady = !range.length && event.type === 'canplaythrough' && video.readyState === 4;
            if (!nativeReady && (!range.length || range.start(0) > .05 || range.end(0) < Math.min(2.5, duration))) return;
          }
          acceptVideo();
        }
        function failedSource() {
          if (current !== state || controller.signal.aborted) return;
          if (usingLocalFile && !settled) {
            // Some WebKit media backends only decode HTTP sources. Give the
            // same take to the native player before offering a manual replay.
            loadVideo(source);
            URL.revokeObjectURL(state.localURL);
            state.localURL = null;
          } else fail();
        }
        function loadVideo(url, localFile = false) {
          usingLocalFile = localFile;
          clearTimeout(timeout);
          timeout = setTimeout(() => {
            if (video.readyState >= 2) acceptVideo();
            else failedSource();
          },6500);
          video.src = url;
        }
        for (const event of ['loadeddata','progress','canplaythrough']) video.addEventListener(event,checkBuffer);
        video.addEventListener('error', failedSource);
        video.addEventListener('seeked', () => { if (current === state) present(); });
        video.addEventListener('ended', () => { if (current === state) wakeFrame(); });
        if (!stageFile) { loadVideo(source); return; }
        timeout = setTimeout(fail, 30000);
        supportsLocalVideo().then(async supported => {
          if (controller.signal.aborted || current !== state) return;
          if (!supported) { loadVideo(source); return; }
          try {
            const response = await fetch(source,{signal:controller.signal});
            if (!response.ok) throw new Error('Film unavailable');
            const blob = await response.blob();
            if (controller.signal.aborted || current !== state) return;
            state.localURL = URL.createObjectURL(blob);
            loadVideo(state.localURL,true);
          } catch {
            if (!controller.signal.aborted && current === state) loadVideo(source);
          }
        });
      });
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
      cancelFrame();
      if (current) surface('covered');
      if (current?.video) {
        current.video.pause();
        if (current.video.readyState >= 1 && current.video.currentTime > 0) current.video.currentTime = 0;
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
    return {prepare, show, hide, canPlayMotion, playhead, nextFrame};
  };
})();
