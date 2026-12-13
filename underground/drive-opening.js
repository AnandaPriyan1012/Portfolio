(() => {
  const section = document.getElementById('drive');
  const slot = section.querySelector('#native-stage');
  const sceneFrame = slot.content.querySelector('.garage-cover');
  const poster = section.querySelector('.garage-poster');
  const posterImage = poster.querySelector('img');
  const posterSource = poster.querySelector('source');
  const eyes = section.querySelector('#openingEyes');
  const stage = section.querySelector('.drive-frame');
  const film = section.querySelector('.departure-film');
  const passFilm = section.querySelector('.parked-pass');
  const still = section.querySelector('.drive-still');
  const tall = matchMedia('(max-aspect-ratio: 87/100)');
  const soundButton = section.querySelector('.departure-sound');
  const roadSound = document.getElementById('road-sound');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const reducedData = matchMedia('(prefers-reduced-data: reduce)');
  const saveData = () => reducedData.matches || navigator.connection?.saveData === true;
  const useStills = limitDrive;
  // The standard link favours uninterrupted motion. A visitor can also
  // request the WebGL camera on an integrated GPU or a touch device.
  const requestLive = entryParams.get('render') === 'live';
  let waitForSceneUntil = 0;
  const coverHash = () => ['#drive', '#garage-cover'].includes(location.hash);
  const directWork = !opensDrive;
  // During hash restoration some engines send a scroll event at y=0 before
  // positioning the road. Avoid a full garage download in that brief window.
  let landingOnRoad=directWork && /^#(?:stop-|about$|contact$|finale$|arrival$|project-index$|vallalar-gallery$|cinema(?:-seat)?$)/.test(location.hash);
  const navigation = performance.getEntriesByType('navigation')[0]?.type;
  const resumeReading = navigation === 'back_forward';
  let plateReady = false, plateVersion = 0;
  let phase = '', driveFrame = 0, driveProgress = 0, lastScenePosition = -1, lastAudioY = window.scrollY;
  let garageSettled = false, departureCovered = false;
  let bridge, sceneState = 'idle', sceneVisible = false, departureDecoded = false;
  let audioContext, audio, connecting, soundOn = false, soundChange = 0;
  const replay = section.querySelector('.opening-replay');
  const plateProof = section.querySelector('.plate-proof');
  const parkedIndex = section.querySelector('#parked-index');
  const driveCue = section.querySelector('.drive-cue');
  const automatic = () => phase === 'eyes' || phase === 'ignition' || phase === 'pass';
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  const clamp = value => Math.max(0, Math.min(1, value));
  const exhaustFilm = window.createExhaustFilm(section.querySelector('.exhaust-film'), tall, scheduleDrive);
  let parkedRevs = 0, holdingThrottle = false;

  function soundLabel() {
    soundButton.hidden = !AudioContextClass || !section.hasAttribute('data-scroll');
    roadSound.hidden = !AudioContextClass;
    for (const control of [soundButton, roadSound]) {
      control.setAttribute('aria-pressed', String(soundOn));
      control.textContent = (control === roadSound ? 'Engine ' : 'Sound ') + (soundOn ? 'on' : 'off');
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
        .then(async ([, {connectDeparture}]) => {
          if (change !== soundChange) return null;
          const engine = connectDeparture(audioContext, soundDistance());
          await engine.ready;
          if (change !== soundChange) return null;
          audio = engine;
          const flight=window.APRoad?.flightProgress();
          if (flight!=null) audio.flight(flight);
          else if (phase==='ignition' || (phase==='pass' && passFilm.currentTime<.33)) audio.ignition();
          else if (phase!=='eyes' && !holdingThrottle) audio.idle();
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
    if (departureCovered || !Number.isFinite(film.duration) || film.seeking) return;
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
  let stagedDeparture = '', departureURL = '', departureFrames;
  let firstPaintPending = false;
  const departureFile = () => 'garage/art/departure-' + (tall.matches ? 'tall' : 'wide') + '.mp4';
  function warmDrive() {
    if (sceneState !== 'idle' || firstPaintPending || document.hidden || useStills() || saveData() ||
        !automatic() || !window.stageDriveTake || !window.APRoad) return;
    // Some WebKit players report HAVE_ENOUGH_DATA with no buffered ranges.
    // Do not make the first swipe pay for both films in that case.
    const ranges = passFilm.buffered;
    const buffered = ranges.length && ranges.end(ranges.length-1) >= passFilm.duration-.1;
    if (!buffered && (ranges.length || passFilm.readyState < HTMLMediaElement.HAVE_ENOUGH_DATA)) return;
    // Fill the touch decoder as soon as the pass is safe. Avoid competing
    // with the wink on devices which are preparing the real-time camera.
    if (phase === 'eyes' && accelerated == null) return;
    if (accelerated) return;
    sceneState = 'recorded';
    stageDeparture();
    // With frame decoding, the door stages the road after the bulk of the
    // departure is buffered. Other players can warm behind the orbit.
    if (departureFrames) return;
    if (phase !== 'eyes') window.APRoad.warmEntrance();
    else setTimeout(() => {
      if (sceneState !== 'recorded' || useStills() || saveData()) return;
      window.APRoad.warmEntrance();
      if (phase === 'rear') window.APRoad.primeEntrance();
    },360);
  }
  function stageDeparture() {
    const file = departureFile();
    stagedDeparture = file;
    departureURL = '';
    departureFrames = window.createTakeWindow?.(film,file,181,scheduleDrive,data=>{
      departureFrames = null;
      departureURL = window.reuseDriveTake(file,data);
      if (!useStills()) loadDeparture();
    },0,()=>{
      if (stagedDeparture !== file || (!automatic() && phase !== 'rear') || useStills() || saveData()) return;
      window.APRoad.warmEntrance();
      if (phase === 'rear') window.APRoad.primeEntrance();
    });
    if (!departureFrames) window.stageDriveTake(file).then(url => {
      if (film.hasAttribute('src') || useStills() || file !== departureFile()) return;
      departureURL = url;
      loadDeparture();
    });
  }
  let accelerated = requestLive ? typeof WebGL2RenderingContext !== 'undefined' :
    matchMedia('(pointer: coarse)').matches ? false : null;
  passFilm.addEventListener('canplaythrough', warmDrive);
  passFilm.addEventListener('progress', warmDrive);
  film.addEventListener('error', () => {
    if (departureURL && film.src === departureURL && departureURL.startsWith('blob:')) {
      departureURL = stagedDeparture = '';
      loadDeparture();
    }
  });
  let orbitFile = '';
  // Paused MP4s can stop downloading seconds before the end of the orbit.
  // Fetch the complete short take while the matrix plays. Keep HTTP playback
  // for browsers which reject blob video and for constrained connections.
  function loadOrbit() {
    const file = 'garage/art/pass-' + (tall.matches ? 'tall' : 'wide') + '.mp4';
    if (file === orbitFile) return;
    orbitFile = file;
    const choose = url => {
      if (file !== orbitFile) return;
      passFilm.poster = tall.matches ? ignitionFrames.tall : ignitionFrames.wide;
      passFilm.preload = 'auto';
      passFilm.src = url;
      passFilm.load();
    };
    const pending = openingFetch;
    openingFetch = null;
    if (pending?.file === file) {
      pending.data.then(blob => choose(blob ? window.reuseDriveTake(file,blob) : file));
    } else {
      pending?.controller.abort();
      if (bufferOrbit && window.stageDriveTake) window.stageDriveTake(file, 'high').then(choose);
      else choose(file);
    }
  }
  passFilm.addEventListener('error', () => {
    if (orbitFile && passFilm.src.startsWith('blob:')) {
      passFilm.src = orbitFile;
      passFilm.load();
    }
  });
  function loadDeparture() {
    const file = departureFile();
    const src = departureURL && file === stagedDeparture ? departureURL : file;
    if (film.getAttribute('src') === src) return;
    departureDecoded = false;
    film.poster = file.replace('.mp4','.webp');
    film.preload = 'auto';
    film.src = src;
    film.load();
  }
  // Never synchronously create and tear down a second graphics context during
  // the wink. Allow the recorded take to start if no adapter answers quickly.
  async function chooseRenderer() {
    if (accelerated == null) {
      const timer = setTimeout(() => {
        if (accelerated == null) { accelerated = false; warmDrive(); }
      }, 240);
      let adapter;
      try { adapter = await window.apCameraAdapter?.(); } catch {}
      clearTimeout(timer);
      if (accelerated != null) return;
      const info = adapter?.info;
      accelerated = Boolean(info && !info.isFallbackAdapter &&
        /^(nvidia|amd|apple)$/i.test(info.vendor) &&
        !/integrated|radeon\(tm\) graphics/i.test(info.description || ''));
    }
    if (phase !== 'eyes' || sceneState !== 'idle') return;
    if (accelerated) prepareScene();
    else warmDrive();
  }
  function prepareScene() {
    if (sceneState !== 'idle' || useStills()) return;
    if (!sceneFrame.hasAttribute('src')) {
      if (saveData() || (!requestLive && /2g|3g/.test(navigator.connection?.effectiveType || '')) || !accelerated) {
        sceneState = 'recorded';
        return;
      }
      // Only start the full room on a hardware renderer with bandwidth to spare.
      // Don't create a blank child document on phones or during the dot reveal.
      sceneFrame.setAttribute('src', sceneFrame.dataset.src + (fullDrive ? '&full-motion' : ''));
      slot.replaceWith(sceneFrame);
      return;
    }
    if (!bridge) return;
    sceneState = 'loading';
    bridge.prepare().then(() => {
      if (sceneState === 'loading') {
        sceneState = 'ready';
        if (phase === 'eyes' || phase === 'ignition') bridge.show(-2);
      }
      scheduleDrive();
    }).catch(() => { sceneState = 'failed'; scheduleDrive(); });
  }
  function showCover() {
    if (sceneVisible) bridge.cover();
    sceneVisible = false;
    lastScenePosition = -1;
    bridge?.animatePortrait(false);
    delete sceneFrame.dataset.scene;
    delete section.dataset.driving;
    passFilm.style.opacity = '0';
    film.style.opacity = '0';
  }
  const stills = [
    [0, 'pass', 'The headlights and front quarter of the parked M4.'],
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
    sceneFrame.dataset.scene = '';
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
  // A wheel notch or a short flick can cover many captured frames in one
  // event. Ease only the lens. Native page position and direct links stay exact.
  let cameraY = scrollY, inputY = cameraY, wheelUntil = 0, cameraTime = 0, following = false;
  const strokes = [];
  let exposure = 106;
  window.addEventListener('wheel', event => {
    if (!event.ctrlKey && phase === 'rear' && !useStills() && !document.querySelector('dialog[open]') &&
        event.deltaY) {
      exposure = !event.deltaMode && Math.abs(event.deltaY)<45 ? 75 : 106;
      wheelUntil = performance.now()+320;
    }
  },{passive:true});
  window.addEventListener('touchmove',event=>{
    if(phase==='rear' && !useStills() && event.touches.length===1 &&
       !document.querySelector('dialog[open]')) {
      exposure = 72;
      wheelUntil=performance.now()+640;
    }
  },{passive:true});
  function resetCamera() {
    wheelUntil = cameraTime = 0;
    following = false;
    inputY = cameraY = scrollY;
    strokes.length = 0;
    section.removeAttribute('data-pin-lens');
  }
  // A second finger stroke often begins before the preceding flick settles.
  // Keep the lens continuous across strokes. Navigation remains immediate.
  for (const type of ['keydown','hashchange','visibilitychange']) {
    window.addEventListener(type, resetCamera, {passive:true});
  }
  window.addEventListener('pointerdown',event=>{
    if (event.pointerType !== 'touch') resetCamera();
  },{passive:true});
  window.APDriveRoad = {
    resetCamera,
    flightAudio:u=>audio?.flight(u),
    cameraPosition(now,request) {
      const y = Math.max(0,scrollY), delta = y-cameraY;
      if ((!following && now >= wheelUntil) || (inputY === y && Math.abs(delta)<.45)) {
        inputY = cameraY = y;
        strokes.length = 0;
        following = false;
      } else {
        following = true;
        if (now !== cameraTime) {
          const elapsed=now-cameraTime;
          const dt=elapsed>140||elapsed<=0?16.67:Math.min(50,elapsed);
          // A wheel notch spans 7–12 source frames. Distribute its distance
          // over a short, finite exposure with a continuous braking curve.
          // Consecutive impulses overlap, including reversals and touch inertia.
          if (inputY !== y) {
            strokes.push({time:now-dt, distance:y-inputY, span:exposure});
            inputY=y;
          }
          let aim=y;
          for (let i=strokes.length-1;i>=0;i--) {
            const s=strokes[i], u=(now-s.time)/s.span;
            if (u>=1) { strokes.splice(0,i+1); break; }
            const residual=(1-u)*(1-u)*(1+1.38*u);
            aim-=s.distance*residual;
          }
          // Follow continuous swipes closely. A fast wheel fling cannot
          // leave the lens several rooms behind when the hand stops.
          const jump=Math.max(0,Math.abs(delta)/innerHeight-.12);
          const cap=dt*innerHeight*(.0018+Math.min(.0078,jump*.016));
          cameraY+=Math.max(-cap,Math.min(cap,aim-cameraY));
        }
        request();
      }
      // Native scroll can leave the sticky runway before the lens reaches
      // the shutter. Keep its picture pinned until the street takes over.
      section.toggleAttribute('data-pin-lens',following && y>1.8*innerHeight && cameraY<1.82*innerHeight);
      cameraTime = now;
      return cameraY;
    },
    coastReady:() => sceneFrame.contentDocument?.documentElement.hasAttribute('data-coast-ready') === true,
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
        sceneFrame.dataset.scene = '';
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
  let lensWidth=0, lensInset=0, lensFit=1, gateZoom=0, gateRise=0;
  function fitDeparture() {
    // The two portrait cameras have the same horizontal lens, but the road
    // sensor is a little shorter. Match their visible fields at the shutter.
    const w=stage.clientWidth, h=stage.clientHeight;
    // Frame zero of each rear camera, cropped by object-position: 75% 50%.
    // Only remeasure when fitting the lens, never during the drive.
    const ratio = tall.matches ? 630/1198 : 1.6;
    const sensorWidth = Math.max(w, h * ratio);
    const plateX = w*.75 + sensorWidth * (tall.matches ? -.006 : .08);
    const plateY = h*.5 + sensorWidth / ratio * (tall.matches ? -.039 : .06);
    plateProof.style.left = plateX + 'px';
    plateProof.style.top = plateY + 'px';
    plateProof.style.width = sensorWidth * (tall.matches ? .145 : .124) + 'px';
    plateProof.style.height = sensorWidth * .046 + 'px';
    const visibleWidth=Math.max(w,h*624/1144);
    gateZoom=tall.matches ? visibleWidth/Math.max(w,h*630/1198)-1 : 0;
    gateRise=tall.matches ? .06*visibleWidth*(1198/630-1144/624) : 0;
  }
  function lineUpShutter(surface) {
    if (!gateRise && !surface.style.transform) return;
    const t=clamp((driveProgress-.14)/.65);
    const ease=t*t*(3-2*t);
    surface.style.transform=gateRise && ease ?
      'translateY('+(ease*gateRise)+'px) scale('+(1+ease*gateZoom)+')' : '';
  }
  function fitOptics(){
    fitDeparture();
    const w=stage.clientWidth;
    lensWidth=Math.max(w,stage.clientHeight*(tall.matches?630/1198:1.60));
    lensFit=Math.min(1,w/(.878*lensWidth));
    lensInset=.25*(w-lensWidth);
    poster.style.setProperty('--optic-fit',lensFit);
    frameLens(0);
  }
  function frameLens(u){
    const t=clamp(u*2);
    const pan=t*t*(3-2*t);
    passFilm.style.transform='translateX('+(pan*lensInset)+'px) scale('+(lensFit+(1-lensFit)*pan)+')';
  }
  function paintPass(position, opacity, manual) {
    const frame=position*331;
    // -2 to -1 lights the locked 3D car. The next 272 samples follow
    // the exact camera coordinates used by driveCamera in the live garage.
    const u=frame<=60?-2+frame/60:-1+(frame-60)/271;
    if (sceneState === 'idle') warmDrive();
    if (manual || position > .8) prepareScene();
    if (manual && sceneState === 'ready') {
      nativeFrame(u, opacity);
      return;
    }
    frameLens(u+1);
    if (!manual) {
      still.hidden = true;
      if (passFilm.readyState < 2 || passFilm.seeking) return;
      passFilm.style.opacity = String(opacity);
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
    // The road replaces the picture at the cut. Only its labels continue
    // fading in. Stop seeking the outgoing movie even with sound enabled.
    const camera = window.APDriveRoad.cameraPosition(now,scheduleDrive);
    const covered = window.APRoad?.coversGarage(camera);
    departureCovered = !!covered;
    if (covered) departureFrames?.rest();
    if (covered && phase === 'rear' && !audio) {
      driveProgress = section.hasAttribute('data-scroll') ? 1 : 0;
      if (!garageSettled) {
        rev.setAvailable(false);
        replay.hidden = driveCue.hidden = plateProof.hidden = parkedIndex.hidden = true;
        garageSettled = true;
      }
      return;
    }
    garageSettled = false;
    const box = covered ? null : section.getBoundingClientRect();
    const progress = covered ? 1 : clamp((camera-scrollY-box.top) / Math.max(1, section.offsetHeight - stage.offsetHeight));
    const active = section.hasAttribute('data-scroll');
    const visible = !covered && canSeeGarage(box, false);
    driveProgress = phase === 'rear' && active ? progress : 0;
    const u = driveProgress * 1.60;
    const parked = phase === 'rear' && active && visible && camera <= 1 && window.scrollY <= 1;
    rev.setAvailable(parked);
    replay.hidden = !parked;
    driveCue.hidden = !parked;
    // Keep the original focus target available behind a modal. The HTML
    // dialog makes the rest of the document inert until it closes.
    const atPlate = phase === 'rear' && active && !covered && camera <= 1 && window.scrollY <= 1;
    plateProof.hidden = !atPlate;
    parkedIndex.hidden = !atPlate;
    if (audio) {
      const road = window.APRoad;
      const along = road?.progress();
      if (!active || document.hidden || document.querySelector('dialog[open]')) audio.park(soundDistance());
      else if (along >= road?.arrivalProgress) {
        const jump=road.flightProgress();
        if (jump!=null) audio.flight(jump);
      } else if (along > 0) {
        if (lastAudioY !== window.scrollY) audio.drive(1.294545+along*7.5,true,road.listeningAt(along));
      } else if (visible && (lastAudioY !== window.scrollY || u>0)) audio.drive(u);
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
    // Deep links may reach the work before the garage has mounted.
    if (!visible || !poster.querySelector('img[src]') || !eyes.hidden) return;
    section.toggleAttribute('data-driving', progress > 0);
    prepareScene();
    if (sceneState === 'recorded' && (departureFrames || !film.hasAttribute('src')) &&
        stagedDeparture !== departureFile()) {
      departureFrames?.release();
      stageDeparture();
    }
    if (sceneState === 'ready' && !exhaustFilm.active) {
      nativeFrame(u, 1);
    } else if (departureFrames?.ready() && departureFrames.seek(Math.round(driveProgress*180),driveProgress*180) != null) {
      lineUpShutter(departureFrames.canvas);
      departureFrames.canvas.hidden = false;
      film.style.opacity = passFilm.style.opacity = '0';
    } else if ((u === 0 || departureFrames || (stagedDeparture && !departureURL)) && passFilm.ended) {
      // Stay on the end of the orbit until the first parked frame is decoded.
      frameLens(1);
      lineUpShutter(film);
      passFilm.style.opacity = departureDecoded ? '0' : '1';
      film.style.opacity = departureDecoded ? '1' : '0';
      if (departureDecoded) seekDrive();
    } else if (departureFrames || (stagedDeparture && !departureURL && !film.hasAttribute('src'))) {
      // Returning from a project before the orbit has played. Keep the
      // matching garage still until the first requested frame can be drawn.
      showStill(driveProgress > .5 ? .78 : .53);
    } else {
      departureFrames?.release();
      departureFrames = null;
      loadDeparture();
      lineUpShutter(film);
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
    if (quiet && soundOn) mute();
    soundLabel();
    scheduleDrive();
  }

  function canSeeGarage(box = section.getBoundingClientRect(), roadCovers = window.APRoad?.coversGarage()) {
    return box.bottom > 1 && box.top < innerHeight && !document.hidden &&
      !document.querySelector('dialog[open]') && !roadCovers;
  }
  function decodePlate() {
    const version = ++plateVersion;
    plateReady = false;
    const ready = () => {
      if (version !== plateVersion || !posterImage.naturalWidth) return;
      plateReady = true;
    };
    if (posterImage.decode) posterImage.decode().then(ready, () => {
      if (posterImage.complete) ready();
    });
    else if (posterImage.complete) ready();
  }
  function mountPlate() {
    if (posterImage.hasAttribute('src')) return;
    posterSource.srcset = ignitionFrames.tall;
    posterImage.src = ignitionFrames.wide;
    decodePlate();
  }
  posterImage.addEventListener('load', decodePlate);
  posterImage.addEventListener('error', () => {
    ++plateVersion;
    if (posterImage.getAttribute('src') === ignitionFrames.wide) {
      posterSource.srcset = 'garage/art/pass-tall.webp';
      posterImage.src = 'garage/art/pass-wide.webp';
    } else {
      plateReady = true;
      if (automatic()) loadOrbit();
    }
  });
  sceneFrame.addEventListener('load', () => {
    const liveStage = sceneFrame.contentDocument?.getElementById('stage');
    if (!liveStage) return;
    bridge = sceneFrame.contentWindow.apGarageDrive;
    bridge?.animatePortrait(false);
    if(bridge && automatic()) prepareScene();
    sceneFrame.contentWindow.addEventListener('ap-drive-context-lost', () => {
      if (sceneVisible) bridge.cover();
      sceneState = 'failed';
      sceneVisible = false;
      window.dispatchEvent(new Event('ap-road-context-lost'));
      delete sceneFrame.dataset.scene;
      scheduleDrive();
    });
    scheduleDrive();
  });
  function readyToWink() {
    if (sceneState === 'ready') return true;
    const waiting = requestLive && (sceneState === 'idle' || sceneState === 'loading') &&
      performance.now() < waitForSceneUntil;
    return plateReady && !waiting;
  }
  const playback = createOpeningPlayback({film:passFilm, onPhase:setPhase, paintPass, plateReady:readyToWink,
    nativeReady:() => sceneState==='ready' && !useStills()});
  let wheelQuietUntil = 0, wheelTimer = 0, gatedTouch = false;
  const heldKeys = new Set();
  function setPhase(next) {
    phase = section.dataset.phase = next;
    if (next!=='eyes') {
      window.dispatchEvent(new Event('ap-camera-warm'));
      window.dispatchEvent(new Event('ap-motion-warm'));
    }
    if (next !== 'rear' && departureFrames) departureFrames.canvas.hidden = true;
    if (next === 'rear' && sceneState === 'recorded') window.APRoad?.primeEntrance();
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
    if (next === 'eyes') {
      showCover();
      still.hidden = true;
      eyes.hidden = false;
      fitOptics();
      mountPlate();
      if (!useStills()) {
        // Let the first AP frame reach the screen before creating additional
        // video decoders or asking the browser for the 3D graphics adapter.
        firstPaintPending = true;
        waitForSceneUntil = requestLive ? performance.now()+14500 : 0;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (phase === "eyes") loadOrbit();
          firstPaintPending = false;
          if (phase === 'eyes' && sceneState === 'idle') chooseRenderer();
        }));
      }
    } else if (next === 'ignition') {
      mountPlate();
      audio?.ignition();
      warmDrive();
      setTimeout(() => { if (phase === 'ignition') eyes.hidden = true; }, 280);
    } else {
      eyes.hidden = true;
    }
    scheduleDrive();
  }
  function skipOpening() {
    playback.stop();
    setPhase(useStills() ? 'stills' : 'rear');
  }
  window.addEventListener('pageshow', event => {
    if (automatic() && !useStills()) window.scrollTo(0, 0);
    else if (!directWork && canSeeGarage()) mountPlate();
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
    if (covered) landingOnRoad=false;
    if (!covered && !landingOnRoad && canSeeGarage(undefined, false)) mountPlate();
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
    if (coverHash() && !history.state?.apListing?.garage) playback.play(useStills());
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
      if (window.scrollY <= 1 && !document.querySelector('dialog[open]') && canSeeGarage()) playback.play();
      else setPhase('rear');
    }
  }
  window.addEventListener('ap-motion-change', changePreference);
  reduced.addEventListener('change', changePreference);
  reducedData.addEventListener('change', changePreference);
  navigator.connection?.addEventListener?.('change', changePreference);
  function resetDriveState() {
    resetApproachFrames();
    lastAudioY = window.scrollY;
    audio?.park(soundDistance());
    scheduleDrive();
  }
  // On mobile the opening can switch from 100svh to a fixed, full-height
  // camera after the first measurement without firing a window resize.
  let lensW=0,lensH=0;
  function refitStage() {
    const w=stage.clientWidth, h=stage.clientHeight;
    if (!w || !h || (w===lensW && h===lensH)) return;
    // Browser controls sliding out during a phone swipe can fire dozens of
    // resize events. Only a change to the actual lens should end the gesture.
    if (lensW && lensH) resetCamera();
    lensW=w;
    lensH=h;
    if (automatic()) fitOptics();
    else fitDeparture();
  }
  if (window.ResizeObserver) new ResizeObserver(refitStage).observe(stage);
  else window.addEventListener('resize', refitStage);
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
  // Modal projects can cover either the parked car or the street. Give
  // their soundtrack the room and resume the drive on return.
  function coverCamera() {
    const obscured = document.hidden || !!document.querySelector('#detail[open],#route-directory[open],#vallalar-walk[open]');
    if (obscured) departureFrames?.rest();
    window.APRoad?.overlayChanged(obscured);
    scheduleDrive();
  }
  document.addEventListener('visibilitychange', coverCamera);
  const projects = new MutationObserver(coverCamera);
  for (const sheet of document.querySelectorAll('#detail, #route-directory, #vallalar-walk')) {
    projects.observe(sheet, {attributes:true, attributeFilter:['open']});
  }
  syncTravel();
  if (!window.ResizeObserver && (directWork || resumeReading)) fitDeparture();
  if (!directWork && !resumeReading && !quietRoute) playback.play(useStills());
  else {
    skipOpening();
    if (landingOnRoad) requestAnimationFrame(()=>requestAnimationFrame(()=>{landingOnRoad=false;}));
  }
})();
