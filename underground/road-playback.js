// The low-power view is a photographed pass through the same WebGL tunnel.
// The image and the wall links share the capture camera's exact dimensions.
(() => {
  const media = new URL('garage/art/', document.currentScript.src);
  const lastFrame = 288, fps = 24;
  window.createRoadPlayback = function createRoadPlayback(stage, schedule) {
    const viewport = stage.querySelector('.road-viewport');
    const video = viewport.querySelector('.road-recording');
    const photograph = viewport.querySelector('.road-photograph');
    let profile = '', still, requested = 0, shown = null, failed = false;
    let fitWidth = 0, fitHeight = 0, shownStill = -1;
    function discardVideo() {
      if (video.hasAttribute('src')) {
        video.pause();
        video.removeAttribute('src');
        video.load();
      }
      shown = null;
      failed = false;
    }
    function sizeForCapture(w = stage.clientWidth, h = stage.clientHeight) {
      if (profile && fitWidth === w && fitHeight === h) return;
      fitWidth = w;
      fitHeight = h;
      const tall = w / Math.max(1,h) < .87;
      const next = tall ? 'tall' : 'wide';
      const filmW = tall ? 576 : 1280, filmH = tall ? 1056 : 800;
      if (profile !== next) {
        discardVideo();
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
      delete viewport.dataset.capture;
      delete viewport.dataset.layer;
      delete viewport.dataset.loading;
      viewport.style.removeProperty('width');
      viewport.style.removeProperty('height');
      photograph.style.removeProperty('background-image');
      still = null;
    }
    function seek() {
      if (!profile || failed || video.readyState < 1 || video.seeking) return;
      const target = requested/fps;
      if (Math.abs(video.currentTime-target) > .42/fps) video.currentTime = target;
      else if (video.readyState >= 2) shown = requested/lastFrame;
    }
    for (const event of ['loadeddata','seeked']) video.addEventListener(event, () => {
      if (!profile || !video.hasAttribute('src')) return;
      if (!video.seeking && video.readyState >= 2) shown = Math.min(1,video.currentTime*fps/lastFrame);
      seek();
      schedule();
    });
    video.addEventListener('error', () => {
      if (video.hasAttribute('src')) { failed = true; shown = null; schedule(); }
    });
    function display(p, stillIndex, stillProgress, lowMotion, arrived = false) {
      // The last photographed stop is also the first frame of the cliff take.
      // Release the street decoder when the camera changes, including in-flight
      // byte ranges from a fast scroll to the coast.
      const photographReady = still?.complete && still.naturalWidth;
      const arrivalStill = arrived && (photographReady || !video.hasAttribute('src') && !still?.complete);
      if ((lowMotion || arrivalStill) && video.hasAttribute('src')) discardVideo();
      if (!lowMotion && !arrivalStill && !failed) {
        requested = Math.max(0, Math.min(lastFrame, Math.round(p*lastFrame)));
        if (!video.hasAttribute('src')) {
          video.preload = 'auto';
          video.src = new URL('road-' + profile + '.mp4',media).href;
        }
        seek();
        if (shown !== null && Math.abs(shown-p) < .12) {
          if (viewport.dataset.layer !== 'film') viewport.dataset.layer = 'film';
          return shown;
        }
      }
      if (photographReady) {
        if (shownStill !== stillIndex) {
          shownStill = stillIndex;
          photograph.style.backgroundPosition = (stillIndex%3*50) + '% ' + (Math.floor(stillIndex/3)*50) + '%';
        }
        if (viewport.dataset.layer !== 'stills') viewport.dataset.layer = 'stills';
        return stillProgress;
      }
      delete viewport.dataset.layer;
      return null;
    }
    function unavailable(lowMotion) {
      return Boolean((lowMotion || failed) && still?.complete && !still.naturalWidth);
    }
    return {sizeForCapture,display,release,unavailable,progress:() => shown ?? 0};
  };
})();
