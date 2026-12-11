// The host owns the single audio context and scroll position. This control only
// operates the throttle and exhaust while the car is parked.
window.bindParkedRev = function bindParkedRev(button, {enableSound, exhaust, onPop, onClear}) {
  let held = null, throttle = null, generation = 0, pressedAt = 0;
  let loading = false, pendingPulses = null, waitAudio = 0;
  let burstAudio = null, burstUrl = null;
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
    if (burstUrl) URL.revokeObjectURL(burstUrl);
    burstUrl = null;
  }

  // Without Web Audio, render the same pressure impulses into one short PCM
  // clip. One playback gesture covers the entire pattern on mobile browsers.
  function makeBurstClip(pulses) {
    const rate = 22050, decay = .16;
    const length = Math.ceil((pulses[pulses.length - 1].at + decay) * rate);
    const buffer = new ArrayBuffer(44 + length * 2);
    const writer = new DataView(buffer);
    function tag(offset, name) {
      for (let i = 0; i < name.length; i++) writer.setUint8(offset + i, name.charCodeAt(i));
    }
    tag(0, 'RIFF'); writer.setUint32(4, buffer.byteLength - 8, true);
    tag(8, 'WAVE'); tag(12, 'fmt '); writer.setUint32(16, 16, true);
    writer.setUint16(20, 1, true); writer.setUint16(22, 1, true);
    writer.setUint32(24, rate, true); writer.setUint32(28, rate * 2, true);
    writer.setUint16(32, 2, true); writer.setUint16(34, 16, true);
    tag(36, 'data'); writer.setUint32(40, length * 2, true);
    const samples = new Float32Array(length);
    for (const {at, strength} of pulses) {
      const first = Math.floor(at * rate), pitch = 92 + Math.random() * 22;
      let phase = 0, pressure = 0;
      for (let i = 0; i < Math.floor(decay * rate); i++) {
        const t = i / rate, noise = Math.random() * 2 - 1;
        pressure += .28 * (noise - pressure);
        phase += 2 * Math.PI * (pitch + 160 * Math.exp(-t * 125)) / rate;
        const crack = (.33 * noise + 1.8 * pressure) * Math.exp(-t * 78);
        const thump = .70 * Math.sin(phase) * Math.exp(-t * 35);
        samples[first + i] += Math.tanh(1.5 * (crack + thump)) * Math.min(1, t * 2600) * (.1 + .67 * strength);
      }
    }
    for (let i = 0; i < length; i++) writer.setInt16(44 + i * 2, Math.round(samples[i] * 32767), true);
    return new Blob([buffer], {type:'audio/wav'});
  }

  function mediaPops(pulses, flash) {
    let started = false;
    const token = generation;
    function startFlashes(offset) {
      if (generation !== token || started) return;
      started = true;
      clearTimeout(waitAudio);
      for (const {at, strength} of pulses) {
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
      burstUrl = URL.createObjectURL(makeBurstClip(pulses));
      burstAudio = new Audio(burstUrl);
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
