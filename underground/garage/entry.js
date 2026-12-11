(() => {
  const shell = window.apShell;
  const outer = window.frameElement;
  const root = document.documentElement;
  const cinematic = root.classList.contains('garage-cinematic');
  const directDrive = !cinematic && new URLSearchParams(location.search).has('drive');
  const room = document.getElementById('garage3d');
  const stage = document.getElementById('stage');
  const find = id => document.getElementById(id);
  if (outer) {
    window.addEventListener('ap-intro-finished', () => { outer.dataset.painted = ''; }, {once:true});
  }
  shell.finish();
  const syncLook = () => {
    const saved = loadOutfit();
    shell.wear(saved.index, saved.colour);
  };
  window.addEventListener('pageshow', syncLook);
  window.addEventListener('storage', event => { if (event.key === outfitKey) syncLook(); });
  if (cinematic && new URLSearchParams(location.search).has('native')) {
    root.classList.add('garage-native');
    const style = document.createElement('style');
    style.textContent = '.garage-native #garage3d>:not(#viewport3d), .garage-native #stage>header, .garage-native #stage>.foot {display:none!important}';
    document.head.append(style);
    let loading;
    window.apGarageDrive = {
      prepare() {
        if (loading) return loading;
        loading = new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'original/garage.js';
          script.onload = () => window.apNativeScene.prepare().then(resolve, reject);
          script.onerror = () => reject(new Error('Garage scene unavailable'));
          document.head.append(script);
        });
        return loading;
      },
      show(u) { window.apNativeScene.show(u); },
      roadFrame(pose,places) { return window.apNativeScene?.roadFrame(pose,places) === true; },
      rev(on, blue) { window.apNativeScene?.rev(on, blue); },
      pop(strength, blue) { window.apNativeScene?.pop(strength, blue); },
      clearRev() { window.apNativeScene?.clearRev(); },
      blend(opacity) { room.style.opacity = String(opacity); },
      animatePortrait(on) {
        if (room.hidden && stage.inert === on) stage.inert = !on;
      },
      cover() { window.apNativeScene?.cover(); }
    };
    find('viewport3d').addEventListener('webglcontextlost', () => {
      window.dispatchEvent(new Event('ap-drive-context-lost'));
    });
    return;
  }
  if (root.classList.contains('garage-cover-only')) return;

  function showWork(target = 'work') {
    if (cinematic && outer) {
      if (!room.hidden) find('leave').click();
      const page = window.parent;
      page.location.hash = target;
      const section = page.document.getElementById(target);
      section.scrollIntoView({block:'start'});
      section.setAttribute('tabindex','-1');
      section.focus({preventScroll:true});
    } else location.assign('../#' + target);
  }
  function returnToCover() {
    const previous = document.referrer && new URL(document.referrer);
    if (previous && previous.origin === location.origin &&
        previous.pathname === new URL('../', location.href).pathname) history.back();
    else location.replace('../#garage-cover');
  }
  function showFailure() {
    if ((cinematic || directDrive) && window.APCinematicFallback?.show()) return;
    const panel = document.createElement('section');
    panel.id = 'room-failure';
    panel.setAttribute('role', 'status');
    const message = document.createElement('p');
    message.textContent = 'The 3D garage could not open.';
    const back = document.createElement('a');
    back.href = '../#work';
    back.target = outer ? '_parent' : '_self';
    back.textContent = 'Back to selected work';
    panel.append(message, back);
    document.body.append(panel);
  }

  let loading = false, loaded = false, failed = false, pendingButton = '', pendingPixels = 0;
  function driveBy(pixels) {
    if (pixels) window.apDriveFromCover(pixels);
  }
  function wireWork() {
    find('work').onclick = find('insideWork').onclick = () => showWork('work');
    find('about').onclick = find('insideAbout').onclick = () => showWork('about');
  }
  function watchDriveContext() {
    const canvas = find('viewport3d'), drive = find('drive');
    const loader = find('roomLoader'), status = find('loadStatus');
    let previousStatus, recoveryTimer = 0;
    function recovered() {
      if (!recoveryTimer) return;
      clearTimeout(recoveryTimer);
      recoveryTimer = 0;
      loader.hidden = true;
      status.textContent = previousStatus;
    }
    canvas.addEventListener('webglcontextlost', () => {
      if (room.hidden || drive.hidden || !loader.hidden) return;
      const tourPosition = 3 * Number(drive.style.getPropertyValue('--distance'));
      previousStatus = status.textContent;
      status.textContent = 'Restoring the garage…';
      loader.hidden = false;
      // A brief GPU interruption can restore the exact native frame.
      recoveryTimer = setTimeout(() => {
        recovered();
        if (!room.hidden && !drive.hidden) window.APCinematicFallback?.show(tourPosition);
      }, 4000);
    });
    canvas.addEventListener('webglcontextrestored', recovered);
  }
  function loadEngine() {
    if (loading || failed) return;
    loading = true;
    const engine = document.createElement('script');
    engine.src = 'original/garage.js';
    engine.onerror = () => {
      failed = true;
      if (!cinematic || pendingButton || pendingPixels) showFailure();
    };
    engine.onload = () => {
      loaded = !!find('enter3d').onclick;
      if (!loaded) { engine.onerror(); return; }
      wireWork();
      if (cinematic) {
        if (pendingButton) find(pendingButton).click();
        else driveBy(pendingPixels);
        pendingPixels = 0;
        pendingButton = '';
      } else {
        if (directDrive) {
          watchDriveContext();
          new MutationObserver(() => {
            if (!room.hidden && find('roomLoader').classList.contains('failed')) showFailure();
          }).observe(find('roomLoader'), {attributes:true, attributeFilter:['class']});
        }
        find(directDrive ? 'driveCover' : 'garageProject').click();
        new MutationObserver(() => { if (room.hidden) returnToCover(); })
          .observe(room, {attributes:true, attributeFilter:['hidden']});
      }
    };
    document.head.append(engine);
  }
  if (!cinematic) { loadEngine(); return; }

  wireWork();
  function requestDrive(pixels) {
    if (failed) { showFailure(); return; }
    if (loaded) driveBy(pixels);
    else { pendingPixels += pixels; loadEngine(); }
  }
  stage.addEventListener('wheel', event => {
    if (event.ctrlKey || event.deltaY <= 0 || shell.shooting || document.querySelector('dialog[open]')) return;
    event.preventDefault();
    if (!loaded) requestDrive(event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1));
  }, {passive:false});
  for (const id of ['enter3d','driveCover']) {
    find(id).addEventListener('click', () => {
      if (failed) showFailure();
      else if (!loaded) { pendingButton = id; loadEngine(); }
    });
  }
  let touchStart = 0;
  stage.addEventListener('touchstart', e => { touchStart = e.touches[0].clientY; }, {passive:true});
  stage.addEventListener('touchend', e => {
    const distance = touchStart - e.changedTouches[0].clientY;
    if (!loaded && distance > 40 && !shell.shooting) requestDrive(distance);
  }, {passive:true});

  const track = find('runway');
  const atEnd = () => !find('drive').hidden &&
    Number(find('drive').style.getPropertyValue('--distance')) >= .99 &&
    track.scrollTop + track.clientHeight >= track.scrollHeight - 2;
  track.addEventListener('wheel', e => {
    if (atEnd() && e.deltaY > 0 && !e.ctrlKey) { e.preventDefault(); showWork(); }
  }, {passive:false});
  let endTouch = null;
  track.addEventListener('touchstart', e => { endTouch = atEnd() ? e.touches[0].clientY : null; }, {passive:true});
  track.addEventListener('touchend', e => {
    if (endTouch !== null && endTouch - e.changedTouches[0].clientY > 45) showWork();
    endTouch = null;
  }, {passive:true});
  new MutationObserver(() => {
    if (!room.hidden && find('roomLoader').classList.contains('failed')) showFailure();
  }).observe(find('roomLoader'), {attributes:true, attributeFilter:['class','hidden']});
  if (outer) {
    const activate = () => {
      const pixels = Number(outer.dataset.wheel || 0);
      delete outer.dataset.wheel;
      if (pixels) requestDrive(pixels);
      else loadEngine();
    };
    outer.addEventListener('garage-activate', activate);
    if (outer.hasAttribute('data-activate')) activate();
  } else loadEngine();
})();
