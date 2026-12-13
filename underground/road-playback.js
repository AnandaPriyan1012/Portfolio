// The low-power view is a photographed pass through the same WebGL tunnel.
// The image and the wall links share the capture camera's exact dimensions.
(() => {
  const media = new URL('garage/art/', document.currentScript.src);
  // Both films include the endpoint. The emergency atlas is sampled by
  // normalized distance, independent of the full-resolution film cadence.
  const {last:lastFrame, timeAt, positionAt} = window.APTrackingShot;
  const fps = 60, lastTile = 96;
  const captures = {tall:{width:624,height:1144},wide:{width:1440,height:900}};
  window.createRoadPlayback = function createRoadPlayback(stage, schedule) {
    const viewport = stage.querySelector('.road-viewport');
    const video = viewport.querySelector('.road-recording');
    const photograph = viewport.querySelector('.road-photograph');
    const stripView = document.createElement('div');
    stripView.className = 'road-scrub';
    stripView.setAttribute('aria-hidden','true');
    video.after(stripView);
    let profile = '', still, requested = 0, shown = null, failed = false;
    let fitWidth = 0, fitHeight = 0, shownStill = -1;
    let gateShift = 0, lastShift = 0;
    let sheet, sheetReady = false, sheetFailed = false, tile = -1, displayedProgress = 0;
    let changedAt = 0, movingUntil = 0, wake = 0, sampledFrame = 0;
    let stagedProfile = '', stagedURL = '', seekStart = 0, frameWindow, waitingForFilm = false;
    let seekFrame = -1, seekWatch = 0;
    let buffered = [];
    function refreshBuffer() {
      const ranges = video.buffered;
      buffered = [];
      for (let i=0; i<ranges.length; i++) buffered.push([ranges.start(i), ranges.end(i)]);
    }
    function hasFrames(at) {
      if (video.src.startsWith('blob:')) return true;
      // The decoder needs the preceding keyframe as well as the target.
      for (const [start,end] of buffered) {
        if (start <= Math.max(0,at-.18) && end >= at) return true;
      }
      return false;
    }
    video.addEventListener('progress', refreshBuffer);
    const source = () => new URL('road-' + profile + '.mp4',media).href;
    function loadRoad() {
      if (failed || waitingForFilm || video.hasAttribute('src')) return;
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
        const gain = 1-Math.exp(-elapsed/48);
        speed = elapsed > 95 || delta < 0 ? 0 : speed+(rate-speed)*gain;
        lastScroll = now;
        lastPosition = p;
      }
      const target = p*lastFrame/fps;
      const error = target - video.currentTime;
      // Wheel bursts regularly reach 3x. Stay in sequential playback when
      // the next frames are resident. Brake as we reach the scroll target.
      const limit = hasFrames(target) ? 3.6 : 2;
      if (blocked || document.hidden || video.readyState < 2 || video.seeking ||
          speed < (cruising ? .29 : .48) || speed > limit + (cruising ? .4 : 0) ||
          (!delta && (elapsed > 55 || error <= .012)) || error < -.035 || error > .13 ||
          p >= .99 || (cruising && video.paused)) {
        stopCruise();
        return false;
      }
      const pace = delta ? speed + (error-.023)*7 : Math.min(speed,error*30);
      const rate = Math.max(.3, Math.min(limit+.2, pace));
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
      stripView.style.backgroundImage='';
      sheetReady = sheetFailed = false;
      tile = -1;
    }
    function prepareSheet() {
      if (sheet || sheetFailed) return;
      // The video is already locally seekable. Avoid decoding a redundant
      // 9-megapixel atlas or copying it through a CPU canvas on a long seek.
      if (video.src.startsWith('blob:') && !failed) return;
      const image = sheet = new Image();
      image.decoding = 'async';
      image.fetchPriority = 'high';
      image.src = new URL('road-scrub-' + profile + '.webp',media).href;
      image.decode().then(() => {
        if (sheet === image) {
          stripView.style.backgroundImage='url("'+image.src+'")';
          sheetReady = true; schedule();
        }
      }, () => {
        if (sheet === image) { sheetFailed = true; schedule(); }
      });
    }
    // Copy just the visible image when crossing the portrait breakpoint.
    // The old decoder and atlas can then be released immediately. Keep the
    // copy above the loading backdrop until the new camera has a picture.
    let turnFrame;
    function holdView() {
      const name = viewport.dataset.layer;
      if (turnFrame || !name || !displayedProgress) return;
      const source = name==='scrub' ? sheet : name==='stills' ? still : frameWindow?.canvas || video;
      if (!source || (source===video && video.readyState<2)) return;
      const cols = name==='scrub' ? 10 : name==='stills' ? 3 : 1;
      const cell = name==='scrub' ? tile : name==='stills' ? shownStill : 0;
      const w = (source.naturalWidth || source.videoWidth || source.width)/cols;
      const h = (source.naturalHeight || source.videoHeight || source.height)/cols;
      if (!w || !h || cell<0) return;
      const copy = document.createElement('canvas');
      copy.width = w;
      copy.height = h;
      copy.setAttribute('aria-hidden','true');
      copy.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none';
      const ctx = copy.getContext('2d',{alpha:false});
      if (!ctx) return;
      try {
        ctx.drawImage(source,cell%cols*w,Math.floor(cell/cols)*h,w,h,0,0,w,h);
      } catch { return; }
      viewport.append(copy);
      turnFrame = copy;
    }
    function clearView() {
      turnFrame.remove();
      turnFrame.width = 1;
      turnFrame = null;
    }
    function layer(name,frame) {
      if (turnFrame) clearView();
      if (viewport.dataset.layer !== name) viewport.dataset.layer = name;
      displayedProgress = name==='stills' ? frame : positionAt(frame);
      // At the garage threshold the previous shot crops at 75% horizontally.
      // Drift back to the central axis while the lens travels to the window.
      const t = Math.min(1,displayedProgress*157/5.4);
      const shift = gateShift*(1-t*t*(3-2*t));
      if (shift !== lastShift) {
        viewport.style.translate = shift ? shift+'px 0' : '';
        lastShift = shift;
      }
      return displayedProgress;
    }
    function discardVideo() {
      frameWindow?.release();
      frameWindow = null;
      stagedProfile = stagedURL = '';
      waitingForFilm = false;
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
      clearTimeout(seekWatch);
      seekFrame = -1;
      buffered = [];
      seekStart = 0;
      failed = false;
    }
    function preparePhotographs() {
      if (still || !profile) return;
      still = new Image();
      still.decoding = 'async';
      still.onload = still.onerror = schedule;
      still.src = new URL('road-stills-' + profile + '.webp',media).href;
      photograph.style.backgroundImage = 'url("' + still.src + '")';
    }
    function sizeForCapture(w = stage.clientWidth, h = stage.clientHeight) {
      if (profile && fitWidth === w && fitHeight === h) return;
      fitWidth = w;
      fitHeight = h;
      const tall = w / Math.max(1,h) < .87;
      const next = tall ? 'tall' : 'wide';
      const {width:filmW,height:filmH} = captures[next];
      gateShift = Math.min(0,w-h*filmW/filmH)*.25;
      if (profile !== next) {
        const restart = Boolean(frameWindow), resumeAt=displayedProgress;
        if (profile) holdView();
        discardVideo();
        clearSheet();
        profile = next;
        shownStill = -1;
        delete viewport.dataset.layer;
        still = null;
        photograph.style.removeProperty('background-image');
        // Keep the same decoder strategy when the screen turns. Only the
        // old orientation's samples and pending request belong to that view.
        if (restart) startWindow(Math.round(timeAt(resumeAt)*lastFrame));
      }
      viewport.dataset.capture = profile;
      viewport.style.width = filmW + 'px';
      viewport.style.height = filmH + 'px';
      viewport.style.setProperty('--camera-fit',String(Math.max(w/filmW,h/filmH)));
    }
    function release() {
      if (!profile) return;
      if (turnFrame) clearView();
      profile = '';
      discardVideo();
      clearSheet();
      delete viewport.dataset.capture;
      delete viewport.dataset.layer;
      delete viewport.dataset.loading;
      viewport.style.removeProperty('width');
      viewport.style.removeProperty('height');
      viewport.style.removeProperty('translate');
      lastShift = gateShift = 0;
      photograph.style.removeProperty('background-image');
      still = null;
    }
    function seek() {
      if (cruising || !profile || failed || video.readyState < 1 || video.seeking) return;
      const target = requested/fps;
      // WebKit may report the decoded timestamp slightly inside a frame.
      // Never ask for that frame again merely to correct the rounding.
      if (!sequential && requested === seekFrame && Math.abs(video.currentTime-target) < 2.5/fps) return;
      if (Math.abs(video.currentTime-target) > .42/fps) {
        const wait = movingUntil - performance.now();
        if (!hasFrames(target) && sheetReady && wait > 0) {
          if (!wake) wake = setTimeout(() => { wake = 0; schedule(); }, wait);
          return;
        }
        seekStart = performance.now();
        seekFrame = requested;
        video.currentTime = target;
        if (!sequential) {
          clearTimeout(seekWatch);
          // Coalesce a reversal which arrived while a previous range seek
          // was still pending. A slow network must finish its request first.
          seekWatch = setTimeout(() => {
            if (!video.seeking || seekFrame === requested || !hasFrames(requested/fps)) return;
            seekFrame = requested;
            seekStart = performance.now();
            video.currentTime = requested/fps;
            schedule();
          }, 160);
        }
      }
      else if (video.readyState >= 2) shown = requested/lastFrame;
    }
    for (const event of ['loadeddata','seeked']) video.addEventListener(event, () => {
      if (!profile || !video.hasAttribute('src')) return;
      if (!video.seeking && video.readyState >= 2) shown = Math.min(1,video.currentTime*fps/lastFrame);
      // Let the next paint consider sequential playback before requesting
      // another seek. Otherwise a rapid swipe can keep seeking indefinitely.
      refreshBuffer();
      if (!sequential) seek();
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
      p=timeAt(p);
      // Direct project links and a skipped opening never visit warmEntrance.
      // Open the same scroll buffer here, without loading a road for #contact.
      if (!lowMotion && !arrived && !frameWindow && stagedProfile !== profile &&
          !video.hasAttribute('src') && !failed) startWindow(Math.round(p*lastFrame));
      if (frameWindow && !lowMotion) {
        const frame = Math.round(p*lastFrame);
        const at = frameWindow.available(frame) ? frameWindow.seek(frame,p*lastFrame) : null;
        if (at != null) {
          // A freshly opened decoder starts at the garage. Its first seek
          // can still be pending when the new orientation's bytes arrive.
          if ((turnFrame || shown===null) && Math.abs(at-frame)>1)
            return sheetReady ? showTile(p) : null;
          if (arrived) frameWindow.rest();
          shown = frameWindow.displayed/lastFrame;
          return layer('film',shown);
        }
        // A very fast flick can outrun the stream. Keep the same transfer
        // alive while the atlas covers the missing part of the drive.
        if (frameWindow) {
          // A stationary link only needs its matching small photograph while
          // waiting for the requested keyframe, not the 9 megapixel swipe sheet.
          if (shown===null && !sheet && Math.abs(p-timeAt(stillProgress))<.6/lastFrame) {
            preparePhotographs();
            if (still?.naturalWidth) return showStop(stillIndex,stillProgress);
            if (!still?.complete) return null;
          }
          prepareSheet();
          if (sheetReady) return showTile(p);
          if (!sheetFailed) return shown == null ? null : layer('film',shown);
          frameWindow.release();
          frameWindow = null;
        }
      } else if (frameWindow) {
        // Clear the staged profile too, so restoring motion opens a new
        // window at the current shop instead of seeking an empty player.
        discardVideo();
      }
      // A seekable local film already includes every stop. Allocate the
      // photographic fallback only for direct links, streaming and errors.
      const local = !failed && video.src.startsWith('blob:');
      if (lowMotion || !local) preparePhotographs();
      if (arrived && !lowMotion && local && shown !== null) {
        stopCruise();
        if (shown < .95) {
          requested = lastFrame;
          seek();
        }
        return layer('film',shown);
      }
      // The last photographed stop is also the first frame of the cliff take.
      // Stop network range requests at the coast. Keep a local take paused
      // so decoder teardown doesn't block the first airborne frame.
      const photographReady = still?.complete && still.naturalWidth;
      const arrivalStill = arrived && (photographReady || !video.hasAttribute('src') && !still?.complete);
      if ((lowMotion || arrivalStill) && video.hasAttribute('src')) {
        discardVideo();
      }
      if (!lowMotion && !arrivalStill) {
        if (!stagedProfile || stagedURL || !video.readyState) prepareSheet();
        const nextFrame = Math.max(0, Math.min(lastFrame, Math.round(p*lastFrame)));
        if (nextFrame !== requested) {
          const now = performance.now(), elapsed = now-changedAt;
          // Let the sheet follow a rapid swipe. Resume fine seeking as soon
          // as it slows or rests, instead of aborting requests for past rooms.
          // Individual frame crossings alternate between 16 and 33 ms on
          // a 60 Hz screen. Measure across several frames so a steady pan
          // doesn't continually drop back to the fast-swipe sheet.
          const distance = Math.abs(nextFrame-sampledFrame);
          if (changedAt && elapsed < 240 && distance >= 7 && distance*1000 > 75*elapsed) movingUntil = now+100;
          if (!changedAt || elapsed >= 100 || distance >= 10) {
            changedAt = now;
            sampledFrame = nextFrame;
          }
          requested = nextFrame;
        }
        loadRoad();
        if (!sequential || !followScroll(p)) seek();
        if (turnFrame && shown===0 && requested>1) return sheetReady ? showTile(p) : null;
        // Keep the full-quality decoded frame during a short local seek.
        // A slow decoder or a jump across rooms still gets the swipe sheet.
        const localSeek = hasFrames(requested/fps) && performance.now()-seekStart < 95;
        if (shown !== null && (local || cruising || localSeek || Math.abs(shown-p) < (sheetReady ? 5/lastFrame : .12))) {
          return layer('film',shown);
        }
        // Do not flash the nearest still in the middle of a continuous swipe
        // when the paused-video fallback needs more time for a new frame.
        if (sheetReady && (!photographReady || Math.abs(p-timeAt(stillProgress)) > .55/lastFrame)) {
          return showTile(p);
        }
      }
      if (photographReady) return showStop(stillIndex,stillProgress);
      delete viewport.dataset.layer;
      return null;
    }
    function showStop(stillIndex,stillProgress) {
      if (shownStill !== stillIndex) {
        shownStill = stillIndex;
        photograph.style.backgroundPosition = (stillIndex%3*50) + '% ' + (Math.floor(stillIndex/3)*50) + '%';
      }
      return layer('stills',stillProgress);
    }
    function showTile(p) {
      const next = Math.round(p*lastTile);
      if (tile !== next) {
        stripView.style.backgroundPosition=(next%10*100/9)+'% '+(Math.floor(next/10)*100/9)+'%';
        tile = next;
      }
      return layer('scrub',next/lastTile);
    }
    function unavailable(lowMotion) {
      return Boolean((lowMotion || failed && sheetFailed) && still?.complete && !still.naturalWidth);
    }
    // Fetch while the opening is playing. The first scroll should never
    // need to start a range request or draw the atlas behind the garage.
    function startWindow(initialFrame=0) {
      stagedProfile = profile;
      stagedURL = '';
      frameWindow = window.createTakeWindow?.(video,source(),lastFrame+1,schedule,data=>{
        frameWindow = null;
        shown = null;
        stagedURL = window.reuseDriveTake(source(),data);
        loadRoad();
      },initialFrame);
    }
    function warmEntrance(width,height) {
      sizeForCapture(width,height);
      if (frameWindow || waitingForFilm || video.hasAttribute('src')) return;
      startWindow();
      if (frameWindow) return;
      const name = profile;
      waitingForFilm = true;
      window.stageDriveTake(source()).then(url => {
        if (profile !== name || stagedProfile !== name) return;
        waitingForFilm = false;
        stagedURL = url;
        loadRoad();
        if (!url.startsWith('blob:')) prepareSheet();
      });
    }
    function prime() {
      requested = 0;
      if (profile && stagedProfile !== profile && !video.hasAttribute('src') && !failed) startWindow();
      if (frameWindow) {
        const at = frameWindow.seek(0);
        if (at != null) {
          shown=at/lastFrame;
          layer('film',shown);
        }
        return;
      }
      if (stagedProfile !== profile || stagedURL) loadRoad();
      seek();
      if (shown === 0) {
        layer('film',0);
        lastScroll = performance.now();
        speed = lastPosition = 0;
      }
    }
    // Preserve the last displayed canvas while a project owns the screen.
    function rest() {
      stopCruise();
      frameWindow?.rest();
    }
    return {warmEntrance,prime,stopCruise,rest,sizeForCapture,display,release,unavailable,progress:() => displayedProgress,capture:() => captures[profile]};
  };
})();
