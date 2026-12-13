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
  let streamStart = 0, holdStart = 0, lampPulse;
  function stopPulse() {
    lampPulse?.cancel();
    lampPulse = null;
  }
  film.addEventListener('loadstart', () => {
    streamStart = 0;
    if (phase === 'eyes' || phase === 'ignition') {
      generation++;
      warmup = '';
      if (film.playbackRate !== 1) film.playbackRate = 1;
    }
  });

  function enter(next) {
    phase = next;
    elapsed = 0;
    previousTime = null;
    onPhase(next);
  }
  function resetStream() {
    film.pause();
    if (film.playbackRate !== 1) film.playbackRate = 1;
    if (film.currentTime > 0) film.currentTime = 0;
    warmup = 'rewound';
  }
  function startFilm(warm = false) {
    const current = generation;
    if (warm) {
      warmup = 'pending';
      film.playbackRate = .25;
    }
    film.play().then(() => {
      if (warm && current === generation && (phase === 'eyes' || phase === 'ignition') && !document.hidden) {
        warmup = 'filling';
      }
    }).catch(error => {
      if (current !== generation || document.hidden || !film.paused) return;
      if (warm) film.playbackRate = 1;
      if (phase === 'eyes' || phase === 'ignition') warmup = error.name === 'AbortError' ? '' : 'blocked';
      else if (phase === 'pass' && error.name !== 'AbortError') manual = film.readyState >= 2 ? 'seek' : 'stills';
    });
  }
  function openingBuffered(now, lead = 0) {
    if (film.readyState < 2 || film.seeking) return false;
    const duration = film.duration || passDuration / 1000;
    const ranges = film.buffered;
    for (let i = 0; i < ranges.length; i++) {
      if (ranges.start(i) >= .09) continue;
      const end = ranges.end(i);
      if (end >= duration - .04) return true;
      if (end < (lead ? .3 : 1.1)) return false;
      // For a streaming orbit, reserve headroom for the larger frames as
      // the camera rounds the car. A fast start probe alone isn't a buffer.
      const seconds = (now - streamStart) / 1000;
      // The still, unlit first second is cheaper than the moving camera.
      const rate = (end - Math.min(.24, Math.max(0, 2 - end))) / Math.max(1, seconds);
      return !streamStart || end + (.85 * duration + lead) * rate >= duration;
    }
    return film.readyState >= 3 && !ranges.length && (!streamStart || now - streamStart > 600);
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
      // A cellular browser may suspend preload after one range probe.
      // Let the muted decoder advance slowly behind the dots only on a
      // short buffer. Rewind it before showing the full-rate 60 fps pass.
      if (!quiet && !streamStart && !warmup && film.readyState >= 2 && !nativeReady() &&
          !connection?.saveData && !reducedTransfer.matches && !film.src.startsWith('blob:')) {
        streamStart = now;
        if (!openingBuffered(now)) startFilm(true);
      }
      if (warmup === 'filling') {
        const complete = film.buffered.length && film.buffered.start(0) < .09 &&
          film.buffered.end(0) >= film.duration - .04;
        if (complete || nativeReady() || film.ended || (elapsed >= 3500 && openingBuffered(now))) resetStream();
      }
      // If the connection is unusually slow, wait with both lamps open before
      // the wink. Once it starts, the unlit 3D frame is ready.
      if (awaitingPlate && elapsed >= 1520) {
        if (!holdStart) holdStart = now;
        const filling = streamStart && warmup === 'filling' && now - holdStart < 7000 &&
          !nativeReady() && !openingBuffered(now, 2.65);
        if (quiet || (plateReady() && !filling)) {
          awaitingPlate = false;
          stopPulse();
        } else {
          elapsed = 1520;
          // Let the LEDs breathe during a slow transfer without redrawing
          // the dot matrix or stretching the actual wink.
          if (filling && !lampPulse && now - holdStart > 260) {
            lampPulse = document.getElementById('openingEyes')?.animate?.(
              [{opacity:1},{opacity:.82},{opacity:1}],
              {duration:1800,iterations:Infinity,easing:'ease-in-out'});
          }
        }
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
      const buffered = warmup === 'ready' || openingBuffered(now);
      if (!firstPicture && !nativeReady() && film.paused && film.currentTime < .01 && buffered) {
        paintPass(0,1);
        firstPicture = true;
      }
      if (warmup === 'filling' && (buffered || elapsed >= 5850 || film.ended || nativeReady())) {
        resetStream();
      }
      if (elapsed >= ignitionHold) {
        const firstFrame = !film.seeking && film.readyState >= 2;
        if (nativeReady()) {
          film.pause();
          if (film.playbackRate !== 1) film.playbackRate = 1;
          manual = 'native';
          enter('pass');
        } else if (warmup === 'rewound' && firstFrame) {
          // Give the compositor one paint with the paused, decoded first frame.
          warmup = 'ready';
        } else if (firstFrame && warmup !== 'pending' && warmup !== 'filling' &&
                   (buffered || warmup === 'blocked' || elapsed > 6300)) {
          enter('pass');
          if (warmup === 'blocked') manual = 'seek';
          else startFilm();
        } else if (film.error || elapsed >= ignitionHold + 7000) {
          film.pause();
          manual = 'stills';
          enter('pass');
        } else if (!warmup && film.hasAttribute('src') && !film.src.startsWith('blob:')) {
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
    stopPulse();
    phase = '';
    cancelAnimationFrame(frame);
    frame = 0;
    film.pause();
    if (film.playbackRate !== 1) film.playbackRate = 1;
  }
  function finish() {
    stop();
    onPhase('rear');
  }
  function play(reduceMotion = false) {
    stop();
    quiet = reduceMotion;
    warmup = '';
    streamStart = 0;
    holdStart = 0;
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
      if (warmup === 'filling' || warmup === 'pending') {
        generation++;
        resetStream();
        warmup = '';
        streamStart = 0;
      }
    }
    else {
      if (phase === 'pass' && !manual) startFilm();
      frame = requestAnimationFrame(tick);
    }
  });
  return {play, stop};
}
