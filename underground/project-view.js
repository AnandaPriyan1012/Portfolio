// The same project opens directly from a shared link or inside the drive.
// Keep the drive's scroll position and give Escape to an inner dialog first.
(() => {
  const errorNotice = document.getElementById('playback-error');
  if (errorNotice) {
    const film = document.querySelector('video');
    const showError = () => {
      errorNotice.hidden = false;
      film.controls = false;
      const play = document.getElementById('play');
      if (play) play.hidden = true;
    };
    film.addEventListener('error', showError);
    film.addEventListener('loadeddata', () => { errorNotice.hidden = true; });
    if (film.error) showError();
  }

  if (parent === window) return;
  const leave = () => parent.postMessage('ap:leave-project', location.origin);
  document.querySelectorAll('[data-exit-project]').forEach(link => {
    const label = link.querySelector('[data-exit-label]');
    if (label) label.textContent = 'Back to drive';
    link.addEventListener('click', event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      leave();
    });
  });
  // Anchor scrolling inside a frame must not add an extra browser history
  // step between a project and its parent camera position.
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const section = document.getElementById(link.hash.slice(1));
    if (!section) return;
    event.preventDefault();
    section.scrollIntoView({block:'start'});
  });
  window.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || document.fullscreenElement ||
        document.querySelector('dialog[open]') || document.querySelector('video')?.webkitDisplayingFullscreen) return;
    event.preventDefault();
    leave();
  });
})();
