(() => {
  'use strict';

  const printSource = document.getElementById('print-source')?.content;
  const one = (selector, root = document) => root.querySelector(selector);
  const button = one('#print-issue');
  if (!button || !printSource) return;

  const site = new URL(one('link[rel="canonical"]').href);
  let printing = false;

  function make(tag, className, value) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (value) element.textContent = value;
    return element;
  }

  function webAddress(href) {
    const address = new URL(href, site);
    // PDF readers need a web link here. Chromium treats a fragment on the
    // printed document's own URL as a destination inside the PDF instead.
    if (address.hash && address.href.split('#')[0] === location.href.split('#')[0]) {
      address.pathname = site.pathname + 'index.html';
    }
    return address.href;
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
        const anchor = make('a', '', address.host + address.pathname + address.search + address.hash);
        anchor.href = webAddress(address.href);
        source.append(anchor);
        one('.case-body', dialog).append(source);
      }
      return dialog;
    }
    let issue = one('#edition-print-content');
    if (!issue) {
      issue = printSource.firstElementChild.cloneNode(true);
      for (const address of issue.querySelectorAll('a[data-web]')) {
        address.href = webAddress(address.getAttribute('href'));
      }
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
