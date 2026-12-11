(() => {
  const plate = document.querySelector('.garment-plate');
  if (!plate) return;
  const photo = plate.querySelector('picture img');
  const button = plate.querySelector('.tag-turn');
  const canvas = plate.querySelector('canvas');
  const ink = canvas.getContext('2d');
  if (!ink || !window.ResizeObserver) return;

  const caption = document.querySelector('.tag-caption');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const textures = new Image();
  let ready;
  let frame = 0;
  let progress = 0;
  let back = false;
  let registration;
  button.hidden = false;

  // The desktop photograph and the separately cropped phone photograph share
  // one negative. Map both to those original 1536 × 1024 coordinates.
  function register() {
    const crop = photo.currentSrc.includes('hinge-coat-phone')
      ? {x: 436, y: 117, width: 1100, height: 907}
      : {x: 0, y: 0, width: 1536, height: 1024};
    const box = plate.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const scale = Math.max(box.width / crop.width, box.height / crop.height);
    const density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(box.width * density);
    canvas.height = Math.round(box.height * density);
    registration = {
      zoom: scale * density,
      x: ((box.width - crop.width * scale) / 2 - crop.x * scale) * density,
      y: ((box.height - crop.height * scale) * .54 - crop.y * scale) * density
    };
    if (!canvas.hidden) draw();
  }

  function draw() {
    if (!registration) return;
    const {zoom, x, y} = registration;
    const angle = progress * Math.PI;
    const edge = Math.sin(angle);
    const width = Math.max(.012, Math.abs(Math.cos(angle)));
    ink.setTransform(1, 0, 0, 1, 0, 0);
    ink.clearRect(0, 0, canvas.width, canvas.height);
    ink.setTransform(zoom, 0, 0, zoom, x, y);
    ink.drawImage(textures, 0, 0, 376, 514, 881, 366, 376, 514);
    ink.save();
    // Keep the eyelet fixed on its cord as the stock moves through an edge view.
    ink.transform(.988, .112, -.128, .996, 983, 392);
    ink.translate(107, 31);
    ink.rotate(-.04 * edge);
    ink.transform(width, .105 * edge, 0, 1, 0, 0);
    ink.translate(-107, -31);
    ink.shadowColor = 'rgba(19, 12, 8, .42)';
    ink.shadowBlur = (5 + 7 * edge) * zoom;
    ink.shadowOffsetX = (5 + 16 * edge) * zoom;
    ink.shadowOffsetY = (5 + 5 * edge) * zoom;
    const faceX = progress < .5 ? 382 : 616;
    ink.drawImage(textures, faceX, 0, 230, 440, 0, 0, 230, 440);
    ink.restore();
    // The original cord crosses the upper edge of the moving piece of paper.
    ink.strokeStyle = '#221a11';
    ink.lineWidth = 5.5;
    ink.lineCap = 'round';
    ink.beginPath();
    ink.moveTo(1078.5, 383);
    ink.bezierCurveTo(1077.5, 401, 1076.8, 423.5, 1084.5, 432);
    ink.stroke();
    ink.setTransform(1, 0, 0, 1, 0, 0);
  }

  function finish() {
    cancelAnimationFrame(frame);
    frame = 0;
    progress = back ? 1 : 0;
    canvas.hidden = !back;
    if (back) draw();
    caption.textContent = back ? 'Tag reverse / The three-degree lean' : 'Cover story / Type design';
  }

  function turn() {
    cancelAnimationFrame(frame);
    if (reduced.matches || document.hidden || progress === Number(back)) {
      finish();
      return;
    }
    canvas.hidden = false;
    const from = progress;
    const to = Number(back);
    const start = performance.now();
    const duration = Math.max(180, 690 * Math.abs(to - from));
    function step(now) {
      const elapsed = Math.min(1, (now - start) / duration);
      const ease = elapsed * elapsed * (3 - 2 * elapsed);
      progress = from + (to - from) * ease;
      draw();
      if (elapsed < 1) frame = requestAnimationFrame(step);
      else finish();
    }
    frame = requestAnimationFrame(step);
  }

  function load() {
    textures.src = 'assets/hinge-tag-plates.webp';
    return Promise.all([textures.decode(), photo.decode()]).then(() => {
      register();
      new ResizeObserver(register).observe(plate);
      photo.addEventListener('load', register);
      reduced.addEventListener('change', () => { if (frame && reduced.matches) finish(); });
      document.addEventListener('visibilitychange', () => { if (frame && document.hidden) finish(); });
    });
  }

  button.addEventListener('click', async () => {
    back = !back;
    button.setAttribute('aria-pressed', String(back));
    button.setAttribute('aria-busy', 'true');
    try {
      ready ||= load();
      await ready;
      turn();
    } catch {
      back = false;
      progress = 0;
      ready = undefined;
      canvas.hidden = true;
      button.setAttribute('aria-pressed', 'false');
      caption.textContent = 'Tag unavailable. Open Hinge Display below.';
    } finally {
      button.removeAttribute('aria-busy');
    }
  });
})();
