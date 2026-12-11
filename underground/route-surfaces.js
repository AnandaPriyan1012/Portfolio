// Mount AP's photographs, lettering and product screens on the actual tunnel walls.
(() => {
  const base = new URL('.', document.currentScript.src);
  const images = new Map();
  function load(path) {
    if (!images.has(path)) {
      const image = new Image();
      image.src = new URL(path, base).href;
      images.set(path, image.decode().then(() => image).catch(error => {
        images.delete(path);
        throw error;
      }));
    }
    return images.get(path);
  }
  const rooms = {
    cirs:        [0,'assets/cirs-field.webp', .809,.338,.12,.25],
    accuflow:    [1,'media/atlas-accuflow-home-desktop.webp', .370,.304,.27,.215],
    'outside-in':[2,'assets/camera.webp', .482,.302,.081,.142],
    community:   [3,'media/vallalar-language-ta-desktop.webp', .279,.260,.035,.12],
    airkart:     [4],
    studio:      [5,'assets/film-frames/teded-0009.webp', .337,.273,.339,.249]
  };
  function surface() {
    const canvas = document.createElement('canvas');
    canvas.width = 1044;
    canvas.height = 600;
    return canvas;
  }
  // Crop a project still into its physical print or monitor.
  function print(ctx, image, x, y, w, h, top = false) {
    const fit = Math.max(w / image.naturalWidth, h / image.naturalHeight);
    const sw = w / fit, sh = h / fit;
    ctx.drawImage(image, (image.naturalWidth - sw) / 2, top ? 0 : (image.naturalHeight - sh) / 2, sw, sh, x,y,w,h);
  }
  async function makeFace(id) {
    if (id === 'hinge') return load('assets/hinge-window.webp');
    const face = surface(), w = face.width, h = face.height;
    const ctx = face.getContext('2d');
    if (id === 'vantara') {
      const [front,poster] = await Promise.all([load('assets/screening-room.webp'),load('media/vantara-masquerade-poster.jpg')]);
      ctx.drawImage(front,0,0,w,h);
      const x = .1595*w, y = .218*h, sw = .6713*w, sh = .5725*h;
      ctx.fillStyle = '#101317';
      ctx.fillRect(x,y,sw,sh);
      const fit = Math.min(sw/poster.naturalWidth,sh/poster.naturalHeight);
      const pw = fit*poster.naturalWidth, ph = fit*poster.naturalHeight;
      ctx.drawImage(poster,x+(sw-pw)/2,y+(sh-ph)/2,pw,ph);
      ctx.font = '600 41px Georgia, serif';
      ctx.fillStyle = '#e5d2ab';
      ctx.textAlign = 'center';
      ctx.fillText('V A N T A R A',w/2,h*.09);
      return face;
    }
    const [tile,art,x,y,sw,sh] = rooms[id];
    const [atlas,picture] = await Promise.all([load('assets/roadside-interiors.webp'),art && load(art)]);
    const tw = atlas.naturalWidth/2, th = atlas.naturalHeight/3;
    ctx.drawImage(atlas, (tile%2)*tw, Math.floor(tile/2)*th, tw,th, 0,0,w,h);
    if (picture) {
      ctx.filter = id === 'outside-in' ? 'grayscale(1) sepia(1) saturate(5) brightness(.68)' : 'brightness(.77)';
      ctx.translate(x*w,y*h);
      if (id === 'cirs') ctx.transform(1,-.19,0,1,0,.012*h);
      print(ctx,picture,0,0,sw*w,sh*h,id==='community' || id==='accuflow');
    } else {
      ctx.fillStyle = '#44311d';
      ctx.font = '22px Hinge, sans-serif';
      ctx.fillText('A', .402*w,.573*h);
      ctx.fillText('B', .552*w,.609*h);
    }
    return face;
  }
  window.createRoadPlaces = function createRoadPlaces(boards, onReady = () => {}) {
    const places = Array.from(boards, board => ({
      caseId:board.dataset.case, face:null, video:board.querySelector('.screening-aperture video')
    }));
    const pending = new Map();
    function prepare(index) {
      if (!pending.has(index)) {
        const place = places[index];
        const promise = makeFace(place.caseId).then(face => {
          place.face = face;
          onReady();
          return place;
        }).catch(error => { pending.delete(index); throw error; });
        pending.set(index,promise);
      }
      return pending.get(index);
    }
    return {places, prepare};
  };
})();
