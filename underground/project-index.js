(() => {
  const list = document.querySelector('.index-links');
  const frame = document.querySelector('.index-proof-frame');
  const caption = document.querySelector('.index-proof figcaption');
  const wideScreen = matchMedia('(min-width: 851px)');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const proofs = new Map([
    ['cirs', ['media/cirs-admissions.webp', 'Admissions Guide, CIRS']],
    ['vantara', ['assets/film-frames/vantara-0061.webp', 'Amber stage, Vantara']],
    ['hinge', ['assets/hinge-proof.webp', 'Hinge Display on woven fabric']],
    ['accuflow', ['media/atlas-accuflow-home-desktop.webp', 'The AcuFlow product page']],
    ['community', ['media/vallalar-language-ta-desktop.webp', 'Kalpakkam Vallalar · Tamil homepage']],
    ['airkart', [null, 'One route shared by two orders, AirKart']],
    ['stilltype', ['stilltype/cover.webp', 'Stilltype for Windows']],
    ['studio', ['assets/film-frames/teded-0025.webp', 'Title card, TED-Ed auditions']]
  ]);
  let selected = frame.dataset.proof;
  let hovered;
  function setProof(id) {
    if (selected === id || !proofs.has(id) || !wideScreen.matches) return;
    selected = id;
    const [src, label] = proofs.get(id);
    if (!src) {
      const diagram = document.createElement('div');
      diagram.className = 'index-route';
      diagram.setAttribute('aria-hidden', 'true');
      for (const letter of ['A','B','→']) {
        const node = document.createElement('span');
        node.textContent = letter;
        diagram.append(node);
      }
      show(diagram);
      return;
    }
    const photo = new Image();
    photo.alt = '';
    photo.onload = () => { if (selected === id) show(photo); };
    photo.src = src;
    function show(item) {
      frame.dataset.proof = id;
      frame.replaceChildren(item);
      caption.textContent = label;
      if (motion.matches && item.animate)
        item.animate([{clipPath:'inset(0 0 12% 0)',opacity:.8},{clipPath:'inset(0)',opacity:1}],{duration:205,easing:'ease-out'});
    }
  }
  function preview(event) {
    const a = event.target.closest('a');
    clearTimeout(hovered);
    if (!a || !list.contains(a) || !wideScreen.matches) return;
    const id = a.hash.slice(1);
    if (event.type === 'focusin') setProof(id);
    else if (event.pointerType !== 'touch') hovered = setTimeout(() => setProof(id), 100);
  }
  list.addEventListener('pointerover',preview);
  list.addEventListener('pointerleave',() => clearTimeout(hovered));
  list.addEventListener('focusin',preview);
})();
