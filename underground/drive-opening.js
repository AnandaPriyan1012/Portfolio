(() => {
  const section = document.getElementById('drive');
  const portrait = section.querySelector('.garage-cover');
  const poster = section.querySelector('.garage-poster');
  const eyes = section.querySelector('#openingEyes');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const coverHash = () => ['#drive', '#garage-cover'].includes(location.hash);
  const directWork = Boolean((location.hash && !coverHash()) || new URLSearchParams(location.search).has('open'));
  const navigation = performance.getEntriesByType('navigation')[0]?.type;
  const restoring = navigation === 'back_forward' || navigation === 'reload';
  let frame = 0, deadline = 0, opening, finished = false, lastY = window.scrollY;

  function canSeePortrait() {
    if (document.querySelector('dialog[open]')) return false;
    return section.getBoundingClientRect().bottom > 1;
  }
  function mountPortrait() {
    const image = poster.querySelector('img');
    if (!image.hasAttribute('src')) {
      const source = poster.querySelector('source');
      source.srcset = source.dataset.srcset;
      image.src = image.dataset.src;
    }
    if (eyes.hidden && !reduced.matches && !portrait.hasAttribute('src')) portrait.src = portrait.dataset.src;
  }
  portrait.addEventListener('load', () => {
    const liveStage = portrait.contentDocument?.getElementById('stage');
    if (!liveStage) return;
    // This photographic foreground changes from a combined person/car mask
    // to the car mask when the live figure is ready. Keep its clip composited
    // in Chromium so the full photograph cannot cover the name and plate.
    liveStage.querySelector('#foreground').style.willChange = 'clip-path';
    let revealFrame = 0;
    function present() {
      cancelAnimationFrame(revealFrame);
      if (!liveStage.classList.contains('portrait-figure-live')) {
        delete portrait.dataset.live;
        return;
      }
      // Keep the finished photograph visible until the clipped foreground
      // and lettering have painted together in the embedded portrait.
      revealFrame = requestAnimationFrame(() => {
        revealFrame = requestAnimationFrame(() => { portrait.dataset.live = ''; });
      });
    }
    new MutationObserver(present).observe(liveStage, {attributes:true, attributeFilter:['class']});
    present();
  });
  function finishIntro() {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(frame);
    clearTimeout(deadline);
    section.dataset.ready = '';
    function showPortrait() {
      eyes.hidden = true;
      if (poster.querySelector('img').hasAttribute('src') && canSeePortrait()) mountPortrait();
    }
    if (reduced.matches) showPortrait();
    else setTimeout(showPortrait, 300);
  }
  let start;
  function drawEyes(now) {
    const progress = Math.min(1, (now - start) / headlightScreenDuration);
    opening.draw(progress, false);
    if (progress === 1) finishIntro();
    else frame = requestAnimationFrame(drawEyes);
  }
  if (!directWork && !restoring) mountPortrait();
  window.addEventListener('pageshow', () => {
    if (!directWork && restoring) requestAnimationFrame(() => { if (canSeePortrait()) mountPortrait(); });
  });
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (y > 0) finishIntro();
    if (y < lastY && !portrait.hasAttribute('src') && canSeePortrait()) mountPortrait();
    lastY = y;
  }, {passive:true});
  window.addEventListener('hashchange', () => {
    if (coverHash()) mountPortrait();
    finishIntro();
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) finishIntro();
    else if (poster.querySelector('img').hasAttribute('src')) mountPortrait();
  });
  section.querySelector('.opening-skip').addEventListener('click', finishIntro);

  if (reduced.matches || directWork || location.hash || window.scrollY > 4 || navigation === 'back_forward' || typeof createHeadlightScreen !== 'function') {
    finishIntro();
    return;
  }
  try { opening = createHeadlightScreen(); } catch { opening = null; }
  if (!opening) { finishIntro(); return; }
  opening.draw(0, false);
  // Count the four-second cue from its first picture; drawing the lamp
  // stencil can otherwise consume part of the wink on a slower device.
  start = performance.now();
  deadline = setTimeout(finishIntro, headlightScreenDuration);
  frame = requestAnimationFrame(drawEyes);
})();
