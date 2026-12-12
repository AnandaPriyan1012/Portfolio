// The lamps and portrait use a visible-page clock. The filmed camera move
// uses its own media clock so a slow frame cannot cut the shot short.
function createOpeningPlayback({film, onPhase, paintPass, portraitReady}) {
  const portraitHold = 1370;
  const passDuration = 272 * 1000 / 60;
  // A slow paint may cross an entire pose. Still show both open lamps,
  // the closed right lamp, and the reopened pair before leaving the canvas.
  const lampPoses = [.37, .61, .90];
  let nextPose = 0, quiet = false, awaitingPlate = true;
  let phase = '', frame = 0, elapsed = 0, previousTime = null, lamps;
  let stalled = 0, lastMediaTime = 0, manual = '', manualPosition = 0;
  let generation = 0, warmup = '';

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
      if (warm && current === generation && phase === 'portrait' && !document.hidden) {
        // The native decoder may advance before its playing promise resolves.
        // Rewind this covered warm-up so the reveal has the original first frame.
        film.pause();
        if (film.currentTime > 0) film.currentTime = 0;
        warmup = 'rewound';
      }
    }).catch(error => {
      if (current !== generation || document.hidden || !film.paused) return;
      if (phase === 'portrait') warmup = error.name === 'AbortError' ? '' : 'blocked';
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
    // the dot morph, wink or portrait hold while those frames are invisible.
    elapsed += Math.min(delta, 80);
    if (phase === 'eyes') {
      // If the connection is unusually slow, wait with both lamps open before
      // the wink. Once it starts, the decoded photograph is ready to fly in.
      if (awaitingPlate && elapsed >= 1520) {
        if (quiet || portraitReady()) awaitingPlate = false;
        else elapsed = 1520;
      }
      let progress = Math.min(1, elapsed / headlightScreenDuration);
      if (nextPose < lampPoses.length && progress >= lampPoses[nextPose]) progress = lampPoses[nextPose++];
      lamps?.draw(progress, quiet);
      if (progress === 1 || (!lamps && (quiet || portraitReady()))) {
        if (quiet) { stop(); onPhase('stills'); return; }
        enter('portrait');
      }
    } else if (phase === 'portrait') {
      if (elapsed >= portraitHold) {
        const firstFrame = !film.seeking && film.readyState >= 2;
        if (warmup === 'rewound' && firstFrame) {
          // Give the compositor one paint with the paused, decoded first frame.
          warmup = 'ready';
        } else if (warmup !== 'pending' && (openingBuffered() || ((warmup === 'ready' || warmup === 'blocked') && firstFrame))) {
          enter('pass');
          if (warmup === 'blocked') manual = 'seek';
          else startFilm();
        } else if (film.error || elapsed >= portraitHold + 7000) {
          film.pause();
          manual = 'stills';
          enter('pass');
        } else if (!warmup) {
          // A cellular browser may suspend a paused video after its first
          // range probe. Request real playback while the portrait covers it.
          startFilm(true);
        }
      }
    } else if (phase === 'pass') {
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
      const fade = Math.min(1, position * passDuration / 820);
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
      if (phase === 'portrait' && warmup === 'pending') warmup = '';
    }
    else {
      if (phase === 'pass' && !manual) startFilm();
      frame = requestAnimationFrame(tick);
    }
  });
  return {play, stop};
}
