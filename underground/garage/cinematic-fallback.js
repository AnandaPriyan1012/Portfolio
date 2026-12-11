(() => {
  const scriptURL = document.currentScript.src;
  const assetURL = name => new URL('art/' + name, scriptURL).href;
  const tall = matchMedia('(max-aspect-ratio: 94/100)');
  const max = 1000;
  let screen, video, slider, back, status;
  let fraction = 0, seekFrame = 0, touch = null;

  function seek() {
    seekFrame = 0;
    if (!screen.open) return;
    const tour = fraction * 1.60;
    const onPass = tour < .42;
    const aspect = tall.matches ? 'tall' : 'wide';
    const name = onPass ? 'pass-' + aspect : tall.matches ? 'departure-tall' : 'cinematic-007';
    const src = assetURL(name + '.mp4');
    if (video.src !== src) {
      video.poster = assetURL((name === 'cinematic-007' ? name + '-cover' : name) + '.webp');
      video.src = src;
      video.load();
    }
    if (video.seeking || !Number.isFinite(video.duration)) return;
    // The free garage dedicates the first .42 of its first chapter to the parked camera.
    const progress = onPass ? tour / .42 : (tour < 1 ? (tour - .42) / .58 : tour) / 1.60;
    const time = progress * Math.max(0, video.duration - 1 / 24);
    if (Math.abs(video.currentTime - time) > 1 / 60) video.currentTime = time;
  }

  function setProgress(value) {
    fraction = Math.max(0, Math.min(1, value));
    slider.valueAsNumber = Math.round(fraction * max);
    slider.setAttribute('aria-valuetext', Math.round(fraction * 100) + ' percent');
    if (!seekFrame) seekFrame = requestAnimationFrame(seek);
  }

  function distance() {
    return Math.max(1100, screen.clientHeight * 2.5);
  }

  function restoreCover() {
    if (!screen?.open) return;
    screen.close();
    if (document.documentElement.classList.contains('garage-room')) {
      location.replace('../#garage-cover');
      return;
    }
    const room = document.getElementById('garage3d');
    const stage = document.getElementById('stage');
    const returnCover = document.getElementById('returnCover');
    if (room && !room.hidden && typeof returnCover?.onclick === 'function') {
      returnCover.click();
    } else {
      if (room) room.hidden = true;
      if (stage) {
        stage.hidden = false;
        stage.inert = false;
      }
      window.apShell?.finish?.();
      document.getElementById('enter3d')?.focus({preventScroll:true});
    }
  }

  function create() {
    const style = document.createElement('style');
    style.textContent = `
      #cinematic-fallback{position:fixed;inset:0;box-sizing:border-box;width:100%;max-width:none;height:100%;height:100dvh;max-height:none;margin:0;padding:0;border:0;overflow:hidden;background:#050608;color:#faf9f5;font:400 15px/1.35 Absans,Arial,sans-serif;touch-action:none}
      #cinematic-fallback::backdrop{background:#050608}
      #cinematic-fallback video{position:absolute;inset:0;width:100%;height:100%;max-width:none;object-fit:contain;pointer-events:none}
      #cinematic-fallback .cin-nav,#cinematic-fallback .cin-foot{position:absolute;left:0;right:0;padding-inline:max(18px,4vw);z-index:1;box-sizing:border-box}
      #cinematic-fallback .cin-nav{top:0;display:flex;align-items:center;justify-content:space-between;gap:18px;padding-top:max(10px,env(safe-area-inset-top));padding-bottom:35px;background:linear-gradient(#050608bf,transparent);pointer-events:none}
      #cinematic-fallback .cin-nav>*{pointer-events:auto;min-height:44px;display:inline-flex;align-items:center;border:0;background:none;padding:0;color:inherit;text-decoration:none;font:inherit;cursor:pointer}
      #cinematic-fallback .cin-foot{bottom:0;display:flex;align-items:center;justify-content:space-between;gap:20px;padding-top:34px;padding-bottom:max(15px,env(safe-area-inset-bottom));background:linear-gradient(transparent,#050608e6)}
      #cinematic-fallback .cin-foot label{font:inherit;margin:0;white-space:nowrap;color:#f4f4ef;text-shadow:0 1px 5px #000}
      #cinematic-fallback input{width:min(33vw,320px);min-width:80px;height:44px;accent-color:#f5f2eb;cursor:pointer;touch-action:auto}
      #cinematic-fallback :focus-visible{outline:2px solid white;outline-offset:3px}
      #cinematic-fallback .cin-status{position:absolute;top:62%;left:10%;width:80%;text-align:center;color:#fff;font:inherit;text-shadow:0 1px 5px #000}
      @media(max-width:600px) and (orientation:portrait){#cinematic-fallback .cin-foot{bottom:calc(50% - 32vw - 70px);padding:10px 20px;background:none}#cinematic-fallback .cin-status{top:calc(50% + 32vw + 80px)}}
    `;
    document.head.append(style);
    screen = document.createElement('dialog');
    screen.id = 'cinematic-fallback';
    screen.setAttribute('aria-label', 'AP Underground cinematic drive');
    screen.innerHTML = `<video muted playsinline preload="auto" aria-label="The AS·007 BMW M4 leaves AP Underground"></video>
      <div class="cin-nav"><button type="button">← Back to cover</button><a href="../#work">Selected work ↗</a></div>
      <div class="cin-foot"><label for="cin-drive-progress">Scroll or swipe to drive</label><input id="cin-drive-progress" type="range" min="0" max="1000" step="1" value="0" aria-label="Drive progress" aria-valuetext="0 percent"></div>
      <p class="cin-status" role="status" hidden></p>`;
    document.body.append(screen);
    video = screen.querySelector('video');
    slider = screen.querySelector('input');
    back = screen.querySelector('button');
    status = screen.querySelector('.cin-status');
    const projects = screen.querySelector('a');
    projects.target = window.parent === window ? '_self' : '_parent';
    projects.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const work = document.getElementById('insideWork');
      if (document.documentElement.classList.contains('garage-cinematic') && typeof work?.onclick === 'function') {
        event.preventDefault();
        restoreCover();
        work.click();
      }
    });
    back.addEventListener('click', restoreCover);
    screen.addEventListener('cancel', event => { event.preventDefault(); restoreCover(); });
    screen.addEventListener('close', () => {
      if (screen.open) return;
      cancelAnimationFrame(seekFrame);
      seekFrame = 0;
      touch = null;
      video.pause();
    });
    tall.addEventListener('change', seek);
    video.addEventListener('loadedmetadata', seek);
    video.addEventListener('seeked', seek);
    video.addEventListener('error', () => {
      status.hidden = false;
      status.textContent = 'The drive film could not load. You can return to the cover or open selected work.';
      slider.disabled = true;
    });
    slider.addEventListener('input', () => setProgress(slider.valueAsNumber / max));
    screen.addEventListener('wheel', event => {
      if (event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      event.stopPropagation();
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? screen.clientHeight : 1;
      setProgress(fraction + event.deltaY * scale / distance());
    }, {passive:false});
    screen.addEventListener('pointerdown', event => {
      if (event.pointerType === 'mouse' || !event.isPrimary || event.target.closest('a,button,input')) return;
      touch = {id:event.pointerId, x:event.clientX, y:event.clientY, start:fraction};
      screen.setPointerCapture(event.pointerId);
    });
    screen.addEventListener('pointermove', event => {
      if (!touch || touch.id !== event.pointerId) return;
      const dx = touch.x - event.clientX, dy = touch.y - event.clientY;
      if (!touch.axis) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
        touch.axis = Math.abs(dy) > Math.abs(dx) ? 'vertical' : 'horizontal';
      }
      if (touch.axis === 'vertical') setProgress(touch.start + dy / distance());
    });
    screen.addEventListener('lostpointercapture', () => { touch = null; });
    screen.addEventListener('keydown', event => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      const steps = {ArrowDown:.025,ArrowRight:.025,ArrowUp:-.025,ArrowLeft:-.025,PageDown:.15,PageUp:-.15};
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        restoreCover();
      } else if (Object.hasOwn(steps, event.key) || event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        event.stopPropagation();
        setProgress(event.key === 'Home' ? 0 : event.key === 'End' ? 1 : fraction + steps[event.key]);
      }
    });
  }

  function show(tourPosition) {
    const params = new URLSearchParams(location.search);
    if (!params.has('cinematic') && !params.has('drive')) return false;
    if (!screen) create();
    if (screen.open) return true;
    status.hidden = true;
    slider.disabled = false;
    screen.showModal();
    if (video.error) video.removeAttribute('src');
    const continuing = Number.isFinite(tourPosition);
    const projects = screen.querySelector('.cin-nav a');
    const exhibit = continuing && tourPosition > 1.6
      ? (tourPosition < 2.5 ? ['outside-in', 'Open Outside In'] : ['hinge', 'Open Hinge Display'])
      : ['work', 'Selected work'];
    projects.href = '../#' + exhibit[0];
    projects.textContent = exhibit[1] + ' ↗';
    setProgress(continuing ? tourPosition / 1.6 : 0);
    (continuing ? slider : back).focus({preventScroll:true});
    return true;
  }
  window.APCinematicFallback = {show, get active() { return Boolean(screen?.open); }};
})();
