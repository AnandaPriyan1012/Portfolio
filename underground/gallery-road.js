// A rear-follow projection of the exhibition passage. Scroll distance is the only clock.
(() => {
  'use strict';
  const base = new URL('assets/', document.currentScript.src);
  const halfRoom = 6, ceiling = 5.15, eye = 1.66, routeLength = 132, firstWork = 18, interval = 15;
  const clamp = (v, low = 0, high = 1) => Math.max(low, Math.min(high, v));
  function smooth(a, b, v) {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  }

  window.createGalleryRoad = function createGalleryRoad(canvas, requestPaint = () => {}) {
    const ctx = canvas.getContext('2d', {alpha: false});
    if (!ctx) return null;
    const backing = document.createElement('canvas');
    const surface = backing.getContext('2d');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const boardImages = [...(canvas.parentElement?.querySelectorAll('.gallery-board') || [])].map(board => board.querySelector('img'));
    const artReflections = [];
    let width = 0, height = 0, dpi = 1, focal = 1, horizon = 1, center = 1;
    let distance = 0, cameraX = 0, progress = 0, compact = false, disposed = false;
    let texture, raster, pixels, mapping, depthPixels, sky, warmModel;
    const model = load('gallery-m4-rear.webp', image => {
      warmModel = document.createElement('canvas');
      warmModel.width = image.naturalWidth; warmModel.height = image.naturalHeight;
      const light = warmModel.getContext('2d', {willReadFrequently:true});
      light.drawImage(image,0,0);
      const frame = light.getImageData(0,0,warmModel.width,warmModel.height);
      const rgba = frame.data;
      for (let i=0;i<rgba.length;i+=4) {
        if (!rgba[i+3] || rgba[i]>rgba[i+1]*1.9) continue;
        rgba[i] = rgba[i]*1.22+3; rgba[i+1] *= 1.03; rgba[i+2] *= .75;
      }
      light.putImageData(frame,0,0);
    });
    const atelier = load('gallery-studio.webp');
    load('gallery-concrete.webp', image => {
      const sheet = document.createElement('canvas');
      sheet.width = image.naturalWidth;
      sheet.height = image.naturalHeight;
      const read = sheet.getContext('2d', {willReadFrequently: true});
      read.drawImage(image, 0, 0);
      texture = new Uint32Array(read.getImageData(0, 0, sheet.width, sheet.height).data.buffer);
    });

    function load(name, onLoad) {
      const image = new Image();
      image.onload = () => {
        if (!disposed) { if (onLoad) onLoad(image); requestPaint(); }
      };
      image.src = new URL(name, base).href;
      return image;
    }
    function measure() {
      const box = canvas.getBoundingClientRect();
      const w = Math.round(box.width), h = Math.round(box.height);
      const ratio = Math.min(1.5, devicePixelRatio || 1);
      if (!(w && h)) return false;
      if (width === w && height === h && dpi === ratio) return true;
      width = w; height = h; dpi = ratio;
      compact = width < 640 && height > width;
      focal = Math.min(height * 1.04, width * .91);
      horizon = height * (compact ? .456 : .418);
      canvas.width = Math.round(w * dpi); canvas.height = Math.round(h * dpi);
      ctx.setTransform(dpi, 0, 0, dpi, 0, 0);
      // The real concrete carries fine contrast. Structural edges and fixtures are drawn at display resolution.
      const scale = Math.min(.77, 670 / w, 460 / h);
      backing.width = Math.max(2, Math.round(w * scale));
      backing.height = Math.max(2, Math.round(h * scale));
      raster = surface.createImageData(backing.width, backing.height);
      pixels = new Uint32Array(raster.data.buffer);
      mapping = new Int32Array(pixels.length);
      depthPixels = new Int32Array(pixels.length);
      buildMapping();
      sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#14171a'); sky.addColorStop(.5, '#393734'); sky.addColorStop(1, '#17191a');
      return true;
    }

    // Intersect display rays with the floor, ceiling and side walls once per aspect ratio.
    // The room is periodic along Z, so a drive only changes one atlas coordinate per pixel.
    function buildMapping() {
      let i = 0;
      const sw = backing.width, sh = backing.height;
      for (let row = 0; row < sh; row++) {
        const ry = (horizon - (row + .5) * height / sh) / focal;
        const planeZ = ry > 0 ? (ceiling - eye) / ry : -eye / ry;
        for (let col = 0; col < sw; col++, i++) {
          const rx = (((col + .5) / sw - .5) * width * 1.28) / focal;
          const wallZ = halfRoom / Math.max(.0001, Math.abs(rx));
          let z = Math.min(planeZ, wallZ), u, plane;
          if (wallZ < planeZ) {
            plane = 1; u = (eye + ry * z) / ceiling;
          } else {
            plane = ry > 0 ? 2 : 0; u = (rx * z / halfRoom + 1) * .5;
          }
          mapping[i] = (plane << 19) + clamp(Math.floor(u * 1024), 0, 1023);
          depthPixels[i] = Math.round(Math.min(z, 120) * 512 / 12) + (plane === 1 && rx > 0 ? 218 : 0);
        }
      }
    }

    function focusDepth() {
      return focal * 4.0 / (Math.max(1, width) * (compact ? .302 : .254));
    }
    function stopProgress(index) {
      if (!width) measure();
      return clamp((firstWork + interval * index - focusDepth()) / routeLength);
    }
    function project(x, y, z) {
      const k = focal / Math.max(.08, z - distance);
      return [center + (x - cameraX) * k, horizon + (eye - y) * k];
    }
    function station(index) {
      const z = firstWork + interval * index;
      const side = index % 2 ? 1 : -1, d = z - distance, fd = focusDepth();
      const k = focal / Math.max(1, d);
      const p = project(side * 4, compact ? 2.64 : 2.48, z);
      const focus = 1 - smooth(0, interval * .60, Math.abs(d - fd));
      return {
        x: p[0], y: p[1], width: k * (compact ? 6.85 : 5.24), depth: d, side,
        opacity: smooth(2.2, 5.0, d) * (1 - smooth(18, 36, d)),
        visible: d > 2.2 && d < 36, focus
      };
    }

    function polygon(points, fill) {
      if (points.some(point => point[2] < distance + .38)) return;
      ctx.beginPath();
      points.forEach((p, i) => {const [x, y] = project(...p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);});
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    }
    function panel(x1, y1, x2, y2, z, fill) {
      polygon([[x1,y1,z],[x2,y1,z],[x2,y2,z],[x1,y2,z]],fill);
    }
    function floorPanel(x1, z1, x2, z2, y, fill) {
      polygon([[x1,y,z1],[x2,y,z1],[x2,y,z2],[x1,y,z2]],fill);
    }
    function sidePanel(x, z1, y1, z2, y2, fill) {
      polygon([[x,y1,z1],[x,y1,z2],[x,y2,z2],[x,y2,z1]],fill);
    }
    function box(x1, y1, z, x2, y2, length, colors) {
      panel(x1, y1, x2, y2, z, colors[0]);
      const inner = cameraX > (x1 + x2) / 2 ? x2 : x1;
      sidePanel(inner, z, y1, z + length, y2, colors[1]);
      if (eye > y2) floorPanel(x1, z, x2, z + length, y2, colors[2]);
      if (eye < y1) floorPanel(x1, z, x2, z + length, y1, colors[2]);
    }
    function gradient(x, y, width, height, stops) {
      ctx.save(); ctx.translate(x, y); ctx.scale(width, height);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      stops.forEach(([n, color]) => grad.addColorStop(n, color));
      ctx.fillStyle = grad; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
    }
    function background() {
      ctx.fillStyle = sky; ctx.fillRect(0, 0, width, height);
      if (texture) {
        const offset = Math.round(distance * 512 / 12);
        for (let i = 0; i < pixels.length; i++) {
          pixels[i] = texture[mapping[i] + (((offset + depthPixels[i]) & 511) << 10)];
        }
        surface.putImageData(raster, 0, 0);
        ctx.drawImage(backing, center - width * .64, 0, width * 1.28, height);
      }
      // Keep the far air lit without painting over the grain of the near concrete.
      gradient(center, horizon, width * .52, height * .22, [
        [0, 'rgba(159,145,120,.23)'], [.32, 'rgba(91,87,76,.08)'], [1, 'rgba(50,48,42,0)']
      ]);
    }

    function studio() {
      const entry = 132.65, plateDepth = 140, endDepth = plateDepth-routeLength;
      const k = focal/(entry-distance);
      const [left,top] = project(-halfRoom,ceiling,entry);
      const [right,bottom] = project(halfRoom,0,entry);
      const complete = atelier.complete && atelier.naturalWidth > 0;
      ctx.save(); ctx.beginPath(); ctx.rect(left,top,right-left,bottom-top); ctx.clip();
      ctx.fillStyle = '#383631'; ctx.fillRect(left,top,right-left,bottom-top);
      if (complete) {
        // Match the photograph's vanishing point to the corridor. The last few metres take
        // the car over the real sill into the pool of light visible on the studio floor.
        const aw = atelier.naturalWidth, ah = atelier.naturalHeight, photoHorizon = .515;
        const fit = Math.max(width/aw,horizon/(ah*photoHorizon),(height-horizon)/(ah*(1-photoHorizon)));
        const scale = fit * endDepth/(plateDepth-distance);
        const w = aw*scale, h = ah*scale;
        const x = center - w*.50, y = horizon - h*photoHorizon;
        // The jambs can expose more of the aperture than the photo when approached from
        // a narrow viewport. Extend the actual edge materials into those small returns.
        ctx.drawImage(atelier,0,0,10,ah,left,y,Math.max(1,x-left+1),h);
        ctx.drawImage(atelier,aw-10,0,10,ah,x+w-1,y,Math.max(1,right-x-w+2),h);
        ctx.drawImage(atelier,x,y,w,h);
      }
      ctx.restore();
      for (const side of [-1,1]) {
        const x = side*halfRoom;
        box(Math.min(x,x-side*.12),0,entry,Math.max(x,x-side*.12),5.14,.23,['#36342e','#1c1f1c','#514b3b']);
      }
      box(-6,5.00,entry,6,5.23,.22,['#34342f','#232520','#292a26']);
      const [cx,cy] = project(0,.015,entry);
      if (cy < height*1.15) gradient(cx,cy,k*5,Math.max(2,k*.51),[
        [0,'rgba(205,168,108,.17)'],[.58,'rgba(188,155,99,.10)'],[1,'rgba(160,127,81,0)']
      ]);
    }

    function structure() {
      const first = Math.max(0, Math.floor((distance + .52) / 6) * 6);
      for (let z = 132; z >= first; z -= 6) {
        const dz = z - distance;
        if (dz < .65 || dz > 100) continue;
        const deep = dz > 37;
        const [bx, by] = project(-6,4.8,z), [ex,ey] = project(6,0,z);
        const metal = ctx.createLinearGradient(bx,by,ex,by);
        metal.addColorStop(0,'#282b2a'); metal.addColorStop(.22,'#30302b');
        metal.addColorStop(.53,'#1e2121'); metal.addColorStop(.81,'#282d2d'); metal.addColorStop(1,'#202425');
        // Cast concrete flat beams cross the ceiling; side pilasters have visible reveals and soffits.
        box(-6.02,4.85,z,6.02,5.18,.34,[metal,'#252726','#1b1e1d']);
        // A suspended ladder tray with bundled conduit carries power down the left ceiling.
        const near = Math.max(distance+.65,z+.34);
        if (near < z+5.99) {
          for (let rail=0;rail<3;rail++) {
            const x=-2.48+rail*.105;
            floorPanel(x,near,x+.071,z+6.0,4.97,'#171a1b');
            floorPanel(x,near,x+.015,z+6.0,4.963,'#454542');
          }
          floorPanel(-2.53,z+3,-2.12,z+3.05,4.953,'#55554d');
        }
        for (const s of [-1,1]) {
          const a = s*5.72, b = s*6.0;
          const upright = ctx.createLinearGradient(bx,by,bx,ey);
          upright.addColorStop(0,'#202322'); upright.addColorStop(.27,s<0?'#3f3c34':'#363c3b');
          upright.addColorStop(.64,s<0?'#322f29':'#303434'); upright.addColorStop(1,'#1d201e');
          box(Math.min(a,b),0,z,Math.max(a,b),4.94,.49,[upright,'#242724','#30332f']);
          sidePanel(s*5.965,z+.54,.08,z+5.98,.29,'#1a1c1b');
          floorPanel(s*5.96,z+.53,s*5.55,z+5.98,.09,'#47463e');
          floorPanel(s*5.61,z+.53,s*5.53,z+5.98,.096,'#8a8068');
          // A recessed linear light with a black mounting channel. Metal end caps stay visible close up.
          if ((z/6)%2 === (s===1?1:0)) {
            const fx = s*3.9;
            floorPanel(fx-.12,z+.78,fx+.12,z+3.88,5.10,'#191b1c');
            floorPanel(fx-.056,z+.81,fx+.055,z+3.83,5.083,s<0?'#e8dac3':'#c3ced0');
            if (!deep) {
              const [gx,gy] = project(fx,5.07,z+2.25), k = focal / (dz+2.25);
              gradient(gx,gy,k*.62,k*.25,[[0,s<0?'rgba(230,203,155,.09)':'rgba(184,207,216,.09)'],[1,'rgba(190,188,176,0)']]);
            }
          }
          if (!deep) {
            sidePanel(s*5.97,z+.75,3.82,z+5.96,3.86,'#484843');
            sidePanel(s*5.95,z+.75,3.77,z+5.96,3.80,'#232626');
            for (const y of [.64,3.40]) {
              panel(a,y,a-s*.019,y+.045,z-.006,'#66655a');
            }
          }
        }
        // Expansion joints are occasional and wheel marks stay parallel to the driving line.
        floorPanel(-5.52,z+.43,5.52,z+.451,.007,'rgba(2,4,4,.35)');
      }
      for (let z = 128; z > distance + 1; z -= 8) {
        if (z-distance>66) continue;
        for (const s of [-1,1]) {
          floorPanel(s*2.94,z,s*2.98,z+.82,.008,'rgba(179,165,135,.49)');
        }
      }
    }

    function reflectedLights() {
      // A ceiling fixture reflected at negative height lands at the correct point on the floor.
      // Break its reflection with fine transverse ripples instead of a second perfect lamp.
      for (let z = Math.min(132, Math.ceil((distance+95)/6)*6); z >= distance + 1; z -= 6) {
        const s = (z/6)%2 ? 1 : -1, fx = s*3.9;
        const [x0,y0] = project(fx,-5.08,z+.81), [x1,y1] = project(fx,-5.08,z+3.83);
        if (y1>height || y0<horizon) continue;
        const d = z-distance, spread = focal / (d+2);
        const tint = s<0?'204,182,139':'160,185,192';
        ctx.save();
        const bands = Math.max(4,Math.min(30,Math.ceil((y0-y1)/3)));
        for (let j=0;j<bands;j++) {
          const t=(j+.5)/bands, wav=Math.sin(j*4.8+z)*.5+Math.sin(j*1.79);
          const x=x0+(x1-x0)*t+wav*.027*spread, y=y0+(y1-y0)*t;
          const breadth=spread*(.057+.088*Math.abs(wav));
          ctx.fillStyle='rgba('+tint+','+((.10+.085*Math.abs(wav))*(.48+.52*Math.sin(Math.PI*t)))+')';
          ctx.fillRect(x-breadth/2,y,breadth,Math.max(.75,(y0-y1)/bands*.84));
        }
        ctx.restore();
      }
    }

    function reflectedArt(index) {
      if (artReflections[index]) return artReflections[index];
      const image = boardImages[index];
      if (!image?.complete || !image.naturalWidth) return null;
      // A rough wet floor retains patches of colour. Downsample first so small type
      // in a hanging never turns into a second readable, upside-down project title.
      const swatch = document.createElement('canvas');
      swatch.width=30; swatch.height=18;
      const paint = swatch.getContext('2d');
      paint.translate(0,18); paint.scale(1,-1); paint.drawImage(image,0,0,30,18);
      paint.setTransform(1,0,0,1,0,0);
      paint.globalCompositeOperation='destination-in';
      const mask=paint.createLinearGradient(0,0,0,18);
      mask.addColorStop(0,'transparent'); mask.addColorStop(.23,'rgba(0,0,0,.19)');
      mask.addColorStop(.67,'rgba(0,0,0,.115)'); mask.addColorStop(1,'transparent');
      paint.fillStyle=mask; paint.fillRect(0,0,30,18);
      const edges=paint.createLinearGradient(0,0,30,0);
      edges.addColorStop(0,'transparent'); edges.addColorStop(.15,'#000'); edges.addColorStop(.85,'#000'); edges.addColorStop(1,'transparent');
      paint.fillStyle=edges; paint.fillRect(0,0,30,18);
      artReflections[index] = swatch;
      return swatch;
    }

    function hangings() {
      for (let i=7;i>=0;i--) {
        const hanging=station(i);
        if (!hanging.visible || hanging.opacity<.01) continue;
        const z=firstWork+i*interval, x=hanging.side*4, y=compact?2.64:2.48;
        const span=compact?6.85:5.24, lower=y-span/1.74/2;
        const k=focal/hanging.depth, [floorX,floorY]=project(x,0,z);
        const tone=['193,117,70','139,164,123','74,93,170','141,155,95','215,143,60','139,160,151','171,189,109','173,133,98'][i];
        ctx.save(); ctx.globalAlpha=hanging.opacity;
        gradient(floorX,floorY,k*span*.56,k*.52,[
          [0,'rgba('+tone+',.19)'],[.58,'rgba('+tone+',.08)'],[1,'rgba('+tone+',0)']
        ]);
        const print=reflectedArt(i);
        if (print) {
          const [rx,ry]=project(x,-y,z);
          const w=k*span*.97, h=w/1.74;
          ctx.drawImage(print,rx-w/2,ry-h/2,w,h);
        }
        // The boards and both brackets share the same world anchors, including at phone widths.
        for (const offset of [-.242,.242]) {
          const post=x+offset*span;
          const [fx,fy]=project(post,0,z+.03);
          gradient(fx,fy,k*.47,k*.10,[[0,'rgba(0,0,0,.81)'],[1,'rgba(0,0,0,0)']]);
          box(post-.23,.02,z-.14,post+.23,.09,.32,['#514e45','#262923','#716b5c']);
          box(post-.056,.09,z+.025,post+.056,Math.max(.34,lower+.34),.14,['#59594e','#292d2b','#626257']);
          panel(post-.055,.10,post-.043,lower+.21,z+.021,'#8b8776');
        }
        box(x-span*.33,lower+.045,z+.04,x+span*.33,lower+.14,.16,['#44463f','#222620','#595b50']);
        ctx.restore();
      }
    }

    function drawCar() {
      if (!model.complete || !model.naturalWidth) return;
      const parked = smooth(.905, 1, progress);
      const carWidth = Math.min(width * (compact ? .578 : .256), height * .432) * (1 - .20 * parked);
      const carHeight = carWidth * model.naturalHeight / model.naturalWidth;
      const x = width*.5 + (center-width*.5)*.14 + (motion.matches ? 0 : Math.sin(distance*.12)*width*.007);
      const ground = horizon + carWidth*.82 + height*(compact?.059:.046) - parked*height*.015;
      const left = x-carWidth/2, top = ground-carHeight;
      // Wet-surface reflections are torn into irregular horizontal bands, darkest at the tyre contact patches.
      ctx.save(); ctx.translate(x,ground);
      const bands = 23;
      for (let j = 0; j < bands; j++) {
        const t = j / bands, next = (j+1) / bands;
        ctx.globalAlpha = .27 * (1 - t) * (.58 + .42*Math.abs(Math.sin(j*2.18+.6)));
        const shift = Math.sin(j*2.21)*carWidth*.003*t;
        const w = carWidth*(1+t*.075);
        ctx.drawImage(model,0,Math.max(0,model.naturalHeight*(1-next)),model.naturalWidth,Math.max(1,model.naturalHeight/bands),
          -w/2+shift,t*carHeight*.43,w,Math.max(.7,carHeight*.43/bands+.25));
      }
      ctx.restore();
      for (const s of [-1,1]) {
        gradient(x+s*carWidth*.363,ground+carHeight*.095,carWidth*.12,carHeight*.27,
          [[0,'rgba(205,52,26,.13)'],[.37,'rgba(156,36,21,.065)'],[1,'rgba(130,20,12,0)']]);
      }
      gradient(x,ground-carHeight*.017,carWidth*.65,carHeight*.107,[
        [0,'rgba(0,0,0,.91)'],[.56,'rgba(0,0,0,.76)'],[1,'rgba(0,0,0,0)']
      ]);
      ctx.drawImage(model,left,top,carWidth,carHeight);
      if (warmModel) {
        const tungsten = .12+.14*Math.cos((distance-3)*Math.PI/6);
        ctx.globalAlpha = clamp(tungsten+.93*parked);
        ctx.drawImage(warmModel,left,top,carWidth,carHeight);
        ctx.globalAlpha = 1;
      }
      for (const s of [-1,1]) {
        gradient(x+s*carWidth*.395,top+carHeight*.468,carWidth*.10,carHeight*.047,
          [[0,'rgba(230,43,18,.18)'],[1,'rgba(218,34,16,0)']]);
      }
    }

    function draw(value = 0) {
      if (disposed || !measure()) return;
      progress = clamp(Number(value) || 0);
      distance = progress * routeLength;
      // A narrow display pans slightly toward the current hanging, with no oscillation in a resting frame.
      const stage = (distance+focusDepth()-firstWork)/interval;
      const approach = smooth(-1,0,stage)*(1-smooth(7,8,stage));
      center = width*.5 + (motion.matches ? 0 : Math.cos(stage*Math.PI)*approach*width*(compact?.111:.018));
      cameraX = 0;
      background();
      studio(); reflectedLights(); structure(); hangings(); drawCar();
    }

    return {draw, station, stopProgress, dispose() { disposed = true; }};
  };
})();
