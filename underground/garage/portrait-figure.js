(() => {
  // Trace the figure in each photographic plate. The empty bay supplies the
  // background at the edge of the hood when the shoulders settle.
  const figures = [
    {width:820, box:[139,112,99,282], outline:'M145 390L149 379Q146 376 147 371L145 368L148 353Q149 336 155 322L161 305L159 292L164 281L166 261L169 248Q163 245 161 235L159 228Q149 223 147 216Q142 209 147 194L153 178Q156 168 162 163L176 154Q183 146 184 132Q184 123 192 118Q199 116 204 120L216 127Q224 130 224 137L218 155Q222 159 225 167L231 191Q236 205 233 217L229 223Q231 232 225 239L224 250L227 265L226 285Q230 301 228 320L228 344L225 361L224 373L231 379Q235 382 230 386L208 389L190 386L189 381L195 375L188 368L186 347L181 363L177 371L178 380L182 383L178 388Z'},
    {width:390, box:[44,327,68,201], outline:'M50 522L51 513L48 506L50 492L54 474L57 456L56 444L59 431L63 422Q57 419 56 409Q47 403 47 396L48 381Q51 366 59 361L68 356L72 348Q72 336 79 333Q86 331 93 338L101 344L98 356Q105 360 105 371L109 393L106 407L102 415L103 432L105 452L104 476L102 501L102 511L107 516L105 521L95 523L83 521L78 518L82 512L77 504L76 490L71 505L69 513L73 516L72 521Z'}
  ];
  const surface = (w,h) => Object.assign(document.createElement('canvas'),{width:w,height:h});
  const smooth = value => {
    const x=Math.max(0,Math.min(1,value));
    return x*x*(3-2*x);
  };

  function originalFigure(view, photo, empty, nearOutline, shoulderY) {
    const scale = photo.naturalWidth / view.width;
    const [x,y,w,h] = view.box.map(n => Math.round(n*scale));
    const texture = surface(w,h), mask = surface(w,h), background = surface(w,h);
    const paint = texture.getContext('2d', {willReadFrequently:true});
    paint.drawImage(photo,x,y,w,h,0,0,w,h);
    const emptyCtx = background.getContext('2d', {willReadFrequently:true});
    emptyCtx.drawImage(empty,x,y,w,h,0,0,w,h);
    const m = mask.getContext('2d', {willReadFrequently:true});
    m.setTransform(scale,0,0,scale,-x,-y);
    const path = new Path2D(view.outline);
    m.fillStyle = 'white'; m.strokeStyle = 'white'; m.lineJoin = 'round';
    m.fill(path); m.lineWidth = 7; m.stroke(path);
    const envelope = m.getImageData(0,0,w,h).data;
    m.clearRect(x/scale,y/scale,w/scale,h/scale);
    m.fill(path); m.globalCompositeOperation = 'destination-out'; m.lineWidth=7; m.stroke(path);
    const core = m.getImageData(0,0,w,h).data;
    // The hood crosses white lettering. Use the same traced edge as the
    // original cover there: similar dark pixels in the wall and hood cannot
    // produce a reliable opacity matte by colour difference alone.
    m.setTransform(1,0,0,1,-x,-y);
    m.clearRect(x,y,w,h); m.globalCompositeOperation='source-over';
    m.fill(new Path2D(nearOutline));
    const hood=m.getImageData(0,0,w,h).data;
    const pixels = paint.getImageData(0,0,w,h), p = pixels.data;
    const bg = emptyCtx.getImageData(0,0,w,h).data;
    for (let i=0;i<p.length;i+=4) {
      const diff=Math.max(Math.abs(p[i]-bg[i]),Math.abs(p[i+1]-bg[i+1]),Math.abs(p[i+2]-bg[i+2]));
      const body=Math.max(core[i+3],envelope[i+3]*smooth((diff-3)/22));
      const edgeMix=smooth((shoulderY - (y+Math.floor(i/(4*w))))/12);
      p[i+3]=body+(hood[i+3]-body)*edgeMix;
    }
    paint.putImageData(pixels,0,0);
    return {texture,x,y,w,h};
  }

  window.createPortraitFigure = (plate,stage) => {
    const patch=surface(1,1), figure=surface(1,1);
    patch.setAttribute('aria-hidden','true'); figure.setAttribute('aria-hidden','true');
    patch.className='portrait-clean-patch'; figure.id='portraitFigure';
    for(const layer of [patch,figure]) layer.style.cssText='position:absolute;pointer-events:none;display:none;max-width:none';
    plate.insertBefore(patch,plate.querySelector('#ceiling'));
    stage.insertBefore(figure,stage.querySelector('header'));
    let key='', cached, lastLayout='';
    const output=figure.getContext('2d');
    function prepare(data) {
      const {portrait,baseArt,emptyArt,outfit,cutout}=data;
      if(outfit.index < 0) cached=originalFigure(figures[+portrait],baseArt,emptyArt,
        data.nearOutline,portrait?1024:451);
      else {
        const read=name=>Number(cutout.style.getPropertyValue(name));
        cached={texture:cutout,x:read('--lx')*baseArt.naturalWidth,y:read('--ly')*baseArt.naturalHeight,
          w:read('--lw')*baseArt.naturalWidth,h:read('--lh')*baseArt.naturalHeight};
      }
      const {x,y,w,h,texture}=cached;
      // Clear precisely the standing silhouette, leaving its contact shadow,
      // reflected shoes and the registration plate in the underlying photograph.
      patch.width=Math.ceil(w);patch.height=Math.ceil(h);
      const p=patch.getContext('2d');
      p.drawImage(emptyArt,x,y,w,h,0,0,patch.width,patch.height);
      const matte=surface(patch.width,patch.height), m=matte.getContext('2d');
      m.filter='blur(1px)';m.shadowColor='black';m.shadowBlur=3;
      m.drawImage(texture,0,0,matte.width,matte.height);
      p.globalCompositeOperation='destination-in';p.drawImage(matte,0,0);
      figure.width=patch.width+14;figure.height=patch.height+14;
      Object.assign(patch.style,{left:100*x/baseArt.naturalWidth+'%',top:100*y/baseArt.naturalHeight+'%',
        width:100*w/baseArt.naturalWidth+'%',height:100*h/baseArt.naturalHeight+'%'});
      lastLayout='';
    }
    function draw(data) {
      const {t,portrait,baseArt,emptyArt,box,outfit}=data;
      if(!emptyArt?.naturalWidth||!baseArt?.naturalWidth||!box) return;
      const stamp=[portrait,outfit.index,outfit.colour,baseArt.src].join('|');
      if(key!==stamp) {prepare(data);key=stamp;}
      const {texture,x,y,w,h}=cached;
      const scale=box.w/baseArt.naturalWidth;
      const geometry=[box.x,box.y,scale,key].join('|');
      if(geometry!==lastLayout){
        Object.assign(figure.style,{left:(box.x+(x-7)*scale)+'px',top:(box.y+(y-7)*scale)+'px',
          width:(w+14)*scale+'px',height:(h+14)*scale+'px'});
        lastLayout=geometry;
      }
      const breath=Math.sin(t*1.37-.8)*.76+Math.sin(t*.57+.4)*.24;
      const lean=Math.sin(t*.64+.1)*.76+Math.sin(t*.24)*.24;
      output.clearRect(0,0,figure.width,figure.height);
      // Horizontal strips are attached to the same pelvis, rib cage and neck.
      // Perspective changes the apparent shoulder width as the torso turns.
      const bands=Math.ceil(h/4);
      const joint=row=>{
        const torso=smooth((.88-row)/.6), ribs=Math.exp(-Math.pow((row-.29)/.23,2));
        const neck=smooth((.27-row)/.21);
        return {x:7+h*(.0032*lean*torso+.0008*neck*Math.sin(t*.9)),y:7+h*row-h*.0027*breath*torso,
          width:w*(1+.010*ribs*breath+.0022*neck*lean)};
      };
      let a=joint(0);
      for(let band=0;band<bands;band++){
        const row=band/bands, next=(band+1)/bands, b=joint(next);
        // Round shared band boundaries once, so the transparent cutout never
        // develops horizontal seams on high-density screens.
        const top=Math.round(a.y),bottom=Math.round(b.y);
        if(bottom>top) output.drawImage(texture,0,row*texture.height,texture.width,(next-row)*texture.height,
          a.x+(w-a.width)/2,top,a.width,bottom-top);
        a=b;
      }
      patch.style.display=figure.style.display='block';
      if(!stage.classList.contains('portrait-figure-live')) stage.classList.add('portrait-figure-live');
    }
    function clear(){patch.style.display=figure.style.display='none';stage.classList.remove('portrait-figure-live');}
    return {draw,clear};
  };
})();
