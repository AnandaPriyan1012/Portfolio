// Stable project addresses also accept links from the earlier portfolio.
(() => {
  const workCases = new Map([
    ['cirs', {
      name: 'CIRS website', category: 'Web design & development',
      links: [['Visit CIRS','https://cirschool.org/'], ['Open the Admissions Guide','https://cirschool.org/admissions.html'], ['Watch the launch film','#cirs-website-launch']]
    }],
    ['community', {
      name: 'Vallalar Sathya Dharmasalai', category: 'Volunteer work',
      links: [['Open the English page','https://vallalar-sathya-dharmasalai.vercel.app/en/about/']]
    }],
    ['accuflow', {
      name: 'AcuFlow', category: 'Product & interaction prototype',
      links: [['Open the prototype','https://accuflow-premium-ai.netlify.app/']]
    }],
    ['airkart', { name: 'AirKart', category: 'Student venture · Team concept', links: [] }]
  ]);
  const films = new Map([
    ['vantara', {name:'Vantara',kind:'Masquerade trailer',time:'2:46',poster:'vantara-masquerade-poster.jpg',file:'vantara-masquerade-1080p.mp4'}],
    ['ted-ed-2026', {name:'TED-Ed auditions',kind:'Audition film',time:'0:32',poster:'teded-auditions-poster.jpg',file:'teded-auditions-web.mp4'}],
    ['cirs-website-launch', {name:'CIRS website launch',kind:'Launch film',time:'0:38',poster:'cirs-website-launch-poster.jpg',file:'cirs-website-launch-web.mp4'}],
    ['cck-trailer', {name:'CCK trailer',kind:'Trailer',time:'2:22',poster:'cck-trailer-still.jpg',drive:'https://drive.google.com/file/d/1FXMI8GoosQllewx87S8_lJDXRULukrYA'}],
    ['farewell-video', {name:'Farewell video',kind:'Farewell AA',time:'4:18',poster:'farewell-film-still.jpg',drive:'https://drive.google.com/file/d/1zxuYX1UAG8FwYlfYhWP-SAnP4jaRx5MN'}]
  ]);
  const specials = new Map([
    ['stilltype', {name:'Stilltype',category:'Offline dictation for Windows',page:'stilltype/'}],
    ['drop-007', {name:'Drop 007',category:'A Hinge Display collection',page:'drop-007/'}],
    ['one-last-change', {name:'One last change',category:'Behind the build',page:'one-last-change/'}],
    ['seventeen', {name:'Seventeen',category:'Personal film · 0:20',page:'seventeen/'}],
    ['studio', {name:'Film archive',category:'Trailers, auditions & school films'}],
    ['outside-in', {name:'Outside In',category:'Interactive photography study'}],
    ['hinge', {name:'Hinge Display',category:'Original typeface'}]
  ]);
  const aliases = new Map([['creative','studio'], ['masquerade-trailer','vantara']]);
  const canonical = id => aliases.get(id) || id;
  const storySelector = 'a[href^="#"], a[data-film-start]';
  function storyURL(id, frame) {
    const url = new URL(location.href);
    url.hash = id;
    url.searchParams.delete('frame');
    if (Number.isInteger(frame)) url.searchParams.set('frame', frame);
    return url;
  }
  const valid = id => workCases.has(id) || films.has(id) || specials.has(id);
  const detail = document.getElementById('detail');
  const listing = document.getElementById('work');
  const title = document.getElementById('case-title');
  const kind = document.getElementById('case-kind');
  const content = document.getElementById('case-content');
  const back = detail.querySelector('.close');
  const heading = title.closest('.edition-heading');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let entrance = [];
  const defaultTitle = document.title;
  let activeId = '';
  let pendingReturn = false;
  let teardownCase;

  function element(tag, text, className) {
    const item = document.createElement(tag);
    if (text) item.textContent = text;
    if (className) item.className = className;
    return item;
  }
  function link(text, href, className = 'textlink') {
    const a = element('a', text, className);
    a.href = href;
    if (/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    return a;
  }
  function image(src, alt) {
    const img = element('img');
    img.src = src;
    img.alt = alt;
    img.decoding = 'async';
    return img;
  }
  function renderArchive() {
    const programme = new Map(films);
    programme.set('seventeen', {name:'Seventeen', kind:'Personal film', time:'0:20'});
    const seconds = [...programme.values()].reduce((sum, film) => {
      const [minutes, remainder] = film.time.split(':').map(Number);
      return sum + minutes * 60 + remainder;
    }, 0);
    kind.textContent = programme.size + ' films · ' + Math.floor(seconds / 60) + 'm ' + (seconds % 60) + 's';

    // The decorative reel exists only inside the open archive. Give the still
    // first paint and keep it for low data, reduced motion or blocked playback.
    const reel = element('video', '', 'archive-reel');
    reel.muted = reel.defaultMuted = reel.playsInline = true;
    reel.disablePictureInPicture = true;
    reel.setAttribute('aria-hidden', 'true');
    reel.tabIndex = -1;
    reel.preload = 'none';
    reel.poster = 'media/archive-reel.webp';
    content.append(reel);
    const playReel = () => {
      if (!detail.open || activeId !== 'studio' || !reel.isConnected || reducedMotion.matches ||
          navigator.connection?.saveData || document.hidden) {
        reel.pause();
        return;
      }
      if (!reel.hasAttribute('src')) reel.src = 'media/archive-reel.mp4';
      if (!reel.ended) reel.play().catch(() => {});
    };
    const cue = requestAnimationFrame(playReel);
    document.addEventListener('visibilitychange', playReel);
    reducedMotion.addEventListener('change', playReel);
    teardownCase = () => {
      cancelAnimationFrame(cue);
      document.removeEventListener('visibilitychange', playReel);
      reducedMotion.removeEventListener('change', playReel);
    };
    for (const [id, film] of programme) {
      const row = link('', '#' + id, 'archive-row');
      const photo = image(id === 'seventeen' ? 'seventeen/cover.webp' : id === 'ted-ed-2026' ? 'assets/film-frames/teded-0025.webp' : 'assets/film-index/' + id + '.webp', '');
      photo.loading = 'lazy';
      const credit = element('span');
      credit.append(element('strong', film.name), element('small', film.kind));
      row.append(photo, credit, element('span', film.time, 'archive-time'));
      content.append(row);
    }
  }
  function renderFilm(id, film) {
    if (window.APFilms?.mount(content, id, film)) return;
    if (film.file) {
      const video = element('video');
      video.controls = true;
      video.playsInline = true;
      video.preload = 'none';
      video.poster = 'media/' + film.poster;
      video.src = 'media/' + film.file;
      video.style.width = '100%';
      video.setAttribute('aria-label', film.name);
      content.append(video);
    } else {
      const fig = element('figure', '', 'case-media');
      fig.append(image('media/' + film.poster, 'A still from ' + film.name + '.'));
      content.append(fig, link('Watch on Google Drive ↗', film.drive + '/view'));
    }
    const nav = element('div', '', 'case-links');
    nav.append(link('← Film archive', '#studio'));
    content.append(nav);
  }
  function outsideIn() {
    const intro = element('p', 'This started with an orange camera and a question. What would it feel like to step through the lens? Open the study to frame a picture and take a postcard with you.', 'case-intro');
    const actions = element('div', '', 'case-links');
    actions.append(link('Enter Outside In ↗', 'outside-in/'));
    const plate = link('', 'outside-in/', 'camera-plate');
    plate.append(image('assets/camera.webp', 'Enter the lens of a translucent orange point-and-shoot camera.'));
    content.append(intro, actions, plate);
  }
  function clearMedia() {
    cancelEntrance();
    teardownCase?.();
    teardownCase = undefined;
    for (const video of content.querySelectorAll('video,audio')) {
      video.pause();
      video.removeAttribute('src');
      for (const source of video.querySelectorAll('source')) source.remove();
      video.load();
    }
    content.replaceChildren();
    delete detail.dataset.fullpage;
  }
  function cancelEntrance() {
    for (const animation of entrance) animation.cancel();
    entrance = [];
  }
  function enterCase() {
    if (document.hidden || !title.animate || matchMedia('print').matches || (reducedMotion.matches && !fullDrive)) return;
    const easing = 'cubic-bezier(.2,.78,.25,1)';
    entrance = [
      title.animate([{opacity:.76, transform:'translateY(.115em)'}, {opacity:1, transform:'none'}],
        {duration:260, easing}),
      heading.animate([{backgroundSize:'4% 1px'}, {backgroundSize:'100% 1px'}],
        {duration:320, easing})
    ];
  }
  window.addEventListener('beforeprint', cancelEntrance);
  reducedMotion.addEventListener('change', () => { if (reducedMotion.matches && !fullDrive) cancelEntrance(); });
  // Full-screen projects stay independent, so a shared URL works without
  // fetching the main camera sequence or the other projects.
  function openPage(item) {
    const frame = element('iframe', '', 'edition-page');
    frame.title = item.name;
    frame.setAttribute('allowfullscreen', '');
    if (activeId === 'seventeen' && history.state?.apWatch && navigator.userActivation?.isActive) {
      frame.setAttribute('allow', 'autoplay; fullscreen');
      frame.setAttribute('data-watch', '');
    }
    frame.src = item.page;
    detail.dataset.fullpage = '';
    const onMessage = event => {
      if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
      if (event.data === 'ap:leave-project') exitCase();
    };
    window.addEventListener('message', onMessage);
    frame.addEventListener('load', () => {
      if (frame.isConnected && frame.contentDocument?.querySelector('[data-exit-project]')) {
        detail.dataset.fullpage = 'loaded';
        frame.focus({preventScroll:true});
      }
    }, {once:true});
    content.append(frame);
    teardownCase = () => window.removeEventListener('message', onMessage);
  }
  function show(id) {
    if (activeId === id && detail.open) return;
    clearMedia();
    activeId = id;
    const item = workCases.get(id) || films.get(id) || specials.get(id);
    title.textContent = item.name;
    kind.textContent = item.category || item.kind + ' · ' + item.time;
    document.title = item.name + ' — Ananda Priyan';
    detail.dataset.project = id;
    if (item.page) openPage(item);
    else if (workCases.has(id)) {
      if (!window.APStudies?.mount(content, id, item)) {
        for (const [label, href] of item.links) content.append(link(label, href));
      }
    } else if (films.has(id)) {
      renderFilm(id, item);
    }
    else if (id === 'studio') renderArchive();
    else if (id === 'hinge') teardownCase = window.APTypeLabel?.mount(content);
    else outsideIn();
    if (id === 'hinge' || id === 'accuflow') {
      const tee = id === 'hinge';
      const more = link('', tee ? '#drop-007' : '#stilltype', 'edition-related');
      more.append(element('small', tee ? 'Hinge on fabric' : 'Another build'),
        element('strong', tee ? 'Shop Drop 007 ↗' : 'Try Stilltype ↗'));
      content.append(more);
    }
    if (!detail.open) detail.showModal();
    detail.scrollTop = 0;
    const reading = history.state?.apCaseReading;
    if (reading) {
      restoreReading(detail, reading, back);
      requestAnimationFrame(() => {
        if (detail.open && activeId === id) restoreReading(detail, reading, back);
      });
    } else {
      back.focus({preventScroll:true});
      if (!item.page) enterCase();
    }
  }
  function storyLinks(region, hash) {
    return [...region.querySelectorAll(storySelector)].filter(link => link.hash === hash);
  }
  function rememberReading(region, anchor) {
    const rect = anchor.getBoundingClientRect();
    return {
      y: region === detail ? detail.scrollTop : window.scrollY,
      garage: region === listing && window.scrollY <= 1,
      directory: Boolean(anchor.closest('#route-directory')),
      routeProgress: region === listing ? window.APRoad?.progress() : undefined,
      width: innerWidth,
      height: innerHeight,
      hash: anchor.hash,
      occurrence: storyLinks(region, anchor.hash).indexOf(anchor),
      center: (rect.top + rect.height / 2) / innerHeight
    };
  }
  function restoreReading(region, saved, fallback) {
    const scroller = region === detail ? detail : window;
    if (region === listing && Number.isFinite(saved?.routeProgress) && window.APRoad) {
      if (saved.directory && document.getElementById('route-directory').open) return;
      if (saved.garage) {
        window.scrollTo({top:0, behavior:'instant'});
        document.querySelector('.plate-proof')?.focus({preventScroll:true});
      } else window.APRoad.restore(saved.routeProgress, saved.hash);
      if (saved.directory && !document.getElementById('route-directory').open) window.APRoad.reopenDirectory(saved.hash, saved.garage);
      return;
    }
    const matches = saved?.hash ? storyLinks(region, saved.hash) : [];
    let opener = matches[saved?.occurrence];
    // An index link can live inside a disclosure that closed on a reload.
    const disclosure = opener?.closest('details');
    if (disclosure && !disclosure.open) disclosure.open = true;
    if (!opener?.getClientRects().length) opener = matches.find(link => link.getClientRects().length);
    const target = opener || fallback;
    if (opener && (saved.width !== innerWidth || saved.height !== innerHeight)) {
      const rect = opener.getBoundingClientRect();
      const frame = region === detail ? detail.getBoundingClientRect() : {top:0, bottom:innerHeight};
      const header = region.querySelector(region === detail ? '.dialog-bar' : '.site-header');
      const start = frame.top + (header?.offsetHeight || 0) + 8;
      const bottom = Math.max(start, frame.bottom - 8 - rect.height);
      const top = Math.min(bottom, Math.max(start, saved.center * innerHeight - rect.height / 2));
      scroller.scrollBy({top:rect.top - top, behavior:'instant'});
    } else if (saved) {
      scroller.scrollTo({top:saved.y, behavior:'instant'});
    } else {
      target.scrollIntoView({block:'start', behavior:'instant'});
    }
    if (!opener && region !== detail && !target.hasAttribute('tabindex')) target.tabIndex = -1;
    target.focus({preventScroll:true});
  }
  function restoreListing() {
    const target = document.getElementById(location.hash.slice(1)) || listing;
    restoreReading(listing, history.state?.apListing, target);
  }
  function sync() {
    const id = canonical(location.hash.slice(1));
    if (valid(id)) { show(id); return; }
    if (detail.open || pendingReturn) {
      pendingReturn = false;
      clearMedia();
      detail.close();
      activeId = '';
      delete detail.dataset.project;
      document.title = defaultTitle;
      restoreListing();
      // Some engines need a second layout pass for focus after closing a
      // dialog. A wheel event or a new anchor may already own the camera.
      const returnedAt = scrollY, route = location.hash;
      requestAnimationFrame(() => {
        if (!detail.open && route === location.hash && Math.abs(scrollY - returnedAt) < 1) restoreListing();
      });
    }
  }
  function exitCase() {
    if (pendingReturn || !detail.open) return;
    pendingReturn = true;
    const depth = history.state?.apCaseDepth;
    if (Number.isInteger(depth) && depth > 0) history.go(-depth);
    else {
      history.replaceState(null, '', storyURL('work'));
      sync();
    }
  }
  document.addEventListener('click', event => {
    const anchor = event.target.closest?.(storySelector);
    if (!anchor || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const id = canonical(anchor.hash.slice(1));
    if (!valid(id)) return;
    event.preventDefault();
    if (detail.open && activeId === id) return;
    let depth = Number(history.state?.apCaseDepth) || 0;
    if (!detail.open) {
      history.replaceState({...history.state, apListing:rememberReading(listing, anchor)}, '', location.href);
      depth = 0;
    } else if (depth > 0) {
      history.replaceState({...history.state, apCaseReading:rememberReading(detail, anchor)}, '', location.href);
    }
    // Direct project links have no local listing behind them. Inner links
    // replace that entry so closing the sheet never leaves the portfolio.
    const state = {};
    if (anchor.classList.contains('meet-film') || (id === 'seventeen' && anchor.id === 'road-companion')) state.apWatch = true;
    const filmStart = Number(anchor.dataset.filmStart);
    if (Number.isFinite(filmStart)) state.apFilmStart = filmStart;
    const destination = storyURL(id, filmStart);
    if (detail.open && depth === 0) history.replaceState(state, '', destination);
    else history.pushState({...state, apCaseDepth:depth + 1}, '', destination);
    sync();
    // A Play or Watch link carries the original gesture into the native player.
    // Contents links and browser history open the quiet reading view.
    if (anchor.hasAttribute('data-film-play')) content.querySelector('.film-cover-button')?.click();
  });
  back.addEventListener('click', exitCase);
  detail.addEventListener('cancel', event => { event.preventDefault(); exitCase(); });
  detail.addEventListener('click', event => {
    if (event.target !== detail) return;
    const rect = detail.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) exitCase();
  });
  window.addEventListener('popstate', sync);
  window.addEventListener('hashchange', sync);
  const url = new URL(location.href);
  if (url.hash === '#ap-underground' || (!url.hash && url.searchParams.get('open') === 'ap-underground')) {
    url.searchParams.delete('open');
    url.hash = 'garage-cover';
    history.replaceState(history.state, '', url);
  }
  const oldProject = canonical(url.searchParams.get('open') || '');
  if (!url.hash && (valid(oldProject) || ['work','about','contact'].includes(oldProject))) {
    url.searchParams.delete('open');
    url.hash = oldProject;
    history.replaceState(history.state,'',url);
    if (!valid(oldProject)) requestAnimationFrame(() => document.getElementById(oldProject)?.scrollIntoView());
  } else if ((!url.hash && url.searchParams.has('open')) ||
      (url.hash && !['#cinema-seat', '#finale'].includes(url.hash) &&
        !valid(canonical(url.hash.slice(1))) && !document.getElementById(url.hash.slice(1)))) {
    url.searchParams.delete('open');
    url.hash = 'work';
    history.replaceState(history.state, '', url);
    requestAnimationFrame(() => document.getElementById('work').scrollIntoView());
  }
  sync();

  // A cold fragment visit can keep the old pixel offset when a phone turns.
  // Hand scrolling fully back to the reader on their first input.
  if (['#work', '#project-index', '#about'].includes(location.hash) &&
      performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
    const section = document.getElementById(location.hash.slice(1));
    const visit = new AbortController();
    let width = innerWidth;
    for (const event of ['keydown', 'pointerdown', 'touchmove', 'wheel', 'hashchange', 'pagehide']) {
      addEventListener(event, () => visit.abort(), {passive:true, signal:visit.signal});
    }
    addEventListener('resize', () => {
      if (width === innerWidth) return;
      width = innerWidth;
      requestAnimationFrame(() => {
        if (!visit.signal.aborted && location.hash === '#' + section.id && !detail.open) {
          section.scrollIntoView({behavior:'instant'});
        }
      });
    }, {signal:visit.signal});
  }
})();
