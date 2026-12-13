// The dot screen and live renderer advance only on visible frames. The
// matching 60 Hz capture owns its own clock when used instead of WebGL.
function createOpeningPlayback({film, onPhase, paintPass, plateReady, nativeReady}) {
  const ignitionHold = 245;
  const passDuration = 332 * 1000 / 60;
  // A slow paint may cross an entire pose. Still show both open lamps,
  // the closed right lamp, and the reopened pair before leaving the canvas.
  const lampPoses = [.37, .61, .90];
  let nextPose = 0, quiet = false, awaitingPlate = true;
  let phase = '', frame = 0, elapsed = 0, previousTime = null, lamps;
  let stalled = 0, lastMediaTime = 0, manual = '', manualPosition = 0;
  let generation = 0, warmup = '', firstPicture = false;

  function enter(next) {
    phase = next;
    elapsed = 0;
    previousTime = null;
    onPhase(next);
  }
  function startFilm(warm = false) {
    const current = generation;
    if (warm) warmup = 'pending';
    film.play().then(() => {
      if (warm && current === generation && phase === 'ignition' && !document.hidden) {
        // The native decoder may advance before its playing promise resolves.
        // Rewind this covered warm-up so the reveal has the original first frame.
        film.pause();
        if (film.currentTime > 0) film.currentTime = 0;
        warmup = 'rewound';
      }
    }).catch(error => {
      if (current !== generation || document.hidden || !film.paused) return;
      if (phase === 'ignition') warmup = error.name === 'AbortError' ? '' : 'blocked';
      else if (phase === 'pass' && error.name !== 'AbortError') manual = film.readyState >= 2 ? 'seek' : 'stills';
    });
  }
  function openingBuffered() {
    if (film.readyState < 2 || film.seeking) return false;
    const need = Math.min(1.1, film.duration || 1.1);
    for (let i = 0; i < film.buffered.length; i++) {
      if (film.buffered.start(i) < .09 && film.buffered.end(i) >= need) return true;
    }
    return film.readyState >= 3 && !film.buffered.length;
  }
  function tick(now) {
    frame = 0;
    if (!phase || document.hidden) return;
    const delta = previousTime === null ? 0 : now - previousTime;
    previousTime = now;
    // A blocked main thread or a newly foregrounded tab must not use up
    // the dot morph, wink or ignition while those frames are invisible.
    elapsed += Math.min(delta, 80);
    if (phase === 'eyes') {
      // If the connection is unusually slow, wait with both lamps open before
      // the wink. Once it starts, the unlit 3D frame is ready.
      if (awaitingPlate && elapsed >= 1520) {
        if (quiet || plateReady()) awaitingPlate = false;
        else elapsed = 1520;
      }
      let progress = Math.min(1, elapsed / headlightScreenDuration);
      if (nextPose < lampPoses.length && progress >= lampPoses[nextPose]) progress = lampPoses[nextPose++];
      lamps?.draw(progress, quiet);
      // Stage decoders during the stationary, open-eye hold. Downloads run
      // throughout the morph. Skipping the opening releases the same gate.
      if (progress===lampPoses[0]) window.dispatchEvent(new Event('ap-camera-warm'));
      if (progress===lampPoses[1]) window.dispatchEvent(new Event('ap-motion-warm'));
      if (progress === 1 || (!lamps && (quiet || plateReady()))) {
        if (quiet) { stop(); onPhase('stills'); return; }
        enter('ignition');
      }
    } else if (phase === 'ignition') {
      // The poster and the first frame are the same unlit M4. Put its
      // decoded frame on screen before starting the clock so compositing
      // and the headlights don't have to start on the same paint.
      if (!firstPicture && !warmup && !nativeReady() && film.currentTime < .01 && openingBuffered()) {
        paintPass(0,1);
        firstPicture = true;
      }
      if (elapsed >= ignitionHold) {
        const firstFrame = !film.seeking && film.readyState >= 2;
        if (nativeReady()) {
          film.pause();
          manual = 'native';
          enter('pass');
        } else if (warmup === 'rewound' && firstFrame) {
          // Give the compositor one paint with the paused, decoded first frame.
          warmup = 'ready';
        } else if (warmup !== 'pending' && (openingBuffered() || ((warmup === 'ready' || warmup === 'blocked') && firstFrame))) {
          enter('pass');
          if (warmup === 'blocked') manual = 'seek';
          else startFilm();
        } else if (film.error || elapsed >= ignitionHold + 7000) {
          film.pause();
          manual = 'stills';
          enter('pass');
        } else if (!warmup && film.hasAttribute('src') && !film.src.startsWith('blob:')) {
          // A cellular browser may suspend a paused video after its first
          // range probe. Request real playback under the unlit first frame.
          startFilm(true);
        }
      }
    } else if (phase === 'pass') {
      if (manual === 'native' && nativeReady()) {
        const position = Math.min(1,elapsed / passDuration);
        paintPass(position,1,'native');
        if (position === 1) { finish(); return; }
        frame=requestAnimationFrame(tick);
        return;
      }
      if(manual === 'native'){
        manualPosition=Math.min(1,elapsed/passDuration);
        manual=film.readyState>=2?'seek':'stills';
      }
      const mediaTime = film.currentTime;
      const mediaPosition = Number.isFinite(film.duration) && film.duration > 0 ? mediaTime / film.duration : 0;
      stalled = mediaTime > lastMediaTime + .001 ? 0 : stalled + delta;
      lastMediaTime = mediaTime;
      if (!manual && (film.error || stalled > 7000)) {
        manual = 'stills';
        manualPosition = mediaPosition;
        film.pause();
      }
      if (manual === 'seek' && stalled > 3500) manual = 'stills';
      if (manual === 'stills' || (manual === 'seek' && !film.seeking && film.readyState >= 2)) {
        manualPosition = Math.min(1, Math.max(manualPosition, mediaPosition) + Math.min(delta, 80) / passDuration);
      }
      const position = manual ? manualPosition : mediaPosition;
      const fade = firstPicture ? 1 : Math.min(1, position * passDuration / 80);
      paintPass(position, fade * fade * (3 - 2 * fade), manual);
      if (position >= 1 || (!manual && film.ended)) { finish(); return; }
    }
    frame = requestAnimationFrame(tick);
  }
  function stop() {
    generation++;
    phase = '';
    cancelAnimationFrame(frame);
    frame = 0;
    film.pause();
  }
  function finish() {
    stop();
    onPhase('rear');
  }
  function play(reduceMotion = false) {
    stop();
    quiet = reduceMotion;
    warmup = '';
    firstPicture = false;
    stalled = lastMediaTime = manualPosition = 0;
    manual = '';
    awaitingPlate = true;
    nextPose = 0;
    enter('eyes');
    if (film.readyState >= 1 && film.currentTime > 0) film.currentTime = 0;
    if (!lamps) {
      try { lamps = createHeadlightScreen(); } catch { lamps = null; }
    }
    lamps?.draw(0, quiet);
    if (!document.hidden) frame = requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange', () => {
    if (!phase) return;
    cancelAnimationFrame(frame);
    previousTime = null;
    if (document.hidden) {
      film.pause();
      if (phase === 'ignition' && warmup === 'pending') warmup = '';
    }
    else {
      if (phase === 'pass' && !manual) startFilm();
      frame = requestAnimationFrame(tick);
    }
  });
  return {play, stop};
}
