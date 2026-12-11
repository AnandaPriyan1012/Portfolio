// The low-power view is a photographed pass through the same WebGL tunnel.
// The image and the wall links share the capture camera's exact dimensions.
(() => {
  const media = new URL('garage/art/', document.currentScript.src);
  const lastFrame = 288, fps = 24;
  const captures = {tall:{width:576,height:1056},wide:{width:1280,height:800}};
  window.createRoadPlayback = function createRoadPlayback(stage, schedule) {
    const viewport = stage.querySelector('.road-viewport');
    const video = viewport.querySelector('.road-recording');
    const photograph = viewport.querySelector('.road-photograph');
    const stripView = document.createElement('canvas');
    stripView.className = 'road-scrub';
    stripView.setAttribute('aria-hidden','true');
    video.after(stripView);
    let profile = '', still, requested = 0, shown = null, failed = false;
    let fitWidth = 0, fitHeight = 0, shownStill = -1;
    let sheet, sheetReady = false, sheetFailed = false, context, tile = -1, displayedProgress = 0;
    let changedAt = 0, movingUntil = 0, wake = 0, sampledFrame = 0;
    let stagedProfile = '', stagedURL = '', seekStart = 0;
    const source = () => new URL('road-' + profile + '.mp4',media).href;
    function loadRoad() {
      if (failed || video.hasAttribute('src')) return;
      video.preload = 'auto';
      video.src = stagedProfile === profile && stagedURL ? stagedURL : source();
    }
    // WebKit can stall a reverse seek immediately after a playbackRate
    // change. Keep its scroll-controlled decoder in paused frame mode.
    const sequential = !/AppleWebKit/.test(navigator.userAgent) || /Chrome\//.test(navigator.userAgent);
    let cruising = false, blocked = false, lastScroll = 0, lastPosition = 0, speed = 0;
    let playGeneration = 0;
    function stopCruise() {
      if (!cruising) return;
      cruising = false;
      playGeneration++;
      video.pause();
      video.playbackRate = 1;
    }
    // Decode sequentially during a sustained forward pan. The scroll position
    // remains authoritative on stops, direction changes and large swipes.
    function followScroll(p) {
      const now = performance.now();
      const delta = p - lastPosition;
      const elapsed = now - lastScroll;
      if (delta) {
        const rate = delta * lastFrame * 1000 / (fps * Math.max(1,elapsed));
        speed = elapsed > 90 || delta < 0 ? 0 : speed*.72 + rate*.28;
        lastScroll = now;
        lastPosition = p;
      }
      const error = p*lastFrame - video.currentTime*fps;
      if (blocked || document.hidden || video.readyState < 2 || video.seeking ||
          speed < .45 || speed > 2 || (!delta && elapsed > 38) || Math.abs(error) > 2 ||
          p >= .99 || (cruising && video.paused)) {
        stopCruise();
        return false;
      }
      const rate = Math.max(.35, Math.min(2.25, speed + error*.24));
      if (Math.abs(rate - video.playbackRate) > .12) video.playbackRate = rate;
      if (!cruising) {
        cruising = true;
        const generation = ++playGeneration;
        video.play().catch(() => {
          if (generation === playGeneration) {
            blocked = true;
            stopCruise();
            schedule();
          }
        });
      }
      shown = Math.round(video.currentTime*fps)/lastFrame;
      schedule();
      return true;
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopCruise();
    });
    function clearSheet() {
      sheet = null;
      sheetReady = sheetFailed = false;
      tile = -1;
    }
    function prepareSheet() {
      if (sheet || sheetFailed) return;
      // Copy just the current tile without uploading the entire atlas to the GPU.
      context ??= stripView.getContext('2d',{alpha:false,willReadFrequently:true});
      if (!context) { sheetFailed = true; return; }
      stripView.width = profile === 'tall' ? 192 : 320;
      stripView.height = profile === 'tall' ? 352 : 200;
      const image = sheet = new Image();
      image.decoding = 'async';
      image.fetchPriority = 'high';
      image.src = new URL('road-scrub-' + profile + '.webp',media).href;
      image.decode().then(() => {
        if (sheet === image) { sheetReady = true; schedule(); }
      }, () => {
        if (sheet === image) { sheetFailed = true; schedule(); }
      });
    }
    function layer(name,frame) {
      if (viewport.dataset.layer !== name) viewport.dataset.layer = name;
      displayedProgress = frame;
      return frame;
    }
    function discardVideo() {
      stopCruise();
      blocked = false;
      speed = lastPosition = lastScroll = 0;
      clearTimeout(wake);
      wake = changedAt = movingUntil = sampledFrame = 0;
      if (video.hasAttribute('src')) {
        video.pause();
        video.removeAttribute('src');
        video.load();
      }
      shown = null;
      seekStart = 0;
      failed = false;
    }
    function sizeForCapture(w = stage.clientWidth, h = stage.clientHeight) {
      if (profile && fitWidth === w && fitHeight === h) return;
      fitWidth = w;
      fitHeight = h;
      const tall = w / Math.max(1,h) < .87;
      const next = tall ? 'tall' : 'wide';
      const {width:filmW,height:filmH} = captures[next];
      if (profile !== next) {
        discardVideo();
        clearSheet();
        profile = next;
        shownStill = -1;
        delete viewport.dataset.layer;
        still = new Image();
        const url = new URL('road-stills-' + profile + '.webp',media).href;
        still.onload = still.onerror = schedule;
        still.src = url;
        photograph.style.backgroundImage = 'url("' + url + '")';
      }
      viewport.dataset.capture = profile;
      viewport.style.width = filmW + 'px';
      viewport.style.height = filmH + 'px';
      viewport.style.setProperty('--camera-fit',String(Math.max(w/filmW,h/filmH)));
    }
    function release() {
      if (!profile) return;
      profile = '';
      discardVideo();
      clearSheet();
      delete viewport.dataset.capture;
      delete viewport.dataset.layer;
      delete viewport.dataset.loading;
      viewport.style.removeProperty('width');
      viewport.style.removeProperty('height');
      photograph.style.removeProperty('background-image');
      still = null;
    }
    function seek() {
      if (cruising || !profile || failed || video.readyState < 1 || video.seeking) return;
      const target = requested/fps;
      if (Math.abs(video.currentTime-target) > .42/fps) {
        const wait = movingUntil - performance.now();
        if (!video.src.startsWith('blob:') && sheetReady && wait > 0) {
          if (!wake) wake = setTimeout(() => { wake = 0; schedule(); }, wait);
          return;
        }
        seekStart = performance.now();
        video.currentTime = target;
      }
      else if (video.readyState >= 2) shown = requested/lastFrame;
    }
    for (const event of ['loadeddata','seeked']) video.addEventListener(event, () => {
      if (!profile || !video.hasAttribute('src')) return;
      if (!video.seeking && video.readyState >= 2) shown = Math.min(1,video.currentTime*fps/lastFrame);
      seek();
      schedule();
    });
    video.addEventListener('error', () => {
      if (video.src.startsWith('blob:')) {
        stagedURL = '';
        video.src = source();
        return;
      }
      if (video.hasAttribute('src')) { failed = true; shown = null; schedule(); }
    });
    function display(p, stillIndex, stillProgress, lowMotion, arrived = false) {
      // The last photographed stop is also the first frame of the cliff take.
      // Stop network range requests at the coast. Keep a local take paused
      // so decoder teardown doesn't block the first airborne frame.
      const photographReady = still?.complete && still.naturalWidth;
      const arrivalStill = arrived && (photographReady || !video.hasAttribute('src') && !still?.complete);
      if ((lowMotion || arrivalStill) && video.hasAttribute('src')) {
        if (!lowMotion && video.src.startsWith('blob:')) {
          stopCruise();
          // Keep the final decoded coast frame under the incoming cliff take.
          // Avoid rasterizing a full still atlas on the exact frame of the cut.
          if (viewport.dataset.layer === 'film' && shown > .95) return layer('film',shown);
        } else discardVideo();
      }
      if (!lowMotion && !arrivalStill) {
        prepareSheet();
        const nextFrame = Math.max(0, Math.min(lastFrame, Math.round(p*lastFrame)));
        if (nextFrame !== requested) {
          const now = performance.now(), elapsed = now-changedAt;
          // Let the sheet follow a rapid swipe. Resume fine seeking as soon
          // as it slows or rests, instead of aborting requests for past rooms.
          // Individual frame crossings alternate between 16 and 33 ms on
          // a 60 Hz screen. Measure across several frames so a steady pan
          // doesn't continually drop back to the fast-swipe sheet.
          const distance = Math.abs(nextFrame-sampledFrame);
          if (changedAt && elapsed < 240 && distance >= 3 && distance*1000 > 30*elapsed) movingUntil = now+100;
          if (!changedAt || elapsed >= 100 || distance >= 4) {
            changedAt = now;
            sampledFrame = nextFrame;
          }
          requested = nextFrame;
        }
        loadRoad();
        if (!sequential || !followScroll(p)) seek();
        // Keep the full-quality decoded frame during a short local seek.
        // A slow decoder or a jump across rooms still gets the swipe sheet.
        const localSeek = video.src.startsWith('blob:') && performance.now()-seekStart < 95;
        if (shown !== null && (cruising || Math.abs(shown-p) < (localSeek ? 24/lastFrame : sheetReady ? 2/lastFrame : .12))) {
          return layer('film',shown);
        }
        // The small sheet samples every third film frame. A slow decoder can
        // catch up while the visitor still sees the camera follow each scroll.
        if (sheetReady && (!photographReady || Math.abs(p-stillProgress) > 1.5/lastFrame)) {
          const next = Math.round(p*lastFrame/3);
          if (tile !== next) {
            const w = stripView.width, h = stripView.height;
            context.drawImage(sheet,next%10*w,Math.floor(next/10)*h,w,h,0,0,w,h);
            tile = next;
          }
          return layer('scrub',next*3/lastFrame);
        }
      }
      if (photographReady) {
        if (shownStill !== stillIndex) {
          shownStill = stillIndex;
          photograph.style.backgroundPosition = (stillIndex%3*50) + '% ' + (Math.floor(stillIndex/3)*50) + '%';
        }
        return layer('stills',stillProgress);
      }
      delete viewport.dataset.layer;
      return null;
    }
    function unavailable(lowMotion) {
      return Boolean((lowMotion || failed && sheetFailed) && still?.complete && !still.naturalWidth);
    }
    // Fetch while the opening is playing. The first scroll should never
    // need to start a range request or draw the atlas behind the garage.
    function warmEntrance(width,height) {
      sizeForCapture(width,height);
      prepareSheet();
      const name = stagedProfile = profile;
      stagedURL = '';
      window.stageDriveTake(source()).then(url => {
        if (profile !== name || stagedProfile !== name) return;
        stagedURL = url;
        if (!video.hasAttribute('src') && !requested) loadRoad();
      });
    }
    function prime() {
      requested = 0;
      if (stagedProfile !== profile || stagedURL) loadRoad();
      seek();
    }
    return {warmEntrance,prime,stopCruise,sizeForCapture,display,release,unavailable,progress:() => displayedProgress,capture:() => captures[profile]};
  };
})();
