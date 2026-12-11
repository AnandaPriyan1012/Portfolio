(() => {
  'use strict';
  const clamp = (x, low = 0, high = 1) => Math.max(low, Math.min(high, x));
  function fade(a, b, x) {
    const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u);
  }
  // Coordinates are fractions of each uncropped photographic plate.
  // Each pool has its own starting depth, irregular banks and reflected source.
  const wide = {
    top: .734, floor: .745,
    pools: [
      [.371, .856, .074, 0], [.640, .854, .082, 1],
      [.092, .754, .036, 2], [.948, .755, .035, 2],
      [.520, .871, .026, 2]
    ],
    stripes: [[.188,.782,.059,.937,.010], [.782,.778,.956,.920,.012]],
    drops: [[.367,.936,.36,5.8], [.643,.912,2.68,6.6], [.091,.868,1.6,8.3]]
  };
  const tall = {
    top: .716, floor: .730,
    pools: [
      [.391, .761, .094, 0], [.762, .761, .096, 1],
      [.039, .731, .035, 2], [.966, .729, .040, 2],
      [.601, .773, .033, 2]
    ],
    stripes: [[.135,.725,-.010,.788,.013], [.877,.732,1.025,.792,.012]],
    drops: [[.389,.862,.36,5.8], [.753,.913,2.68,6.6], [.964,.841,1.6,8.3]]
  };
  function cushion(x) { const y = 1 - x*x; return y > 0 ? y*y : 0; }
  const fieldSize = 13;

  function createPortraitWater(plate) {
    const canvas = document.createElement('canvas');
    canvas.id = 'portraitWater'; canvas.setAttribute('aria-hidden','true');
    canvas.style.cssText = 'position:absolute;left:0;width:100%;pointer-events:none;user-select:none;display:none';
    plate.insertBefore(canvas, plate.querySelector('#ceiling'));
    const output = canvas.getContext('2d', {alpha:true});
    const sample = document.createElement('canvas');
    const sampler = sample.getContext('2d', {willReadFrequently:true});
    const reduced = matchMedia('(prefers-reduced-motion:reduce)');
    let current = null, wardrobe = null, observer = null, kitChanged = false;
    let lastTime = -1, lastLights = '', lastOpacity = '';

    function clear() {
      if (canvas.style.display !== 'none') {
        canvas.style.display = 'none';
        output?.clearRect(0, 0, canvas.width, canvas.height);
      }
      lastTime = -1;
    }
    function observeKit(kit) {
      if (kit === wardrobe) return;
      observer?.disconnect(); wardrobe = kit; kitChanged = true;
      // The wardrobe renderer resets these dimensions when an outfit changes,
      // including when the same canvas is repainted at its previous resolution.
      if (kit) {
        observer = new MutationObserver(() => { kitChanged = true; });
        observer.observe(kit, {attributes:true, attributeFilter:['width','height']});
      }
    }
    function prepare(art, kit, portrait, width) {
      const config = portrait ? tall : wide;
      const artW = art.naturalWidth || art.width, artH = art.naturalHeight || art.height;
      const startY = Math.floor(artH * config.top), croppedH = artH - startY;
      const height = Math.max(1, Math.round(width * croppedH / artW));
      sample.width = canvas.width = width; sample.height = canvas.height = height;
      canvas.style.top = (100 * startY / artH) + '%';
      canvas.style.height = (100 * croppedH / artH) + '%';
      sampler.imageSmoothingQuality = 'high';
      sampler.drawImage(art,0,startY,artW,croppedH,0,0,width,height);
      const source = sampler.getImageData(0,0,width,height).data;
      let kitAlpha = null;
      if (kit && kit.width && kit.height) {
        sampler.clearRect(0,0,width,height);
        const y = kit.height * startY / artH;
        sampler.drawImage(kit,0,y,kit.width,kit.height-y,0,0,width,height);
        kitAlpha = sampler.getImageData(0,0,width,height).data;
      }
      const fields = [], pixels = [], groups = [], drops = [];
      const bankMask = new Float64Array(width), channelAt = new Uint8Array(width);
      for (let y = 1; y < height - 1; y++) {
        const v = (startY + (y + .5) * croppedH / height) / artH;
        const depth = clamp((v - config.floor) / (1 - config.floor));
        const distance = Math.max(0, (v - config.floor) * artH);
        // Trace each bank once per scanline. Its width, drift and fade are
        // the same for every sample in that row of the photograph.
        bankMask.fill(0);
        for (const [centre, beginning, halfWidth, channel] of config.pools) {
          if (v <= beginning) continue;
          const d = clamp((v - beginning) / (1 - beginning));
          const meander = .004*Math.sin(49*v + centre*26) + .0025*Math.sin(94*v - centre*17);
          const extent = halfWidth*(.53 + .64*d);
          const gain = fade(beginning,beginning+.018,v);
          const first = Math.max(1,Math.floor((centre+meander-extent)*width));
          const last = Math.min(width-2,Math.ceil((centre+meander+extent)*width));
          for (let x=first; x<=last; x++) {
            const across = ((x+.5)/width - centre - meander) / extent;
            const strength = cushion(across) * gain;
            if (strength > bankMask[x]) { bankMask[x] = strength; channelAt[x] = channel; }
          }
        }
        for (const [x1,y1,x2,y2,margin] of config.stripes) {
          if (v < y1 - .007 || v > y2 + .007) continue;
          const lineX = x1 + (x2 - x1) * (v - y1) / (y2 - y1);
          const first = Math.max(0,Math.floor((lineX-margin)*width-.5)+1);
          const end = Math.min(width,Math.ceil((lineX+margin)*width-.5));
          if (end > first) bankMask.fill(0,first,end);
        }
        for (let x = 1; x < width - 1; x++) {
          let mask = bankMask[x];
          if (mask < .006) continue;
          const group = channelAt[x];
          const u = (x + .5) / width, pixel = y * width + x, offset = 4 * pixel;
          // Keep shoe contact shadows, silhouettes and the wardrobe matte intact.
          if (kitAlpha) mask *= 1 - fade(.012,.23,kitAlpha[offset+3] / 255);
          const r = source[offset], g = source[offset+1], b = source[offset+2];
          const luminance = (.24*r + .61*g + .15*b)/255;
          const light = Math.max(luminance,.62*(r-Math.min(g,b))/255);
          mask *= .12 + .88*fade(.035,.39,light);
          const px = u*artW, py = v*artH;
          const breakup = .81 + .10*Math.sin(px*.033+py*.066) + .09*Math.sin(px*.013-py*.087);
          mask *= breakup;
          if (mask < .052) continue;
          mask *= fade(.052,.13,mask);
          const phase1 = distance*.235 - distance*distance*.000169
            + 1.15*Math.sin(px*.013 + distance*.019) + .59*Math.sin(px*.031-distance*.020);
          const phase2 = distance*.088 + px*.016 + .92*Math.sin(distance*.032-px*.022);
          const phase3 = distance*.058 - px*.023 + .51*Math.cos(px*.011+distance*.017);
          let hit = -1, closest = Infinity, normalX = 0, normalY = 0;
          for (let n = 0; n < config.drops.length; n++) {
            const [cx, cy] = config.drops[n];
            const dx = (u - cx)*artW, dy = (v - cy)*artH*(3.65-1.2*depth);
            const radius = Math.hypot(dx,dy);
            if (radius < closest && radius < 88) {
              closest = radius; hit = n;
              normalX = dx / Math.max(1,radius); normalY = dy / Math.max(1,radius);
            }
          }
          pixels.push(pixel); groups.push(group); drops.push(hit);
          fields.push(mask,.42+depth*depth*1.9,
            Math.sin(phase1),Math.cos(phase1),Math.sin(phase2),Math.cos(phase2),Math.sin(phase3),Math.cos(phase3),
            closest,normalX,normalY,x,y);
        }
      }
      kitChanged = false; lastTime = -1;
      return {art,url:art.currentSrc||art.src,kit,portrait,width,height,scale:width/artW,config,source,
        pixels:Int32Array.from(pixels), fields:Float32Array.from(fields), groups:Uint8Array.from(groups),
        drops:Int8Array.from(drops), image:output.createImageData(width,height)};
    }
    function draw({t=0,portrait=false,baseArt,kit,lampsOn=true,beamLeft=1,beamRight=1} = {}) {
      if (!output || !sampler || !baseArt || !(baseArt.naturalWidth || baseArt.width) || reduced.matches) { clear(); return; }
      const opacity = kit?.style.opacity || plate.querySelector('#scene')?.style.opacity || '1';
      if (+opacity < .004) { clear(); return; }
      observeKit(kit);
      const artWidth = baseArt.naturalWidth || baseArt.width;
      // The damp surface is softer than the standing objects. Sample it near
      // CSS resolution while the unmodified high-resolution plate stays below.
      const displayWidth = (plate.style.width.endsWith('px') && parseFloat(plate.style.width)) || plate.clientWidth || artWidth;
      const width = Math.min(artWidth,portrait?540:940,Math.max(64,Math.round(displayWidth*(portrait?.90:.97))));
      if (!current || current.art !== baseArt || current.url !== (baseArt.currentSrc||baseArt.src) || current.width !== width || current.portrait !== portrait || kitChanged) {
        try { current = prepare(baseArt,kit,portrait,width); }
        catch { clear(); current = null; return; }
      }
      if (opacity !== lastOpacity) {canvas.style.opacity=opacity;lastOpacity=opacity;}
      const master = lampsOn === false ? 0 : clamp(Number(lampsOn));
      const powers = [.20+.8*master*clamp(beamLeft),.20+.8*master*clamp(beamRight),.83];
      const lights = powers.map(power=>Math.round(power*48)).join('/');
      const tick = Math.floor((Number.isFinite(t)?t:0)*24);
      if (tick === lastTime && lastLights === lights) return;
      const time = tick/24, {source,width:w,height:h,pixels,fields,groups,drops,image,config,scale} = current;
      lastTime = tick; lastLights = lights;
      const s1=Math.sin(time*2.08),c1=Math.cos(time*2.08),s2=Math.sin(time*1.39),c2=Math.cos(time*1.39),s3=Math.sin(time*.89),c3=Math.cos(time*.89);
      const rings=config.drops.map(([, ,phase,period])=>{
        const age=((time+phase)%period+period)%period;
        const envelope=fade(0,.08,age)*(1-fade(.30,1.30,age));
        return {radius:5+age*61, envelope};
      });
      const out=image.data;
      for (let n=0,k=0;n<pixels.length;n++,k+=fieldSize) {
        const a=fields[k+2]*c1-fields[k+3]*s1;
        const b=fields[k+4]*c2+fields[k+5]*s2;
        const c=fields[k+6]*c3-fields[k+7]*s3;
        let dx=fields[k+1]*(.92*a+.63*c),dy=fields[k+1]*(1.38*b+.93*a+.36*c);
        const ring=rings[drops[n]];
        if (ring?.envelope) {
          const edge=fields[k+8]-ring.radius;
          if (edge>-14 && edge<9) {
            const crest=(cushion(edge/3.4)-.63*cushion((edge+4.9)/3.7)+.27*cushion((edge+9)/3.4))*ring.envelope;
            dx+=2.0*fields[k+9]*crest;dy+=4.1*fields[k+10]*crest;
          }
        }
        const sx=clamp(fields[k+11]+dx*scale,0,w-1.001),sy=clamp(fields[k+12]+dy*scale,0,h-1.001);
        const x0=Math.floor(sx),y0=Math.floor(sy),fx=sx-x0,fy=sy-y0;
        const upper=(y0*w+x0)*4,lower=upper+w*4,o=pixels[n]*4;
        for(let ch=0;ch<3;ch++){
          const top=source[upper+ch]+(source[upper+4+ch]-source[upper+ch])*fx;
          const bottom=source[lower+ch]+(source[lower+4+ch]-source[lower+ch])*fx;
          out[o+ch]=top+(bottom-top)*fy;
        }
        out[o+3]=Math.round(249*fields[k]*powers[groups[n]]);
      }
      output.putImageData(image,0,0); canvas.style.display='block';
    }
    return {draw,clear};
  }
  window.createPortraitWater=createPortraitWater;
})();
