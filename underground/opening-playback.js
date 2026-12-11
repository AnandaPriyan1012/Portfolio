// The lamps and portrait use a visible-page clock. The filmed camera move
// uses its own media clock so a slow frame cannot cut the shot short.
function createOpeningPlayback({film, onPhase, paintPass, portraitReady}) {
  const portraitHold = 1370;
  const passDuration = 4542;
  // A slow paint may cross an entire pose. Still show both open lamps,
  // the closed right lamp, and the reopened pair before leaving the canvas.
  const lampPoses = [.37, .61, .90];
  let nextPose = 0, quiet = false, awaitingPlate = true;
  let phase = '', frame = 0, elapsed = 0, previousTime = null, lamps;
  let stalled = 0, lastMediaTime = 0, manual = false, manualPosition = 0;
  let generation = 0;

  function enter(next) {
    phase = next;
    elapsed = 0;
    previousTime = null;
    onPhase(next);
  }
  function startFilm() {
    const current = generation;
    film.play().catch(() => {
      if (current === generation && phase === 'pass' && !document.hidden && film.paused) manual = true;
    });
  }
  function tick(now) {
    frame = 0;
    if (!phase || document.hidden) return;
    const delta = previousTime === null ? 0 : now - previousTime;
    previousTime = now;
    elapsed += delta;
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
        enter('pass');
        if (film.readyState) film.currentTime = 0;
        startFilm();
      }
    } else if (phase === 'pass') {
      const mediaTime = film.currentTime;
      const mediaPosition = Number.isFinite(film.duration) && film.duration > 0 ? mediaTime / film.duration : 0;
      stalled = mediaTime > lastMediaTime + .001 ? 0 : stalled + delta;
      lastMediaTime = mediaTime;
      if (!manual && (film.error || stalled > 1500)) {
        manual = true;
        manualPosition = mediaPosition;
        film.pause();
      }
      if (manual) manualPosition = Math.min(1, Math.max(manualPosition, mediaPosition) + delta / passDuration);
      const position = manual ? manualPosition : mediaPosition;
      const fade = Math.min(1, elapsed / 820);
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
    stalled = lastMediaTime = manualPosition = 0;
    manual = false;
    awaitingPlate = true;
    nextPose = 0;
    enter('eyes');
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
    if (document.hidden) film.pause();
    else {
      if (phase === 'pass' && !manual) startFilm();
      frame = requestAnimationFrame(tick);
    }
  });
  return {play, stop};
}
