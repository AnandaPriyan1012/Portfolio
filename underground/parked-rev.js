// The host owns the single audio context and scroll position. This control only
// operates the throttle and exhaust while the car is parked.
window.bindParkedRev = function bindParkedRev(button, {enableSound, exhaust, onPop, onClear}) {
  let held = null, throttle = null, generation = 0, pressedAt = 0;
  let loading = false, pendingPulses = null, waitAudio = 0;
  let burstAudio = null;
  const releaseClips = [];
  const flashTimers = new Set();
  let recording = null, releaseQueued = false;
  const useRecording = !(window.AudioContext || window.webkitAudioContext);
  button.setAttribute('aria-keyshortcuts', 'R');

  function releasePulses(heldMs) {
    const charge = Math.min(1, heldMs / 2100);
    const peak = .22 + .78 * charge;
    const pulses = [{at:0, strength:peak}];
    if (charge > .21) pulses.push({at:.12 + Math.random() * .036, strength:peak * .68});
    if (charge > .62) pulses.push({at:pulses[1].at + .145 + Math.random() * .045, strength:peak * .49});
    return pulses;
  }

  function stopBurstAudio() {
    if (burstAudio) {
      burstAudio.onplaying = burstAudio.onended = burstAudio.onerror = null;
      burstAudio.pause();
      burstAudio = null;
    }
  }

  function releaseClip(count) {
    return releaseClips[count] ??= new Audio('garage/art/release-pop-' + count + '.mp3');
  }

  function mediaPops(pulses, flash) {
    let started = false;
    const token = generation;
    function startFlashes(offset) {
      if (generation !== token || started) return;
      started = true;
      clearTimeout(waitAudio);
      // The fallback recordings contain the same falling series of cracks
      // at fixed cue points. Use their clock once playback starts.
      for (const [index, {strength}] of pulses.entries()) {
        const at = [0, .14, .30][index];
        const timeout = setTimeout(() => {
          flashTimers.delete(timeout);
          flash(strength);
        }, Math.max(0, at - offset) * 1000);
        flashTimers.add(timeout);
      }
    }
    function silent() {
      if (generation !== token || started) return;
      stopBurstAudio();
      startFlashes(0);
    }
    try {
      // MP3 works in the same native decoder as the parked engine recording.
      burstAudio = releaseClip(pulses.length);
      burstAudio.currentTime = 0;
      burstAudio.volume = Math.min(1, pulses[0].strength / [.45, .72, 1][pulses.length - 1]);
      burstAudio.onplaying = () => startFlashes(burstAudio.currentTime);
      burstAudio.onended = stopBurstAudio;
      burstAudio.onerror = silent;
      waitAudio = setTimeout(silent, 320);
      burstAudio.play().catch(silent);
    } catch { silent(); }
  }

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
      for (const count of [1, 2, 3]) releaseClip(count).preload = 'auto';
    }
    releaseQueued = false;
    recording.currentTime = 0;
    // On touch browsers playback may be granted on release instead.
    recording.play().catch(() => {});
  }

  function lowerThrottle() {
    held = null;
    button.setAttribute('aria-pressed', 'false');
    button.textContent = 'Hold to rev';
    exhaust(false);
  }

  function playRelease() {
    const pulses = pendingPulses;
    if (!pulses) return;
    pendingPulses = null;
    clearTimeout(waitAudio);
    const token = generation;
    const flash = strength => {
      if (token === generation && !button.hidden && !document.hidden) onPop?.(strength);
    };
    if (!throttle?.release(pulses, flash)) mediaPops(pulses, flash);
  }

  function release() {
    if (held === null) return;
    pendingPulses = releasePulses(performance.now() - pressedAt);
    lowerThrottle();
    if (recording) {
      releaseQueued = true;
      if (recording.paused) recording.play().catch(() => {});
      updateRecording();
    }
    if (loading) waitAudio = setTimeout(playRelease, 380);
    else playRelease();
  }

  function cancel() {
    generation++;
    clearTimeout(waitAudio);
    for (const timer of flashTimers) clearTimeout(timer);
    flashTimers.clear();
    if (held !== null) lowerThrottle();
    loading = false;
    pendingPulses = null;
    throttle?.cancel();
    throttle = null;
    stopBurstAudio();
    onClear?.();
    if (recording) {
      releaseQueued = false;
      recording.pause();
    }
  }

  function press(source) {
    if (button.hidden || held !== null) return;
    cancel();
    const token = generation;
    held = source;
    pressedAt = performance.now();
    button.setAttribute('aria-pressed', 'true');
    button.textContent = 'Revving';
    exhaust(true);
    if (useRecording) { playRecording(); return; }
    // enableSound resumes the context inside this trusted input event. If
    // the initial tap ends before the recording loads, play one short blip.
    loading = true;
    Promise.resolve(enableSound()).catch(() => null).then(audio => {
      if (token !== generation || button.hidden || document.hidden) return;
      loading = false;
      if (held !== source && !pendingPulses) return;
      throttle = audio;
      throttle?.press();
      if (pendingPulses) playRelease();
    });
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
