(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const tray = $('tray'), content = $('contents'), premiere = $('premiere');
  const video = premiere.querySelector('video');
  const header = document.querySelector('header');
  // Maintain contrast when the bag moves over the pale collection.
  new IntersectionObserver(([entry]) => {
    header.classList.toggle('solid', !entry.isIntersecting);
  }, {rootMargin:'-152px 0px 0px'}).observe(document.querySelector('.runway'));
  const money = amount => '₹' + amount.toLocaleString('en-IN');
  const pieces = {
    crew: {
      name:'Specimen Crew', finish:'Washed charcoal · Heavyweight cotton', price:3400,
      story:'Dropped shoulders, a deep rib at the collar and a cracked bone print across the back. The letters lean three degrees, just like the typeface.',
      detail:'../assets/hinge-proof.webp', alt:'A woven Hinge neck label stitched to charcoal cotton.',
      width:[55,58,61,64,67], length:[63,65,67,69,71]
    },
    coat: {
      name:'No. 7 Overcoat', finish:'Tobacco brown · Brushed wool', price:9700,
      story:'A long, single-breasted cut with a wide notch lapel and a little extra room for the crew underneath. I kept the lettering on the swing tag.',
      detail:'../assets/hinge-coat-960.webp', alt:'AP 7 swing tag on the notched wool lapel.',
      width:[53,56,59,62,65], length:[108,110,112,114,116]
    }
  };
  const sizes = ['XS','S','M','L','XL'];
  const storage = 'ap.hinge-007.bag.v1';
  // A bag contains only the two catalogue identifiers, sizes and counts.
  function readBag() {
    const allowed = new Map();
    try {
      const saved = JSON.parse(localStorage.getItem(storage) || '[]');
      if (Array.isArray(saved)) {
        for (const line of saved) {
          if (!line || !Object.hasOwn(pieces, line.id) || typeof line.id !== 'string' ||
              !sizes.includes(line.size) || !Number.isInteger(line.qty) || line.qty < 1 || line.qty > 9) continue;
          allowed.set(line.id + line.size, {id:line.id, size:line.size, qty:line.qty});
        }
      }
    } catch { /* The bag still works in a tab with storage disabled. */ }
    return [...allowed.values()];
  }
  let bag = readBag();
  const num = () => bag.reduce((n, line) => n + line.qty, 0);
  const total = () => bag.reduce((n, line) => n + pieces[line.id].price * line.qty, 0);
  const showCount = () => { $('count').textContent = '(' + num() + ')'; };
  function save() {
    showCount();
    try { localStorage.setItem(storage, JSON.stringify(bag)); } catch {}
  }
  const el = (type, text, cls) => {
    const node = document.createElement(type);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  function button(text, cls, click, label) {
    const b = el('button', text, cls);
    b.type = 'button';
    if (label) b.setAttribute('aria-label',label);
    b.addEventListener('click',click);
    return b;
  }
  function photo(id) {
    const shot = el('div', null, 'product-shot ' + id);
    const image = el('img');
    image.src = 'catalogue.webp';
    image.alt = pieces[id].name;
    shot.append(image);
    return shot;
  }
  function render(heading, ...elements) {
    $('heading').textContent = heading;
    content.replaceChildren(...elements);
    if (!tray.open) tray.showModal();
    tray.scrollTop = 0;
    $('dismiss').focus({preventScroll:true});
  }
  function chart(piece) {
    const guide = el('div');
    guide.id = 'guide';
    guide.hidden = true;
    const table = el('table'), row = table.insertRow();
    for (const h of ['cm', 'Chest width', 'Length']) row.append(el('th', h));
    sizes.forEach((size,i) => {
      const line = table.insertRow();
      for (const value of [size,piece.width[i],piece.length[i]]) line.insertCell().textContent=value;
    });
    guide.append(table,el('p','Measure a similar piece laid flat, underarm to underarm and shoulder to hem. These measurements are illustrative.'));
    return guide;
  }
  function product(id) {
    const piece = pieces[id];
    let size = '';
    const image = photo(id), img = image.firstElementChild;
    const views = el('div', '', 'view-choices');
    function view(detail) {
      image.classList.toggle('close-up', detail);
      img.src = detail ? piece.detail : 'catalogue.webp';
      img.alt = detail ? piece.alt : piece.name;
      whole.setAttribute('aria-pressed', String(!detail));
      label.setAttribute('aria-pressed', String(detail));
    }
    const whole = button('Full piece', '', () => view(false));
    const label = button(id === 'crew' ? 'Neck label' : 'Swing tag', '', () => view(true));
    views.append(whole, label);
    view(false);
    const title = el('div', '', 'heading');
    title.append(el('strong',piece.name),el('span',money(piece.price)));
    const guide = chart(piece);
    const toggle = button('Size guide', '', () => {
      guide.hidden = !guide.hidden;
      toggle.setAttribute('aria-expanded', String(!guide.hidden));
      if (!guide.hidden) guide.scrollIntoView({block:'nearest'});
    });
    toggle.setAttribute('aria-controls','guide');
    toggle.setAttribute('aria-expanded','false');
    const sizeHead=el('div', '', 'size-head'), options=el('div','','sizes');
    sizeHead.append(el('span','Select size'),toggle);
    options.setAttribute('role','group');
    options.setAttribute('aria-label','Size');
    const add = button('Choose a size', 'purchase', () => {
      if (!size) return;
      const line = bag.find(item => item.id === id && item.size === size);
      if (!line) bag.push({id,size,qty:1});
      else if (line.qty < 9) line.qty++;
      save();
      showBag();
      $('notice').textContent = piece.name + ' added to the bag in ' + size;
    });
    add.disabled = true;
    const strip = el('div', '', 'button-strip');
    strip.append(add);
    for (const s of sizes) {
      const choose = button(s, '', () => {
        size = s;
        for (const item of options.children) item.setAttribute('aria-pressed', String(item === choose));
        add.disabled = bag.some(line => line.id === id && line.size === size && line.qty >= 9);
        add.textContent = add.disabled ? '9 in bag · Size limit reached' : 'Add to bag · ' + money(piece.price);
        if (add.getBoundingClientRect().bottom > tray.getBoundingClientRect().bottom) add.scrollIntoView({block:'nearest'});
      });
      choose.setAttribute('aria-pressed', 'false');
      options.append(choose);
    }
    render('Drop 007 / ' + (id === 'coat' ? '02' : '01'), image, views, title,
      el('p',piece.finish,'material'),el('p',piece.story,'copy'),sizeHead,guide,options,strip);
  }
  function continueShopping() {
    tray.close();
    document.getElementById('pieces').scrollIntoView({block:'start'});
  }
  function showBag() {
    const list = el('div');
    const summary = el('div','','total');
    function draw() {
      list.replaceChildren();
      summary.replaceChildren(el('span','Subtotal'),el('span',money(total())));
      bag.forEach((line, index) => {
        const piece=pieces[line.id], row=el('div','','line');
        const info=el('div','','line-details'), controls=el('div','','qty');
        const which = piece.name + ', size ' + line.size;
        function adjust(delta) {
          const focus = document.activeElement;
          const action = focus === minus ? 0 : focus === plus ? 1 : 2;
          line.qty += delta;
          if (line.qty <= 0) bag.splice(index,1);
          save();
          if (!bag.length) showBag();
          else {
            draw();
            const next = list.children[Math.min(index, bag.length - 1)].querySelectorAll('button');
            (next[action].disabled ? next[0] : next[action]).focus({preventScroll:true});
          }
          $('notice').textContent = num() + ' in bag. Total ' + money(total());
        }
        const minus=button('−','',()=>adjust(-1),'Decrease ' + which);
        const plus=button('+','',()=>adjust(1),'Increase ' + which);
        plus.disabled=line.qty>=9;
        controls.append(minus,el('span',String(line.qty)),plus);
        info.append(el('h3',piece.name),el('small','Size ' + line.size),controls);
        const prices = el('div','','line-price');
        prices.append(el('div',money(piece.price * line.qty)),
          button('Remove','line-remove',()=>adjust(-line.qty),'Remove ' + which));
        row.append(photo(line.id),info,prices);
        list.append(row);
      });
    }
    const label = el('h2',bag.length ? 'Your bag' : 'Bag empty','bag-title');
    if (!bag.length) {
      render('Drop 007 / Bag', label, el('p','Two pieces to choose from.'), button('Shop the collection','purchase',continueShopping));
      return;
    }
    draw();
    render('Drop 007 / Bag',label,list,summary,
      el('p','Concept store. No payment, delivery or personal details.','concept'),
      button('Preview checkout','purchase',checkout),
      button('Keep shopping','sub',continueShopping));
  }
  function checkout() {
    if (!bag.length) return showBag();
    const label=el('h2','Demo checkout','bag-title');
    const box=el('img',null,'receipt');
    box.src='box.webp';box.alt='The Drop 007 package';
    const lines = bag.map(({id,size,qty}) => {
      const row = el('div','','ticket');
      row.textContent = qty + ' × ' + pieces[id].name + ' / ' + size + ' — ' + money(pieces[id].price*qty);
      return row;
    });
    const sum=el('div','','total');
    sum.append(el('span','Sample total'),el('span',money(total())));
    render('Drop 007 / Review',label,box,...lines,sum,
      el('p','This is a sample order. Nothing will be charged or shipped.','concept'),
      button('Complete demo order','purchase',receipt),button('Return to bag','sub',showBag));
  }
  function receipt() {
    if (!bag.length) return showBag();
    const lines=bag.map(({id,size,qty})=>qty+' × '+pieces[id].name+' / '+size+' — '+money(pieces[id].price*qty));
    const amount = money(total());
    function download() {
      const canvas = document.createElement('canvas');
      canvas.width=1000; canvas.height=730 + lines.length*72;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#f3f0e6';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle='#231f1a';ctx.font='32px monospace';
      ctx.fillText('HINGE DISPLAY     /     DEMO RECEIPT',55,90);
      ctx.font='174px Hinge, Impact, sans-serif';ctx.fillText('DROP 007',47,275,900);
      ctx.fillStyle='#bd3517';ctx.fillRect(55,320,890,6);
      ctx.fillStyle='#231f1a';ctx.font='39px Arial';
      lines.forEach((line,i)=>ctx.fillText(line,55,420+i*72,890));
      ctx.fillRect(55,canvas.height-295,890,2);
      ctx.font='48px Arial';ctx.fillText('Sample total    '+amount,55,canvas.height-215,890);
      ctx.font='29px monospace';
      ctx.fillText('NO CHARGE OR DELIVERY',55,canvas.height-110);
      ctx.fillText('CONCEPT BY ANANDA PRIYAN',55,canvas.height-60);
      const a=el('a');a.download='Drop-007-sample.png';a.href=canvas.toDataURL('image/png');a.click();
    }
    bag=[]; save();
    render('Drop 007 / Receipt',el('h2','Demo complete','bag-title'),el('p','No charge. No delivery. A little piece of the collection to keep.','copy'),
      ...lines.map(line=>el('div',line,'ticket')),el('p','Sample total · '+amount),
      button('Save sample receipt ↓','purchase',download),button('Back to collection','sub',continueShopping));
  }
  for (const trigger of document.querySelectorAll('.garment')) trigger.addEventListener('click',()=>product(trigger.dataset.piece));
  $('bag').addEventListener('click',showBag);
  $('dismiss').addEventListener('click',()=>tray.close());
  $('film').addEventListener('click',event=>{
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    premiere.showModal();
    if (!video.getAttribute('src')) video.src='campaign.mp4';
    video.currentTime=0;
    video.play().catch(()=>{});
  });
  for (const dialog of [tray,premiere]) dialog.addEventListener('click', e=>{
    if (e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (e.clientX<rect.left || e.clientX>rect.right || e.clientY<rect.top || e.clientY>rect.bottom) dialog.close();
  });
  $('stop').addEventListener('click',()=>premiere.close());
  premiere.addEventListener('close',()=>video.pause());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)video.pause()});
  showCount();
})();
