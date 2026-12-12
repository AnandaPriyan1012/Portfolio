(() => {
  'use strict';

  window.createCinemaSeatPlayer = function createCinemaSeatPlayer(cinema, requestReturn) {
    const video = cinema.video;
    const dialog = document.createElement('dialog');
    dialog.className = 'cinema-seat-controls';
    dialog.setAttribute('aria-label', 'Vantara screening room');
    dialog.innerHTML = `
      <button class="cinema-return" type="button" autofocus><span aria-hidden="true">←</span> Back to the M4</button>
      <div class="cinema-transport" role="group" aria-label="Masquerade trailer controls" hidden>
        <button class="cinema-play" type="button">Play</button>
        <input class="cinema-seek" type="range" min="0" max="1" step="1" value="0" disabled aria-label="Trailer position">
        <span class="cinema-time" aria-hidden="true">0:00</span>
        <button class="cinema-mute" type="button">Mute</button>
      </div>
      <p class="cinema-status" role="status"></p>`;
    document.body.append(dialog);
    const back = dialog.querySelector('.cinema-return');
    const transport = dialog.querySelector('.cinema-transport');
    const play = dialog.querySelector('.cinema-play');
    const seek = dialog.querySelector('.cinema-seek');
    const time = dialog.querySelector('.cinema-time');
    const mute = dialog.querySelector('.cinema-mute');
    const status = dialog.querySelector('.cinema-status');
    for (const control of [play, seek, mute]) control.setAttribute('aria-controls', video.id);
    let phase = 'road';
    let muted = false;
    let waitTimer;
    function clearWait() {
      clearTimeout(waitTimer);
      status.textContent = '';
    }
    function waiting() {
      if (phase === 'road' || phase === 'leaving') return;
      clearTimeout(waitTimer);
      waitTimer = setTimeout(() => {
        if (phase === 'seated' && !video.paused && video.readyState < 3 && !video.error)
          status.textContent = 'Buffering trailer…';
      }, 480);
    }

    function clock(value) {
      const seconds = Math.max(0, Math.floor(value));
      return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    }
    function update() {
      if (phase === 'road') return;
      const duration = video.duration;
      const hasDuration = Number.isFinite(duration) && duration > 0;
      const now = video.currentTime;
      const action = video.ended ? 'Replay' : video.paused ? 'Play' : 'Pause';
      play.textContent = action;
      play.setAttribute('aria-label', action + ' trailer');
      mute.textContent = video.muted ? 'Unmute' : 'Mute';
      mute.setAttribute('aria-label', mute.textContent + ' trailer');
      seek.disabled = !hasDuration;
      if (hasDuration) {
        seek.max = String(Math.ceil(duration));
        seek.value = String(Math.floor(now));
        seek.setAttribute('aria-valuetext', clock(now) + ' of ' + clock(duration));
        seek.style.setProperty('--watched', (100 * now / duration) + '%');
      }
      time.textContent = hasDuration ? clock(now) + ' / ' + clock(duration) : clock(now);
    }
    function setProgress(value) {
      if (phase === 'road') return;
      const distance = Math.min(1, Math.max(0, value));
      video.volume = .06 + .94 * distance * distance;
    }
    function togglePlay() {
      status.textContent = '';
      cinema.setSeatPlaying(video.paused || video.ended);
      update();
    }
    function toggleSound() {
      muted = !video.muted;
      video.muted = muted;
      update();
    }
    function leaveSeat() {
      if (phase === 'entering' || phase === 'seated') requestReturn();
    }
    back.addEventListener('click', leaveSeat);
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      leaveSeat();
    });
    play.addEventListener('click', togglePlay);
    mute.addEventListener('click', toggleSound);
    seek.addEventListener('input', () => {
      if (Number.isFinite(video.duration)) video.currentTime = Math.min(Number(seek.value), video.duration);
      update();
    });
    dialog.addEventListener('keydown', event => {
      if (event.ctrlKey || event.altKey || event.metaKey || phase !== 'seated') return;
      if (event.key.toLowerCase() === 'm') {
        event.preventDefault();
        if (!event.repeat) toggleSound();
      }
      if (event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (!event.repeat) togglePlay();
      }
    });
    for (const event of ['play', 'pause', 'loadedmetadata', 'durationchange', 'timeupdate', 'seeked', 'ended']) {
      video.addEventListener(event, update);
    }
    video.addEventListener('waiting', waiting);
    video.addEventListener('playing', () => { clearWait(); update(); });
    video.addEventListener('pause', () => {
      if (!video.error && status.textContent === 'Buffering trailer…') clearWait();
    });
    video.addEventListener('error', () => {
      if (phase !== 'road') status.textContent = 'Film unavailable. Press Play to retry.';
    });
    video.addEventListener('seatplaybackblocked', () => {
      if (phase === 'road') return;
      status.textContent = video.error ? 'Film unavailable. Press Play to retry.' : 'Press Play to start the trailer.';
      update();
    });
    return {
      video, setProgress,
      enter(linked = false) {
        if (phase !== 'road') return;
        phase = 'entering';
        transport.hidden = true;
        status.textContent = '';
        setProgress(0);
        dialog.showModal();
        // A cold link has no audio gesture. Start silently until Unmute.
        cinema.takeSeat(linked || muted);
        update();
      },
      settle() {
        if (phase !== 'entering') return;
        phase = 'seated';
        transport.hidden = false;
        setProgress(1);
        cinema.setSeatPlaying(true);
        if (video.readyState < 3) waiting();
        update();
      },
      leave() {
        if (phase !== 'entering' && phase !== 'seated') return;
        phase = 'leaving';
        clearWait();
        if (transport.contains(document.activeElement)) back.focus({preventScroll:true});
        transport.hidden = true;
        status.textContent = '';
      },
      finish() {
        if (phase === 'road') return;
        phase = 'road';
        transport.hidden = true;
        status.textContent = '';
        cinema.releaseSeat();
        dialog.close();
      }
    };
  };
})();
