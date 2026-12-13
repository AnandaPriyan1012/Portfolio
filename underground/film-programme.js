(() => {
  const selections = {
    vantara: {
      prefix: 'vantara',
      compact: 'vantara-masquerade-480p.mp4',
      mobile: 'vantara-masquerade-web-720p.mp4',
      full: 'vantara-masquerade-1080p.mp4',
      cover: 9,
      synopsis: 'The trailer moves from a blue-painted face behind palm leaves to a lone figure on amber-lit steps.',
      shots: [[9, 'Behind the leaves'], [33, 'Under the trees'], [61, 'Amber steps'], [97, 'At the tree line']]
    },
    'ted-ed-2026': {
      prefix: 'teded',
      compact: 'teded-auditions-480p.mp4',
      cover: 25,
      synopsis: 'Speakers in headset mics give way to red title cards and a final call for auditions.',
      captions: 'ted-ed-auditions.en.vtt',
      shots: [[3, 'The stage'], [19, 'The question on screen'], [25, 'Event in red']]
    },
    'cirs-website-launch': {
      prefix: 'cirs',
      compact: 'cirs-website-launch-480p.mp4',
      cover: 17,
      synopsis: 'School webpages fill the screen between glimpses of the running track, the pool and a candlelit gathering.',
      captions: 'cirs-website-launch.en.vtt',
      shots: [[3, 'Campus homepage'], [17, 'Words become worlds'], [25, 'Celebrations'], [33, 'Candlelight']]
    }
  };

  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  function stamp(second) {
    return String(Math.floor(second / 60)).padStart(2, '0') + ':' + String(second % 60).padStart(2, '0');
  }

  function art(selection, second) {
    return 'assets/film-frames/' + selection.prefix + '-' + String(second).padStart(4, '0') + '.webp';
  }

  function playMark(button) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    svg.setAttribute('viewBox', '0 0 12 14');
    svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', 'M1 1v12l10-6z');
    path.setAttribute('fill', 'currentColor');
    svg.append(path);
    button.prepend(svg);
  }

  function addShots(programme, video, seekTo, selection) {
    const section = make('section', 'film-shots');
    section.setAttribute('aria-label', 'Film shots');
    const list = make('ol');
    const buttons = [];

    function markTime() {
      const active = selection.shots.findIndex(([seconds]) => Math.abs(video.currentTime - seconds) < .04);
      buttons.forEach((button, index) => {
        if (index === active) button.setAttribute('aria-current', 'time');
        else button.removeAttribute('aria-current');
      });
    }

    for (const [seconds, caption] of selection.shots) {
      const item = make('li');
      const button = make('button', 'film-shot');
      const thumb = make('span', 'film-shot-thumb');
      const img = make('img');
      const time = make('time', '', stamp(seconds));
      time.dateTime = 'PT' + seconds + 'S';
      img.src = art(selection, seconds);
      img.width = 1280;
      img.height = 720;
      img.alt = '';
      img.decoding = 'async';
      thumb.append(img, time);
      button.type = 'button';
      button.append(thumb, document.createTextNode(' '), make('span', 'film-shot-caption', caption));
      button.addEventListener('click', () => seekTo(seconds));
      item.append(button);
      list.append(item);
      buttons.push(button);
    }
    video.addEventListener('seeked', markTime);
    video.addEventListener('timeupdate', markTime);
    section.append(make('h3', '', 'Jump to a shot'), list);
    programme.append(section);
  }

  // Pick once per screening. A resize or bandwidth change during the film
  // must not reset the playhead or start a second download.
  function filmSource(id, fallback) {
    const choice = selections[id];
    if (!choice?.compact) return fallback;
    const connection = navigator.connection;
    if (connection?.saveData || matchMedia('(prefers-reduced-data: reduce)').matches ||
        /2g|3g/.test(connection?.effectiveType || '')) return choice.compact;
    if (matchMedia('(max-width: 740px)').matches) return choice.mobile || choice.compact;
    return choice.full || fallback;
  }

  function addPlayer(programme, id, film) {
    const selected = selections[id];
    const screen = make('div', 'film-screen');
    const video = make('video');
    video.controls = true;
    video.playsInline = true;
    video.preload = 'none';
    video.hidden = true;
    video.setAttribute('aria-label', film.name + ' film player');
    const source = filmSource(id, film.file);
    const compact = source !== film.file;
    const original = 'media/' + film.file;
    video.src = 'media/' + source;
    if (selected?.captions) {
      const captions = make('track');
      captions.kind = 'captions';
      captions.label = 'English';
      captions.srclang = 'en';
      captions.src = 'assets/captions/' + selected.captions;
      video.append(captions);
    }
    const start = make('button', 'film-start film-cover-button');
    start.type = 'button';
    const still = make('img');
    still.src = selected ? art(selected, selected.cover) : 'media/' + film.poster;
    still.width = 1280;
    still.height = 720;
    still.alt = '';
    const label = make('span', 'film-play-label', 'Play film');
    playMark(label);
    start.append(still, label);
    function showPlayer() {
      start.hidden = true;
      video.hidden = false;
      video.preload = 'auto';
    }
    let requestedTime;
    function applySeek() {
      if (!video.isConnected || requestedTime === undefined || video.seeking ||
          video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
      if (Math.abs(video.currentTime - requestedTime) < .06) {
        requestedTime = undefined;
      } else {
        video.currentTime = requestedTime;
      }
    }
    function seekTo(seconds) {
      video.pause();
      requestedTime = seconds;
      if (selected?.shots.some(([time]) => time === seconds)) video.poster = art(selected, seconds);
      else if (id === 'cirs-website-launch' && seconds === 30) video.poster = 'assets/cirs-pool-small.webp';
      showPlayer();
      requestAnimationFrame(applySeek);
    }
    // Some media decoders reset an early metadata-only seek to the first frame.
    // Keep the requested shot until the decoder reports its actual position.
    for (const event of ['loadeddata', 'canplay', 'seeked']) {
      video.addEventListener(event, () => requestAnimationFrame(applySeek));
    }
    const frame = new URL(location.href).searchParams.get('frame');
    let initialShot = history.state?.apFilmStart;
    if (frame !== null) initialShot = /^\d{1,4}$/.test(frame) ? Number(frame) : undefined;
    const [minutes, seconds] = film.time.split(':').map(Number);
    if (Number.isInteger(initialShot) && initialShot >= 0 && initialShot < minutes * 60 + seconds) seekTo(initialShot);
    video.addEventListener('seeking', () => {
      if (!start.hidden && video.currentTime > 0) showPlayer();
    });

    const recovery = make('a', 'film-recovery', 'Open the video file directly ↗');
    recovery.href = original;
    recovery.hidden = true;
    start.addEventListener('click', () => {
      showPlayer();
      video.focus({preventScroll: true});
      video.play().catch(() => {
        if (!video.isConnected) return;
        recovery.hidden = false;
      });
    });
    video.addEventListener('error', () => {
      if (!video.isConnected || !video.hasAttribute('src')) return;
      recovery.hidden = false;
      start.hidden = true;
    });
    screen.append(video, start);
    programme.append(screen);
    if (selected) {
      const synopsis = make('p', 'film-synopsis', selected.synopsis);
      synopsis.id = 'film-synopsis-' + id;
      video.setAttribute('aria-describedby', synopsis.id);
      programme.append(synopsis);
      if (id === 'vantara') {
        const finale = make('button', 'film-skip-black', 'Skip black screen to final title →');
        finale.type = 'button';
        finale.hidden = true;
        const refresh = () => { finale.hidden = video.currentTime < 124.8 || video.currentTime >= 161.1; };
        video.addEventListener('timeupdate', refresh);
        video.addEventListener('seeked', refresh);
        finale.addEventListener('click', () => {
          video.currentTime = 161.16;
          video.focus({preventScroll:true});
          refresh();
        });
        screen.append(finale);
        const credit = make('p', 'film-credit', '© 2025 Vasishta Productions. ');
        const programmeLink = make('a', '', 'CIRS theatre programme');
        programmeLink.href = 'https://www.cirschool.org/theatre.html#vasistha';
        programmeLink.target = '_blank';
        programmeLink.rel = 'noopener noreferrer';
        credit.append(programmeLink);
        programme.append(credit);
      }
      if (compact) {
        const originalLink = make('a', 'film-original', 'Open full-resolution film ↗');
        originalLink.href = original;
        originalLink.target = '_blank';
        originalLink.rel = 'noopener';
        synopsis.append(document.createElement('br'),originalLink);
      }
    }
    programme.append(recovery);
    if (selected) addShots(programme, video, seconds => {
      const address = new URL(location.href);
      address.searchParams.set('frame', seconds);
      history.replaceState({...history.state, apFilmStart:seconds}, '', address);
      seekTo(seconds);
    }, selected);
  }

  function addExternal(programme, film) {
    const screen = make('div', 'film-screen');
    const image = make('img');
    image.src = 'media/' + film.poster;
    image.alt = 'Still from ' + film.name;
    const open = make('a', 'film-start film-play-label', 'Watch on Google Drive ↗');
    open.href = film.drive.replace(/\/$/, '') + '/view';
    open.target = '_blank';
    open.rel = 'noopener noreferrer';
    playMark(open);
    screen.append(image, open);
    programme.append(screen);
  }

  function mount(content, id, film) {
    if (!film || (!film.file && !film.drive)) return false;
    const programme = make('div', 'film-programme');
    if (film.file) addPlayer(programme, id, film);
    else addExternal(programme, film);
    const archive = make('a', 'film-archive', '← Film archive');
    archive.href = '#studio';
    programme.append(archive);
    content.append(programme);
    return true;
  }

  window.APFilms = {mount, filmSource};
})();
