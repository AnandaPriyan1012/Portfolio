(() => {
  // Coordinates are in the two original photographic plates. The fog sits
  // directly under the practical tube, behind the roof and the portrait.
  const views = [{
    fog:[.075,.295,.86,.295], tube:[.517,.331], lamps:[[.104,.467],[.942,.491]],
    dim:[[.245,.564,.25,.436],[.526,.564,.24,.436]],
    subjects:[
      'M285 456L297 403Q304 353 333 331L357 314 369 296C376 278 374 251 397 241Q404 238 413 244Q428 248 443 263L454 273Q457 284 438 320Q457 338 466 376L474 418 464 455 477 567 441 802 307 809 317 591Z',
      'M525 639L558 562 665 495 752 480Q786 419 894 409L1009 405Q1110 400 1142 414L1208 485 1260 495 1300 605 1300 704 542 704Z'
    ]
  },{
    fog:[.025,.475,.96,.146], tube:[.537,.51], lamps:[[.044,.564],[.959,.566]],
    dim:[[.213,.63,.347,.37],[.566,.63,.367,.37]],
    subjects:[
      'M105 1030L115 925Q125 890 151 874L164 862 176 837Q184 791 207 805Q224 808 242 827Q244 834 228 867Q253 877 258 960L260 1120 263 1250 112 1253Z',
      'M310 1097L321 1068 389 1036 410 1018 473 994Q525 946 611 940L715 937Q779 937 802 950L863 1001 909 1036 938 1079 938 1224 321 1224Z'
    ]
  }];
  const clamp = n => Math.max(0,Math.min(1,n));
  function smooth(a,b,value) {
    const t = clamp((value-a)/(b-a));
    return t*t*(3-2*t);
  }
  function canvas(w,h) {
    const el=document.createElement('canvas');
    el.width=w; el.height=h;
    return el;
  }
  function place(el,rect) {
    const [x,y,w,h]=rect;
    el.style.cssText='position:absolute;pointer-events:none;display:block;left:'+x*100+'%;top:'+y*100+'%;width:'+w*100+'%;height:'+h*100+'%;';
  }
  function mistTexture() {
    // Periodic value noise keeps the advancing edge seamless when the air cycles.
    let seed=2307;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    function grid(size) {
      const field=Float32Array.from({length:size*size},random);
      return (x,y)=>{
        const ix=Math.floor(x),iy=Math.floor(y);
        const fx=smooth(0,1,x-ix),fy=smooth(0,1,y-iy);
        const at=(u,v)=>field[(((v%size)+size)%size)*size+((u%size)+size)%size];
        const a=at(ix,iy),b=at(ix,iy+1);
        return (a+(at(ix+1,iy)-a)*fx)*(1-fy)+(b+(at(ix+1,iy+1)-b)*fx)*fy;
      };
    }
    const fine=grid(16),medium=grid(8),large=grid(4);
    const texture=canvas(384,128),ctx=texture.getContext('2d'),im=ctx.createImageData(384,128);
    for(let y=0;y<128;y++)for(let x=0;x<384;x++) {
      const u=x/384,v=y/128,k=(y*384+x)*4;
      const bend=(large(4*u,4*v)-.5)*.166;
      const density=.43*large(4*u,4*(v+bend))+.39*medium(8*u,8*(v+bend))+.18*fine(16*u,16*(v+bend));
      im.data[k]=180; im.data[k+1]=196; im.data[k+2]=202;
      im.data[k+3]=Math.round(255*smooth(.21,.83,density));
    }
    ctx.putImageData(im,0,0);
    return texture;
  }
  function lampIntensity(t,side) {
    const period=side?10.9:9.35;
    const phase=(t+(side?5.8:.4)+.22*Math.sin(t*(side?.31:.37)+side))%period;
    const dip=(start,width)=>{
      const x=clamp((phase-start)/width);
      return smooth(0,.37,x)*(1-smooth(.39,1,x));
    };
    return 1-(side?.163:.192)*dip(1.1,1.92)-.047*dip(period*.72,1.31)-.008*(.5+.5*Math.sin(.91*t+2.6*side));
  }

  window.createPortraitLight = function createPortraitLight(plate) {
    const layer=document.createElement('div');
    layer.setAttribute('aria-hidden','true');
    layer.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden;display:none;';
    plate.append(layer);
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    let texture=null,view=null,art=null,dimSource=null,dims=[],fog,matte,red,lastPaint=-Infinity;

    function buildAtmosphere(image,portrait) {
      const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height;
      const scene=views[Number(portrait)],rect=scene.fog,[left,top,fw,fh]=rect;
      const side=portrait?322:545,rows=Math.max(28,Math.round(side*fh*h/(fw*w)));
      fog=canvas(side,rows); place(fog,rect);
      matte=canvas(side,rows);
      const m=matte.getContext('2d'),im=m.createImageData(side,rows);
      for(let y=0;y<rows;y++)for(let x=0;x<side;x++){
        const u=left+(x+.5)/side*fw,v=top+(y+.5)/rows*fh;
        const depth=(v-scene.tube[1])/fh, spread=.115+.24*clamp(depth);
        const off=(u-scene.tube[0]-.055*depth)/spread;
        const ray=Math.exp(-off*off*1.05);
        const rim=smooth(-.095,.14,depth)*(1-smooth(.25,.95,depth));
        const edge=smooth(0,.09,x/side)*(1-smooth(.9,1,x/side));
        const k=(y*side+x)*4;
        im.data[k+3]=Math.round(255*edge*rim*(.038+.24*ray));
      }
      m.putImageData(im,0,0);
      // Cut the subject and roof out of the light volume in native plate units.
      m.save(); m.scale(side/(fw*w),rows/(fh*h)); m.translate(-left*w,-top*h);
      m.globalCompositeOperation='destination-out'; m.filter='blur(2px)';
      m.fillStyle='#000';
      for(const path of scene.subjects)m.fill(new Path2D(path));
      m.restore();
      layer.append(fog);

      // The red bounce only lifts red pixels already photographed around a
      // practical or in its wet-floor reflection, retaining the concrete grain.
      const rw=portrait?238:460,rh=Math.round(rw*h/w);
      red=canvas(rw,rh); place(red,[0,0,1,1]);
      const light=red.getContext('2d',{willReadFrequently:true});
      light.drawImage(image,0,0,rw,rh);
      try {
        const pixels=light.getImageData(0,0,rw,rh),p=pixels.data;
        for(let y=0;y<rh;y++)for(let x=0;x<rw;x++){
          const u=(x+.5)/rw,v=(y+.5)/rh,k=(y*rw+x)*4;
          let glow=0;
          for(const [cx,cy] of scene.lamps) {
            const dx=(u-cx)/(portrait?.10:.077),dy=(v-cy)/(portrait?.077:.135);
            const poolX=(u-cx)/(portrait?.065:.055);
            const wall=Math.exp(-2.1*(dx*dx+dy*dy));
            const pool=Math.exp(-2.45*poolX*poolX)*smooth(cy+.09,cy+.17,v);
            glow=Math.max(glow,wall,pool*.74);
          }
          const chroma=clamp((p[k]-(p[k+1]*.65+p[k+2]*.35)-5)/76);
          p[k]=241;p[k+1]=59;p[k+2]=39;p[k+3]=Math.round(255*glow*chroma*.22);
        }
        light.putImageData(pixels,0,0);
      } catch { light.clearRect(0,0,rw,rh); }
      red.style.mixBlendMode='screen';
      layer.append(red);
      lastPaint=-Infinity;
    }
    function registerDims(source,portrait) {
      for(const item of dims)item.remove();
      dims=[];dimSource=source;
      if (!source?.width || !source.height) return;
      // Native blackout includes the exact blurred LED polygons and reflected
      // pools. Their supports do not overlap between these two crops.
      for(const r of views[Number(portrait)].dim) {
        const [x,y,w,h]=r,sw=source.width,sh=source.height;
        const part=canvas(Math.round(w*sw),Math.round(h*sh)); place(part,r);
        part.getContext('2d').drawImage(source,x*sw,y*sh,w*sw,h*sh,0,0,part.width,part.height);
        part.style.opacity='0'; layer.append(part);dims.push(part);
      }
    }
    function paintAir(t,lampsOn) {
      const ctx=fog.getContext('2d'),w=fog.width,h=fog.height;
      ctx.clearRect(0,0,w,h);
      function sheet(offset,scale,weight,vertical) {
        const width=w*scale,px=(offset%width+width)%width;
        ctx.globalAlpha=weight*(lampsOn?1:.73);
        for(let x=px-width;x<w;x+=width)ctx.drawImage(texture,x,vertical,width,h*1.25);
      }
      ctx.globalCompositeOperation='source-over';
      sheet(w*.05+t*w*.024,1.2,.82,-h*(.12+.038*Math.sin(t*.21)));
      sheet(w*.68-t*w*.009,.83,.32,-h*(.14+.042*Math.sin(t*.18+1.2)));
      ctx.globalAlpha=1;ctx.globalCompositeOperation='destination-in';ctx.drawImage(matte,0,0);
      ctx.globalCompositeOperation='source-over';
    }

    function draw({t,portrait,baseArt,lampsOn}) {
      const time=Number.isFinite(t)?Math.max(0,t):0;
      const narrow=Boolean(portrait),still=reduce.matches,lit=Boolean(lampsOn);
      const beamLeft=lit?(still?1:lampIntensity(time,0)):0;
      const beamRight=lit?(still?1:lampIntensity(time,1)):0;
      if (!baseArt || !(baseArt.naturalWidth||baseArt.width) || !(baseArt.naturalHeight||baseArt.height)) {
        clear(); return {beamLeft,beamRight};
      }
      if(view!==narrow || art!==baseArt) {
        layer.replaceChildren();dims=[];dimSource=null;view=narrow;art=baseArt;
        texture??=mistTexture();buildAtmosphere(baseArt,narrow);
      }
      const originalMatte=plate.querySelector('#lights canvas:nth-child(2)');
      if(originalMatte!==dimSource)registerDims(originalMatte,narrow);
      layer.style.display='block';
      const airTime=still?0:time;
      const tick=Math.floor(airTime*12)*2+Number(lit);
      if(tick!==lastPaint){paintAir(airTime,lit);lastPaint=tick;}
      red.style.opacity=still?'.69':String(.68+.09*Math.sin(.39*time)+.035*Math.sin(.77*time+1.4));
      if(dims.length){dims[0].style.opacity=String(lit?1-beamLeft:0);dims[1].style.opacity=String(lit?1-beamRight:0);}
      return {beamLeft,beamRight};
    }
    function clear() { layer.style.display='none';lastPaint=-Infinity; }
    return {draw,clear};
  };
})();
