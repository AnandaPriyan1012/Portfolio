// The host owns the single audio context and scroll position. This control only
// operates the throttle and exhaust while the car is parked.
window.bindParkedRev = function bindParkedRev(button, {enableSound, exhaust}) {
  let held = null, throttle = null, generation = 0;
  let recording = null, releaseQueued = false;
  const useRecording = !(window.AudioContext || window.webkitAudioContext);
  button.setAttribute('aria-keyshortcuts', 'R');

  function updateRecording() {
    if (!recording || !Number.isFinite(recording.duration)) return;
    // The real M4 recording rises for half a second, sustains, then falls
    // through its final 1.19 seconds. A quick tap keeps an audible intake.
    if (releaseQueued && recording.currentTime >= .28) {
      releaseQueued = false;
      recording.currentTime = Math.max(recording.currentTime, recording.duration - 1.19);
    } else if (held !== null && recording.currentTime >= 2.50) {
      recording.currentTime = 1.25;
    }
  }

  function playRecording() {
    if (!recording) {
      recording = new Audio('garage/art/parked-rev.mp3');
      recording.addEventListener('timeupdate', updateRecording);
    }
    releaseQueued = false;
    recording.currentTime = 0;
    // On touch browsers playback may be granted on release instead.
    recording.play().catch(() => {});
  }

  function release() {
    if (held === null) return;
    held = null;
    button.setAttribute('aria-pressed', 'false');
    button.textContent = 'Hold to rev';
    exhaust(false);
    if (recording) {
      releaseQueued = true;
      if (recording.paused) recording.play().catch(() => {});
      updateRecording();
    }
    throttle?.release();
    throttle = null;
  }

  function cancel() {
    generation++;
    release();
    if (recording) {
      releaseQueued = false;
      recording.pause();
    }
  }

  function press(source) {
    if (button.hidden || held !== null) return;
    const token = ++generation;
    held = source;
    button.setAttribute('aria-pressed', 'true');
    button.textContent = 'Revving';
    exhaust(true);
    if (useRecording) { playRecording(); return; }
    // enableSound resumes the context inside this trusted input event. If
    // the initial tap ends before the recording loads, play one short blip.
    Promise.resolve(enableSound()).then(audio => {
      if (!audio || token !== generation || button.hidden || document.hidden) return;
      audio.press();
      if (held === source) throttle = audio;
      else audio.release();
    }).catch(() => { if (token === generation) cancel(); });
  }

  button.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || held !== null) return;
    event.preventDefault();
    button.focus({preventScroll:true});
    button.setPointerCapture(event.pointerId);
    press(event.pointerId);
  });
  button.addEventListener('pointerup', event => {
    if (held !== event.pointerId) return;
    // A touch release can be the first event allowed to start Web Audio.
    if (event.pointerType === 'touch' && !useRecording && !throttle) Promise.resolve(enableSound()).catch(() => {});
    release();
  });
  for (const eventName of ['pointercancel', 'lostpointercapture']) {
    button.addEventListener(eventName, event => { if (held === event.pointerId) cancel(); });
  }
  button.addEventListener('contextmenu', event => event.preventDefault());
  button.addEventListener('click', event => {
    // Keyboard defaults are handled below. An assistive activation can be a
    // click with no preceding key/pointer event.
    if (!event.detail && held === null) { press('activation'); release(); }
  });
  window.addEventListener('keydown', event => {
    if (button.hidden || event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key.toLowerCase(), target = event.target;
    const shortcut = key === 'r' && !target.closest?.('input,textarea,select,[contenteditable],dialog');
    if (!shortcut && !(target === button && (key === ' ' || key === 'enter'))) return;
    event.preventDefault();
    if (!event.repeat) press(key);
  });
  window.addEventListener('keyup', event => {
    if (held !== event.key.toLowerCase()) return;
    event.preventDefault();
    release();
  });
  button.addEventListener('blur', cancel);
  window.addEventListener('blur', cancel);
  window.addEventListener('pagehide', cancel);
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancel(); });
  return {
    cancel,
    setAvailable(available) {
      if (!available && !button.hidden) cancel();
      button.hidden = !available;
    }
  };
};
