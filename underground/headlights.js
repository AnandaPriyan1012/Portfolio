// Luminance stencil for the dot matrix. The opposite optic uses mirrored samples.
function createLampTemplate() {
  const plate = document.createElement('canvas');
  plate.width = 800;
  plate.height = 320;
  // Only the CPU-side sampler reads this stencil. A GPU-backed source would
  // require a synchronous readback just as the first AP frame appears.
  const c = plate.getContext('2d', {willReadFrequently:true});
  function fill(path, colour) {
    c.fillStyle = colour;
    c.fill(new Path2D(path));
  }
  function gradient(x1, y1, x2, y2, stops) {
    const paint = c.createLinearGradient(x1, y1, x2, y2);
    for (const [at, colour] of stops) paint.addColorStop(at, colour);
    return paint;
  }

  // Smoked outer lens. Large areas are below the LED sampling threshold so
  // the luminous pipes emerge directly from the dark, as on a parked M4.
  const caseShape = 'M29 99 Q33 58 77 45 Q101 39 143 47 C313 77 510 118 664 144 Q735 157 774 175 Q752 216 697 239 Q665 251 618 258 L388 247 111 223 Q82 220 64 197 Q41 163 29 99Z';
  fill(caseShape,gradient(225,50,215,257,[[0,'#171c20'],[.31,'#090c0e'],[.68,'#030507'],[1,'#0d1215']]));
  c.save();
  c.clip(new Path2D(caseShape));

  // A cut-off shield and a curved reflection across dark optical glass.
  // The asymmetric crescents catch a little light without filling either lens.
  function projector(x, y, scaleX, scaleY) {
    c.save();
    c.translate(x,y);
    c.rotate(.103);
    c.scale(scaleX,scaleY);
    fill('M-100 -15 Q-86 -47 -52 -51 L47 -48 Q82 -45 99 -20 L90 5 63 35 37 47 -45 45 Q-74 41 -92 22Z',
      gradient(-92,-54,70,45,[[0,'#45555e'],[.29,'#161e22'],[.54,'#06090b'],[1,'#29363b']]));
    fill('M-83 -18 Q-63 -40 -37 -40 L43 -39 72 -24 77 -5 56 21 32 34 -42 31 -66 17Z','#020405');
    fill('M-85 -16 Q-67 -50 -27 -53 Q16 -55 58 -44 L74 -32 Q26 -43 -11 -37 Q-45 -34 -65 -11Z',
      gradient(-85,-35,80,-26,[[0,'#465c67'],[.23,'#b5c6cc'],[.54,'#9caeb5'],[.84,'#56666d'],[1,'#273339']]));
    fill('M-75 -3 Q-82 18 -49 32 Q-69 31 -83 21 L-91 11 -90 1Z','#465b64');
    fill('M10 28 Q44 21 56 -1 L59 -14 66 -9 Q65 17 39 29 L12 35Z','#5c717b');
    fill('M-58 -27 Q-42 -44 -16 -44 L-4 -40 Q-37 -35 -53 -24Z','#d2dde0');
    c.restore();
  }
  projector(205,139,1.06,.96);
  projector(507,178,1.02,.82);
  fill('M85 55 L171 69 140 79 106 73 74 87Z','#293339');
  fill('M346 113 L366 111 407 124 393 134 355 127Z','#445159');
  fill('M672 188 L747 168 761 178 723 200 678 217Z',
    gradient(670,209,755,173,[[0,'#10191d'],[.62,'#344249'],[1,'#101519']]));
  fill('M684 196 L746 177 714 198 683 209Z','#71828a');
  c.restore();

  // Two open hexagonal light guides surround the separate projector barrels.
  // The bottom edges follow the slight rise towards the inside of each guide.
  const outer = 'M54 96 L77 72 126 78 109 87 86 91 77 106 99 162 127 185 259 194 297 170 329 124 340 128 322 183 277 222 Q272 226 264 226 L120 217 Q113 217 107 213 L78 191 Q73 187 71 182 L48 117 Q44 107 54 96Z';
  const inner = 'M338 138 L361 113 420 125 404 132 376 132 365 147 389 194 416 213 565 217 612 195 655 155 669 158 648 204 592 243 Q585 248 575 248 L406 245 Q398 245 391 240 L365 220 Q360 216 357 209 L334 161 Q329 149 338 138Z';
  const lightguides = new Path2D(outer+' '+inner);
  c.save();
  c.shadowColor='rgba(177,211,228,.62)';
  c.shadowBlur=9;
  c.fillStyle='#c7dbdf';
  c.fill(lightguides);
  c.restore();
  c.fillStyle=gradient(40,50,12,258,[[0,'#eff8fa'],[.21,'#f7fdfc'],[.5,'#d1e0e4'],[.74,'#fffefa'],[1,'#d8e6e9']]);
  c.fill(lightguides);
  fill('M54 102 L81 77 107 80 75 91 59 109 77 166Z','#fcffff');
  fill('M127 185 L259 194 297 170 281 191 260 206 131 200Z','#fbffff');
  fill('M363 117 L403 124 374 126 350 151 362 181 344 151Z','#fcffff');
  fill('M416 213 L565 217 612 195 587 216 568 229 419 225Z','#fbffff');

  // A silver blade sweeps into the inner corner. It widens enough over
  // each barrel to remain continuous when sampled by the phone-sized matrix.
  const brow = gradient(38,56,773,184,[[0,'#4b5e68'],[.09,'#c9d4d7'],[.29,'#8c9ea7'],[.53,'#6a7982'],[.76,'#7e919b'],[.92,'#b0bfc4'],[1,'#34454d']]);
  fill('M29 93 Q38 57 73 47 Q98 39 140 47 C301 72 493 116 672 146 Q735 157 772 177 L749 181 Q700 168 657 164 C492 138 289 92 141 65 Q100 57 78 61 Q52 65 29 93Z',brow);
  return plate;
}

// Render physical LEDs on black. The lamp artwork and the AP outline are
// sampling stencils only; neither is ever composited onto the opening screen.
const headlightScreenDuration=4000;
function createHeadlightScreen() {
  const canvas = document.getElementById('openingEyes');
  const ctx = canvas.getContext('2d', {alpha:false});
  if (!ctx || typeof Path2D === 'undefined') return null;
  // The normal site ships the sorted grid. Keep the generative path for the
  // standalone garage and when re-exporting the artwork in development.
  const maps = window.apLampGeometry;
  let lamp, logo, mask, coverage;
  if (!maps) {
    lamp = window.apLamp?.naturalWidth === 800 ? window.apLamp : createLampTemplate();
    const emblem = document.getElementById('apMonogram').content.querySelector('svg');
    logo = document.createElement('canvas');
    const view = emblem.viewBox.baseVal;
    logo.width = view.width * 2;
    logo.height = view.height * 2;
    const stencil = logo.getContext('2d', {willReadFrequently:true});
    stencil.scale(2, 2);
    stencil.fill(new Path2D(emblem.querySelector('path').getAttribute('d')), 'evenodd');
    mask = stencil.getImageData(0, 0, logo.width, logo.height).data;
    let filled = 0;
    for (let i = 3; i < mask.length; i += 4) filled += mask[i];
    coverage = filled / (255 * logo.width * logo.height);
  }

  const columns = [29,80,180,340,520,650,720,770];
  const upper = [61,22,36,64,99,130,141,157];
  const lower = [159,242,251,267,275,278,250,207];
  const crease = [84,139,173,195,211,215,203,179];
  const palette = Array.from({length:256}, (_, i) => {
    const v = (i % 32) / 31, accent = Math.floor(i/32)/7;
    return 'rgb('+Math.round(v*(231+24*accent))+' '+Math.round(v*(245-173*accent))+' '+Math.round(v*(255-194*accent))+')';
  });
  const lerp = (a,b,t) => a + (b-a)*t;
  function ease(a,b,t) {
    const u = Math.min(1, Math.max(0,(t-a)/(b-a)));
    return u*u*(3-2*u);
  }
  let width, height, ratio, pairs, lids, rows, pitch, logoRadius, gridCols;
  let rightPairs, lampTop, lampBottom;
  let lastTravel = -1, lastWink = -1, lastGain = -1, lastFocus=-1, time = 0;
  let still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function sourceDot(x,y,cols,rowCount,span) {
    const u = (x+.5)/cols, v = (y+.5)/rowCount, slash=u+.18*(v-.5);
    return {x:width*.5 + (u-.5)*span, y:height*.49 + (y+.5-rowCount*.5)*span/cols,
      accent:slash>.49 && slash<.537, sweep:Math.sin(3.5*(v-.5)+1.7*(u-.5))};
  }
  function logoPoints(count) {
    const span = Math.min(width*.67, height*.60, 620);
    let cols = Math.max(8, Math.floor(Math.sqrt(count * logo.width / (coverage * logo.height)))-1);
    let points = [];
    while (points.length < count) {
      cols++;
      const rowCount = Math.round(cols * logo.height / logo.width);
      const step = span / cols;
      points = [];
      for (let y=0; y<rowCount; y++) for (let x=0; x<cols; x++) {
        const u = (x+.5)/cols, v = (y+.5)/rowCount;
        const index = Math.floor(v*logo.height)*logo.width + Math.floor(u*logo.width);
        if (mask[index*4+3] < 127) continue;
        points.push(sourceDot(x,y,cols,rowCount,span));
      }
      logoRadius = step*.34;
    }
    // Select evenly from the slightly denser lattice. Every moving point gets
    // a distinct source and a distinct destination, including on resize.
    return Array.from({length:count}, (_,i) => points[Math.floor((i+.5)*points.length/count)]);
  }

  const byX = (a,b) => a.x-b.x, byY = (a,b) => a.y-b.y;
  // Keep tied coordinates in order so each AP dot reaches its original LED.
  // Sort the short branches in place rather than allocating pairs of slices.
  function order(points, start, stop, byHorizontal) {
    const n = stop-start;
    if (n < 2) return;
    const compare = byHorizontal ? byX : byY;
    if (n <= 16) {
      for (let i=start+1; i<stop; i++) {
        const point=points[i];
        let at=i;
        while (at>start && compare(points[at-1],point)>0) {
          points[at]=points[at-1];
          at--;
        }
        points[at]=point;
      }
    } else {
      const ordered = points.slice(start,stop).sort(compare);
      for (let i=0;i<n;i++) points[start+i]=ordered[i];
    }
    if (n===2) return;
    const half=start+Math.floor(n/2);
    order(points,start,half,!byHorizontal);
    order(points,half,stop,!byHorizontal);
  }
  function pair(start,end) {
    const outer=Math.abs(end.x-width*.5)/width;
    pairs.push({start,end,delay:.14*outer+.06*start.y/height,bend:height*(.024+.047*outer)*start.sweep});
  }
  function match(sources, targets) {
    order(sources,0,sources.length,true);
    order(targets,0,targets.length,true);
    for(let i=0;i<targets.length;i++) {
      pair(sources[i],targets[i]);
    }
  }

  function layout(w,h,dpr) {
    width=w; height=h; ratio=dpr;
    const nativeW=Math.round(w*dpr), nativeH=Math.round(h*dpr);
    // Preserve the inline AP. Reallocating an identical full-size canvas here
    // forces a GPU flush before the very first animation tick.
    const painted=canvas.hasAttribute("data-painted") && canvas.width===nativeW && canvas.height===nativeH;
    canvas.removeAttribute("data-painted");
    if(canvas.width!==nativeW)canvas.width=nativeW;
    if(canvas.height!==nativeH)canvas.height=nativeH;
    const lampWidth=Math.min(w*.485,h*1.48);
    const lampHeight=Math.min(h*.42,lampWidth*(w<h?.46:.39));
    const gap=w*.006;
    const leftX=(w-gap)/2-lampWidth, rightEdge=(w+gap)/2+lampWidth;
    const top=h*.49-lampHeight*.46;
    const grid=maps && (w<h ? (w<=490 ? maps.phone : maps.tablet) : (w<1690 ? maps.wide : maps.large));
    const colCount=gridCols=grid?.cols ?? Math.max(16,Math.round(lampWidth / Math.max(3.3,Math.min(7.3,w*.0065))));
    pitch=lampWidth/colCount;
    lampTop=Math.floor(top-2*pitch);
    lampBottom=Math.ceil(top+lampHeight+2*pitch);
    rows=grid?.rows ?? Math.max(4,Math.round(lampHeight/pitch));
    const rowPitch=lampHeight/rows;
    let pixels;
    if (!grid) {
      const sample=document.createElement('canvas');
      sample.width=colCount; sample.height=rows;
      const sampler=sample.getContext('2d',{willReadFrequently:true});
      sampler.drawImage(lamp,0,0,colCount,rows);
      pixels=sampler.getImageData(0,0,colCount,rows).data;
    }
    const targets=[], byColumn=[];
    lids=[];
    for(let x=0; x<colCount; x++){
      const u=(x+.5)/colCount, sx=u*800;
      let segment=0;
      while(segment<columns.length-2 && sx>columns[segment+1]) segment++;
      const f=Math.max(0,Math.min(1,(sx-columns[segment])/(columns[segment+1]-columns[segment])));
      const ordinate = values => lerp(values[segment],values[segment+1],f)/320*rows-.5;
      const lid={x:rightEdge-u*lampWidth,top:ordinate(upper),bottom:ordinate(lower),seam:ordinate(crease),
        startY:top+rowPitch*.5,step:rowPitch,
        taper:ease(33,77,sx)*(1-ease(711,763,sx))};
      if(lid.taper>0)lids.push(lid);
      if(grid) { byColumn.push(lid); continue; }
      for(let y=0; y<rows; y++){
        const i=4*(y*colCount+x);
        const v=pixels[i+3]/255*(.22*pixels[i]+.70*pixels[i+1]+.08*pixels[i+2])/255;
        if(v<.055)continue;
        const level=Math.min(1,v<.2?v*1.95:.26+.82*Math.pow(v,.64)), py=lid.startY+y*rowPitch;
        const radius=pitch*(.17+.24*level);
        targets.push({x:leftX+u*lampWidth,y:py,level,radius},
          {x:lid.x,y:py,level,radius,lid,row:y});
      }
    }
    pairs=[];
    if(grid) {
      const span=Math.min(w*.67,h*.60,620), packed=atob(grid.data);
      const data=new Uint8Array(packed.length);
      let pos=0;
      for(let k=0;k<5;k++) {
        let value=0;
        for(let j=k;j<data.length;j+=5) data[j]=value+=packed.charCodeAt(pos++);
      }
      logoRadius=span/grid.logoCols*.34;
      for (let i=0; i<data.length; i+=5) {
        const x=data[i+2], y=data[i+3];
        const right=x>=128, col=x&127, lid=byColumn[col];
        const level=data[i+4]/255;
        const start=sourceDot(data[i],data[i+1],grid.logoCols,grid.logoRows,span);
        pair(start,{x:right?lid.x:leftX+(col+.5)*pitch, y:lid.startY+y*rowPitch,
          level,radius:pitch*(.17+.24*level),lid:right?lid:null,row:y});
      }
    } else match(logoPoints(targets.length),targets);
    // A second focus pull registers the dots with the two physical LED
    // clusters at the opening camera's 4.08 m (4.22 m portrait) position.
    const filmWidth=Math.min(w/.878,Math.max(w,h*(w/h<=.87?630/1198:1.60)));
    for(const {end} of pairs){
      const side=end.lid?1:-1;
      const local=(end.x-(w*.5+side*(lampWidth+gap)*.5))/lampWidth;
      end.lampX=w*.5+filmWidth*(side*.304+local*.148);
      end.lampY=h*.5+filmWidth*(end.y-top-lampHeight*.5)/lampHeight*.068;
    }
    rightPairs = pairs.filter(pair => pair.end.lid);
    lastTravel=lastWink=lastFocus=painted?0:-1;
    lastGain=painted?1:-1;
  }

  function draw(t,reducedMotion) {
    time=t; still=reducedMotion;
    const w=width||canvas.clientWidth,h=height||canvas.clientHeight;
    if(!w||!h)return;
    const dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(4000000/(w*h)));
    if(w!==width||h!==height||dpr!==ratio)layout(w,h,dpr);
    const elapsed=t*headlightScreenDuration;
    const travel=still?(elapsed<1000?0:1):Math.max(0,Math.min(1,(elapsed-220)/1230));
    const wink=ease(1660,2330,elapsed)*(1-ease(2550,3460,elapsed));
    // With motion reduced, the two fixed silhouettes cross-dissolve and the
    // right lamp dims in place. The opening still carries AP's signature.
    const gain=still?(elapsed<1000?1-ease(690,1000,elapsed):ease(1000,1390,elapsed)):1;
    const focus=still?0:ease(3400,3990,elapsed);
    if(travel===lastTravel&&wink===lastWink&&gain===lastGain&&lastFocus===focus)return;
    const rightOnly=lastTravel===1 && travel===1 && lastGain===gain && !focus && !lastFocus;
    lastTravel=travel; lastWink=wink; lastGain=gain; lastFocus=focus;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const clearFrom=rightOnly?Math.floor(w/2):0;
    const clearTop=rightOnly?lampTop:0;
    ctx.fillStyle='#000'; ctx.fillRect(clearFrom,clearTop,w-clearFrom,rightOnly?lampBottom-clearTop:h);
    const lidFade=1-ease(.88,1,wink), lidMix=ease(0,.08,wink);
    function led(x,y,r,brightness,accent=0) {
      const value=Math.min(31,Math.round(brightness*31));
      if(value<1)return;
      // A single circle takes the canvas fast path. Combining thousands of
      // arcs into compound paths forces tessellation on every morph frame.
      ctx.fillStyle=palette[value+32*Math.round(7*accent)];
      ctx.beginPath();
      ctx.arc(x,y,r,0,Math.PI*2);
      ctx.fill();
    }
    for(const {start,end,delay,bend} of (rightOnly ? rightPairs : pairs)) {
      const f=(travel===0 || travel===1) ? travel : ease(delay,.88+delay,travel);
      let level=(f===1?end.level:lerp(.98,end.level,f))*gain;
      if(still && end.lid)level*=1-wink*.94;
      if(!still && wink>0.000001 && end.lid) {
        const l=end.lid;
        if(l.wink!==wink) {
          l.wink=wink;
          l.a=lerp(l.top,l.seam,wink);
          l.b=lerp(l.bottom,l.seam,wink);
        }
        const visible=ease(-.6,.6,end.row-l.a)*ease(-.6,.6,l.b-end.row)*lidFade;
        level*=lerp(1,visible,lidMix);
      }
      if(f===1) {
        led(lerp(end.x,end.lampX,focus),lerp(end.y,end.lampY,focus),
          end.radius*(1-.64*focus),level*(1-.42*focus));
        continue;
      }
      led(lerp(start.x,end.x,f),lerp(start.y,end.y,f)+Math.sin(f*Math.PI)*bend,
        lerp(logoRadius,end.radius,f),level,start.accent?1-ease(.05,.85,f):0);
    }
    if(!still && wink>0.000001) {
      // Only the intensity of neighbouring LEDs changes. The lid can travel
      // between rows without sliding the actual grid or flattening the optics.
      const lit=ease(0,.22,wink);
      for(const l of lids) {
        function rim(row,level) {
          const first=Math.floor(row),frac=row-first;
          for(let k=0;k<2;k++){
            const y=first+k;
            if(y>=0&&y<rows)led(l.x,l.startY+y*l.step,pitch*.31,
              level*Math.sqrt(k?frac:1-frac)*l.taper);
          }
        }
        rim(lerp(l.top,l.seam,wink),lit*.85);
        rim(lerp(l.bottom,l.seam,wink),lit*.26*(1-ease(.77,1,wink)));
      }
    }
  }
  window.addEventListener('resize',()=>{width=height=0;if(!canvas.hidden)draw(time,still)});
  function exportGrid() {
    const step=logoRadius/.34;
    const logoCols=Math.round(Math.min(width*.67,height*.60,620)/step);
    const logoRows=Math.round(logoCols*100/164);
    let data='';
    for (const {start,end} of pairs) {
      const fromX=Math.round((start.x-width*.5)/step+(logoCols-1)/2);
      const fromY=Math.round((start.y-height*.49)/step+(logoRows-1)/2);
      const left=(width-width*.006)/2-gridCols*pitch;
      const col=Math.round(((end.lid?width-end.x:end.x)-left)/pitch-.5);
      const row=Math.round((end.y-lids[0].startY)/lids[0].step);
      if (col<0 || col>127 || row<0 || row>=rows) throw new Error('LED outside lamp');
      data+=String.fromCharCode(fromX,fromY,col+(end.lid?128:0),row,Math.round(end.level*255));
    }
    return {cols:gridCols,rows,logoCols,logoRows,data:btoa(data)};
  }
  return {draw,exportGrid};
}

// The archived garage calls draw directly when its Replay control is used.
// Its lamp and monogram stencils are built only on that first replay.
let archivedHeadlights;
const headlightScreen = {
  draw(time, still) {
    if (archivedHeadlights === undefined) archivedHeadlights = createHeadlightScreen();
    archivedHeadlights?.draw(time, still);
  }
};
