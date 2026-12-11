(() => {
  const width = 1536;
  const height = 1024;
  const imagePath = 'assets/hinge-knit.webp';
  let fullImage;

  function getFullImage() {
    if (!fullImage) {
      fullImage = new Image();
      fullImage.src = imagePath;
    }
    return fullImage;
  }

  function labelText(value) {
    return Array.from(value.trim().toLocaleUpperCase()).slice(0, 26).join('') || 'HINGE';
  }

  // Draw in the coordinates of the woven patch so screen and export use the same ink.
  function printLettering(canvas, value, includePhoto = false) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const ratio = canvas.width / width;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (includePhoto) ctx.drawImage(getFullImage(), 0, 0, width, height);
    ctx.save();
    ctx.transform(1, -.115, .069, 1, 282, 367);
    ctx.fillStyle = '#23221e';
    ctx.globalCompositeOperation = includePhoto ? 'multiply' : 'source-over';
    ctx.globalAlpha = .92;
    ctx.textBaseline = 'alphabetic';
    const word = labelText(value);
    ctx.font = '360px Hinge, Arial, sans-serif';
    const advance = ctx.measureText(word).width;
    const size = Math.min(360, 360 * 907 / Math.max(advance, 1));
    ctx.font = size + 'px Hinge, Arial, sans-serif';
    const metrics = ctx.measureText(word);
    const inkHeight = metrics.actualBoundingBoxAscent || size * .73;
    ctx.fillText(word, 0, 204 + inkHeight * .5);
    ctx.fillRect(1, 346, 912, 3);
    ctx.font = '500 27px Arial, sans-serif';
    ctx.fillText('HINGE DISPLAY', 1, 392);
    ctx.textAlign = 'right';
    ctx.fillText('ANANDA PRIYAN', 911, 392);
    ctx.restore();
  }

  function create(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  function renderFabric(container, value) {
    const canvas = create('canvas', 'label-ink');
    canvas.width = 1200;
    canvas.height = 800;
    canvas.setAttribute('aria-hidden', 'true');
    container.append(canvas);
    const draw = () => printLettering(canvas, value());
    document.fonts.load('120px Hinge', 'HINGE').then(draw, draw);
    return draw;
  }

  function mount(container) {
    const introduction = create('p', 'case-intro', 'Hinge started with the letters in my name. I built the alphabet with AI for this portfolio. The bars turn up at the ends, and every letter leans forward three degrees. Try it on the sweatshirt label.');
    const specimen = create('div', 'label-specimen');
    const fabric = create('div', 'label-cloth');
    const photograph = create('img', 'label-photo');
    photograph.src = imagePath;
    photograph.alt = 'A woven cream label stitched onto black sweatshirt fabric.';
    photograph.width = width;
    photograph.height = height;
    fabric.append(photograph);
    const controls = create('div', 'label-controls');
    const label = create('label', '', 'Your lettering');
    const field = create('input', 'label-field');
    field.type = 'text';
    field.id = 'label-word';
    field.autocomplete = 'off';
    field.spellcheck = false;
    field.maxLength = 26;
    field.value = 'AP / 007';
    label.htmlFor = field.id;
    const download = create('a', 'label-download', 'Save specimen ↓');
    download.setAttribute('aria-disabled', 'true');
    const status = create('span', 'label-status');
    status.setAttribute('role', 'status');
    controls.append(label, field, download, status);
    specimen.append(fabric, controls);
    const construction = create('details', 'type-construction');
    const heading = create('summary', '', 'Inside the lettering');
    const plate = create('img', '');
    plate.src = 'assets/hinge-construction.svg';
    plate.alt = 'The original H and 7 outlines. Vermilion highlights the rising crossbar and the clipped underside of the seven.';
    plate.width = 1000;
    plate.height = 396;
    plate.loading = 'lazy';
    const note = create('p', '', 'On a 760-unit capital, the middle of the H rises 22 units from left to right. The underside of the 7 repeats that upward cut. Both letters lean forward three degrees.');
    construction.append(heading, plate, note);
    container.append(introduction, specimen, construction);
    const redraw = renderFabric(fabric, () => field.value);
    let revision = 0;
    let timer = 0;
    let currentUrl;
    async function prepareFile(id, word) {
      try {
        await Promise.all([getFullImage().decode(), document.fonts.load('120px Hinge')]);
        if (id !== revision) return;
        const proof = document.createElement('canvas');
        proof.width = width;
        proof.height = height;
        printLettering(proof, word, true);
        const blob = await new Promise(resolve => proof.toBlob(resolve, 'image/jpeg', .93));
        if (id !== revision) return;
        if (!blob) throw new Error('Unable to create file');
        if (currentUrl) URL.revokeObjectURL(currentUrl);
        currentUrl = URL.createObjectURL(blob);
        download.href = currentUrl;
        download.download = 'AP-Hinge-' + (labelText(word).replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '') || 'Specimen') + '.jpg';
        download.removeAttribute('aria-disabled');
      } catch {
        if (id === revision) status.textContent = 'The image could not load. Reopen the specimen to try again.';
      }
    }
    function queueFile() {
      clearTimeout(timer);
      const id = ++revision;
      const word = field.value;
      download.removeAttribute('href');
      download.setAttribute('aria-disabled', 'true');
      status.textContent = '';
      timer = setTimeout(() => prepareFile(id, word), 140);
    }
    field.addEventListener('input', () => { redraw(); queueFile(); });
    download.addEventListener('click', () => {
      if (download.hasAttribute('href')) status.textContent = 'Specimen ready to save.';
    });
    queueFile();
    return () => {
      revision++;
      clearTimeout(timer);
      if (currentUrl) URL.revokeObjectURL(currentUrl);
    };
  }

  window.APTypeLabel = { mount };
})();
