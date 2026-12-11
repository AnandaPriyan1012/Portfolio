(() => {
  'use strict';

  const one = (selector, root = document) => root.querySelector(selector);
  const text = selector => one(selector).textContent.trim();
  const button = one('#print-issue');
  if (!button) return;

  const site = new URL(one('link[rel="canonical"]').href);
  let printing = false;

  function make(tag, className, value) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (value) element.textContent = value;
    return element;
  }

  function link(label, href) {
    const element = make('a', '', label);
    const address = new URL(href, site);
    // PDF readers need a web link here. Chromium treats a fragment on the
    // printed document's own URL as a destination inside the PDF instead.
    if (address.hash && address.href.split('#')[0] === location.href.split('#')[0]) {
      address.pathname = site.pathname + 'index.html';
    }
    element.href = address.href;
    return element;
  }

  function plate(selector, caption, className = '') {
    const original = one(selector);
    const image = make('img');
    image.alt = original.getAttribute('alt') || caption;
    image.src = original.dataset.src || original.dataset.href || original.currentSrc || original.getAttribute('src');
    const crop = make('div', 'ink-crop');
    crop.append(image);
    const figure = make('figure', className);
    figure.append(crop, make('figcaption', '', caption));
    return figure;
  }

  function leaf(name, title, number, slug) {
    const page = make('section', 'ink-leaf ink-' + slug);
    page.id = 'ink-' + slug;
    const header = make('header', 'ink-rail');
    header.append(make('span', '', 'AP / SEVEN'), make('span', '', name));
    const heading = make('h2', 'ink-title', title);
    const body = make('div', 'ink-story');
    const footer = make('footer', 'ink-folio');
    const address = link(site.host + '/#' + slug, '#' + slug);
    footer.append(address, make('span', '', String(number).padStart(2, '0')));
    page.append(header, heading, body, footer);
    return {page, body, heading};
  }

  function cover() {
    const {page, body, heading} = leaf(text('.cover-running > span'), '', 1, 'hinge');
    heading.replaceChildren(make('span', '', 'AP'), make('i', '', '/'), make('span', '', 'Seven'));
    body.append(
      make('p', 'ink-intro', text('.mag-mast > p')),
      plate('.coat-photo img', one('.coat-photo img').alt),
      link(text('#hinge-cover-title'), '#hinge')
    );
    const nav = make('nav', 'ink-contents');
    nav.append(make('h3', '', text('#index-title')));
    [
      ['#cirs', '02'], ['#vantara', '03'], ['#accuflow', '04'], ['#about', '05']
    ].forEach(([href, number]) => {
      const index = one('.index-links a[href="' + href + '"]');
      const item = make('a', '', index ? one('span', index).textContent : text('#about-title'));
      item.setAttribute('href', '#ink-' + href.slice(1));
      item.append(make('span', '', number));
      nav.append(item);
    });
    body.append(nav);
    return page;
  }

  function school() {
    const {page, body} = leaf(text('.field-running-head > span:last-child'), text('#field-story-title'), 2, 'cirs');
    body.append(plate('.school-poster image', text('.field-photo figcaption > span'), 'ink-wide'));
    const detail = make('div', 'ink-two');
    detail.append(make('p', 'ink-copy', text('.field-story > p')),
      plate('.field-proof img', 'Admissions Guide · ' + text('.field-proof figcaption span'), 'ink-phone'));
    body.append(detail);
    return page;
  }

  function film() {
    const {page, body} = leaf(text('.vantara-running-head span') + ' / ' + text('.vantara-running-head time'), text('#vantara-plate-name'), 3, 'vantara');
    body.append(
      plate('.vantara-opening .vantara-blue', 'Trailer poster  /  ' + one('.vantara-opening .vantara-blue').alt, 'ink-wide'),
      plate('.vantara-amber-print img', text('.vantara-time time') + '  /  ' + text('.vantara-frame-title'), 'ink-film-second')
    );
    return page;
  }

  function product() {
    const {page, body} = leaf(text('.acu-running-head span'), text('#acu-story-title'), 4, 'accuflow');
    body.append(make('p', 'ink-copy', text('.acu-story > p')));
    const proofs = make('div', 'ink-two');
    proofs.append(plate('.acu-kit-detail img', 'Starter kit · ' + text('.acu-kit-print figcaption span'), 'ink-kit'),
      plate('.acu-guide-print img', text('.acu-guide-print figcaption'), 'ink-guide'));
    body.append(proofs);
    return page;
  }

  function note() {
    const {page, body} = leaf(text('.about-text .eyebrow'), text('#about-title'), 5, 'about');
    body.append(plate('.pool-print img', text('.pool-print figcaption > span') + '  /  00:30', 'ink-wide'));
    const paragraphs = make('div', 'ink-note');
    one('.about-text').querySelectorAll(':scope > p:not(.eyebrow)').forEach(p => {
      paragraphs.append(make('p', 'ink-copy', p.textContent));
    });
    const email = one('#contact').getAttribute('href');
    body.append(paragraphs, link(email.slice('mailto:'.length), email));
    return page;
  }

  function prepare() {
    const dialog = one('#detail[open]');
    if (dialog) {
      // The native film controls can be in use when printing. Capture the selected frame.
      const video = one('.film-screen video:not([hidden])', dialog);
      if (video && video.readyState >= 2 && video.videoWidth && !one('.ink-film-freeze', dialog)) {
        const canvas = make('canvas', 'ink-film-freeze');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d').drawImage(video, 0, 0);
        video.parentNode.append(canvas);
      }
      dialog.querySelectorAll('img[loading="lazy"]').forEach(img => { img.loading = 'eager'; });
      if (dialog.dataset.project && !one('.ink-case-source', dialog)) {
        const source = make('p', 'ink-case-source');
        const address = new URL(site);
        address.hash = dialog.dataset.project;
        if (video?.readyState >= 2 && video.currentTime > 0) {
          const second = Math.min(Math.floor(video.currentTime), Math.ceil(video.duration) - 1);
          address.searchParams.set('frame', second);
        }
        source.append(link(address.host + address.pathname + address.search + address.hash, address.href));
        one('.case-body', dialog).append(source);
      }
      return dialog;
    }
    let issue = one('#edition-print-content');
    if (!issue) {
      issue = make('div');
      issue.id = 'edition-print-content';
      issue.append(cover(), school(), film(), product(), note());
      document.body.append(issue);
    }
    return issue;
  }

  function finish() {
    one('#edition-print-content')?.remove();
    one('.ink-film-freeze')?.remove();
    one('.ink-case-source')?.remove();
    printing = false;
  }

  async function printIssue() {
    if (printing) return;
    printing = true;
    try {
      const surface = prepare();
      await Promise.allSettled([
        ...Array.from(surface.querySelectorAll('img[src]'), img => img.decode()),
        document.fonts.load('18pt Hinge'), document.fonts.load('12pt Absans')
      ]);
      window.print();
    } finally {
      printing = false;
    }
  }

  button.addEventListener('click', printIssue);
  window.addEventListener('keydown', event => {
    if (event.key.toLowerCase() !== 'p' || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!event.repeat) printIssue();
  });
  window.addEventListener('beforeprint', prepare);
  window.addEventListener('afterprint', finish);
  button.hidden = false;
})();
