(() => {
  const movie = document.querySelector('video');
  const play = document.getElementById('play');
  play.hidden = !!movie.error;
  movie.controls = false;
  function watch() {
    if (movie.error) return;
    play.hidden = true;
    movie.controls = true;
    movie.play().catch(() => {
      if (!movie.error && !movie.currentTime) {
        movie.controls = false;
        play.hidden = false;
      }
    });
  }
  movie.addEventListener('click', () => { if (!movie.controls) watch(); });
  play.addEventListener('click', watch);
  movie.addEventListener('ended', () => {
    movie.controls = false;
    play.lastChild.nodeValue = 'Replay film';
    play.hidden = false;
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) movie.pause(); });
  // Only a visitor who asked to watch gets automatic playback. On browsers
  // that require a tap inside the player the cover remains actionable.
  if (window.frameElement?.hasAttribute('data-watch')) watch();
})();
