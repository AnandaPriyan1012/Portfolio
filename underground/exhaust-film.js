// The parked film and its poster share a camera. These are the projections
// of the four pipe mouths and a point .70 m down each jet in the two masters.
window.createExhaustFilm = function createExhaustFilm(canvas, tall, onEnd) {
  const wide = {
    width:1120, height:700, radius:10, scale:1, offsetX:0, offsetY:0,
    pipes:[[964,526,1120,576],[978,540,1134,593],[923,531,1072,583],[900,550,1044,606]]
  };
  const narrow = {
    width:446, height:848, radius:4.3, scale:.432, offsetX:-69.81, offsetY:222.02,
    pipes:[[347,450,415,471],[353,456,421,478],[330,452,394,474],[320,460,382,484]]
  };
  let ctx, stamps, frame=0, strength=0, start=null, blue=false, seed=0;
  // The tall master uses the same lens position with a different sensor crop.
  // Trace the actual lower fascia once in the wide master's pixel coordinates.
  const bumper = new Path2D('M690 517 Q692 480 704 445 Q741 426 792 431 Q810 446 847 442 L1004 431 Q1048 428 1053 411 L1085 405 Q1096 454 1078 513 Q1057 528 995 531 Q987 508 973 505 Q949 499 938 514 Q920 505 910 514 L881 544 Q778 551 690 517Z');
  const lip = new Path2D('M753 517 Q781 503 812 500 C863 496 978 479 1043 476 Q1063 476 1077 470');
  const paintFace = new Path2D('M680 403 L1095 389 L1094 466 Q1062 475 1043 476 C978 479 863 496 812 500 Q781 503 753 517 L684 519Z');
  const mirror = [[958,735,1108,844],[973,712,1124,814],[918,742,1061,856],[897,726,1036,836]];

  // Soft-edged slices build the optical density of the jet. Each slice
  // carries less light toward the ragged end, where pockets of gas separate.
  function stamp(center, middle, edge) {
    const tile=document.createElement('canvas');
    tile.width=tile.height=48;
    const paint=tile.getContext('2d');
    const gradient=paint.createRadialGradient(24,24,0,24,24,24);
    gradient.addColorStop(0,center);
    gradient.addColorStop(.40,middle);
    gradient.addColorStop(1,edge);
    paint.fillStyle=gradient;paint.fillRect(0,0,48,48);
    return tile;
  }

  function floorSurface(shot) {
    const {scale,offsetX,offsetY}=shot;
    const left=Math.max(0,Math.floor(640*scale+offsetX));
    const top=Math.floor(550*scale+offsetY);
    const sheet=document.createElement('canvas'), grain=document.createElement('canvas');
    sheet.width=grain.width=shot.width-left;
    sheet.height=grain.height=Math.min(shot.height,Math.ceil(930*scale+offsetY))-top;
    const ink=sheet.getContext('2d'), mask=grain.getContext('2d',{willReadFrequently:true});
    // Lift the concrete grain from the displayed rear master whenever a
    // decoded frame is available. The floor retains its texture as the light grows.
    const pass=canvas.parentElement?.querySelector('.parked-pass');
    const departure=canvas.parentElement?.querySelector('.departure-film');
    const photo=pass?.ended&&pass.readyState>=2?pass:departure?.readyState>=2?departure:null;
    if (photo) mask.drawImage(photo,left/shot.width*photo.videoWidth,top/shot.height*photo.videoHeight,
      sheet.width/shot.width*photo.videoWidth,sheet.height/shot.height*photo.videoHeight,
      0,0,sheet.width,sheet.height);
    const texture=mask.getImageData(0,0,grain.width,grain.height), pixels=texture.data;
    let rng=7;
    for (let y=0;y<grain.height;y++) {
      rng=(Math.imul(rng,1664525)+1013904223)>>>0;
      const rowWetness=rng/4294967296;
      for (let x=0;x<grain.width;x++) {
        const i=4*(y*grain.width+x);
        const light=pixels[i]*.24+pixels[i+1]*.60+pixels[i+2]*.16;
        rng=(Math.imul(rng,1664525)+1013904223)>>>0;
        const puddle=.5+.5*Math.sin(x*.051+y*.39+2.9*Math.sin(x*.022-y*.11)+Math.sin(x*.039+y*.12));
        pixels[i+3]=Math.min(244,48+39*puddle+20*rowWetness+48*rng/4294967296+Math.min(89,light*1.9));
      }
    }
    mask.putImageData(texture,0,0);
    return {sheet,ink,grain,left,top};
  }

  function lightFloor(shot,power) {
    shot.surface??=floorSurface(shot);
    const {ink,sheet,grain,left,top}=shot.surface;
    const {scale,offsetX,offsetY}=shot;
    ink.clearRect(0,0,sheet.width,sheet.height);
    ink.save();
    ink.setTransform(scale,0,0,scale,offsetX-left,offsetY-top);
    ink.globalCompositeOperation='lighter';
    const color=blue?stamps.violet:stamps.ember;
    const highlight=blue?stamps.ion:stamps.hot;
    // Irradiance on the slab. A longer plume moves the centre rearwards and
    // increases the illuminated radius, with the closest concrete lit first.
    const x=947+40*power,y=635+21*power;
    const rx=45+205*power,ry=22+95*power;
    ink.globalAlpha=.77*power;
    ink.drawImage(color,x-rx,y-ry,2*rx,2*ry);
    // Mirror each jet beneath the floor plane. The imperfect finish broadens
    // and breaks its reflection along the camera axis.
    for (const [ax,ay,bx,by] of mirror) {
      for (let i=0;i<12;i++) {
        const t=i/11, reach=(.08+.94*power)*t;
        const px=ax+(bx-ax)*reach, py=ay+(by-ay)*reach;
        const width=9+(1-t)*6+power*10;
        const height=19+(1-t)*14+power*24;
        ink.globalAlpha=power*(1-t*.89)*.19;
        ink.drawImage(t<.3?highlight:color,px-width,py-height,width*2,height*2);
      }
    }
    ink.restore();
    ink.globalCompositeOperation='destination-in';
    ink.drawImage(grain,0,0);
    ink.globalCompositeOperation='source-over';
    ctx.drawImage(sheet,left,top);
  }

  function lightBumper(shot,power) {
    ctx.save();
    ctx.setTransform(shot.scale,0,0,shot.scale,shot.offsetX,shot.offsetY);
    ctx.clip(bumper);
    const x=941,y=526,rx=43+123*power,ry=26+80*power;
    const tint=blue?stamps.violet:stamps.ember;
    // The dark diffuser returns less light than the painted panel above
    // the bevel. This keeps the recess surrounding each pipe readable.
    ctx.globalAlpha=power*.22;
    ctx.drawImage(tint,x-rx,y-ry,2*rx,2*ry);
    ctx.save();
    ctx.clip(paintFace);
    ctx.globalAlpha=power*.39;
    ctx.drawImage(tint,x-rx,y-ry,2*rx,2*ry);
    ctx.restore();
    // The folded edge immediately above the quad pipes catches a narrower
    // grazing highlight than the painted bumper face.
    const edge=ctx.createLinearGradient(x-rx,0,x+rx,0);
    const rgb=blue?'125,169,255':'255,155,76';
    edge.addColorStop(0,'rgba('+rgb+',0)');
    edge.addColorStop(.52,'rgba('+rgb+',.86)');
    edge.addColorStop(1,'rgba('+rgb+',0)');
    ctx.strokeStyle=edge;ctx.lineWidth=1.7;ctx.globalAlpha=.59*power;
    ctx.stroke(lip);
    ctx.restore();
  }
  function clear() {
    if (!strength) return;
    cancelAnimationFrame(frame);
    strength=frame=0;start=null;canvas.hidden=true;
    ctx?.clearRect(0,0,canvas.width,canvas.height);
    onEnd();
  }
  function paint(now) {
    frame=0;
    // Start the decay on a frame the browser can actually present.
    // A busy mobile renderer can deliver several audio callbacks at once.
    start??=now;
    const life=Math.max(0,(now-start)/(46+64*strength));
    if (life>=1) { clear(); return; }
    const fade=Math.min(1,(1-life)/.88);
    const power=strength*fade*fade*(3-2*fade);
    const shot=tall.matches?narrow:wide;
    if (canvas.width!==shot.width||canvas.height!==shot.height) {
      canvas.width=shot.width;canvas.height=shot.height;
    } else ctx.clearRect(0,0,shot.width,shot.height);
    const s=shot.radius;
    ctx.globalCompositeOperation='lighter';
    lightFloor(shot,power);
    lightBumper(shot,power);
    for (const [index,[x,y,tipX,tipY]] of shot.pipes.entries()) {
      const beat=seed+index*2.34+now*.037;
      const flicker=.86+.085*Math.sin(beat)+.045*Math.sin(beat*1.91);
      const reach=(.035+power*1.10)*flicker;
      const dx=(tipX-x)*reach,dy=(tipY-y)*reach;
      // Separate lobes bend and tear downwind. Their width, direction
      // and brightness differ on each of the four pipes.
      for (let i=0;i<25;i++) {
        const t=i/24;
        const angle=beat+9*t;
        const radius=s*(.72+.58*Math.sin(Math.PI*t))*(1-.72*t);
        const turbulence=s*t*t*(.68+power);
        const px=x+dx*t+turbulence*Math.cos(angle*.73);
        const py=y+dy*t+turbulence*(Math.sin(angle)+.35*Math.sin(17*t-beat));
        const sprite=t<.16?stamps.ion:blue?stamps.violet:t<.42?stamps.hot:stamps.ember;
        ctx.globalAlpha=Math.min(1,(.08+.76*power)*(1-t*.91)*(.80+.20*Math.cos(12*t+beat)));
        ctx.drawImage(sprite,px-radius*1.48,py-radius,radius*2.96,radius*2);
      }
      ctx.globalAlpha=.19+.32*power;
      ctx.drawImage(stamps.ion,x-s*.69,y-s*.62,s*1.38,s*1.24);
    }
    ctx.globalAlpha=1;
    frame=requestAnimationFrame(paint);
  }
  function pop(power, blueHeat) {
    ctx??=canvas.getContext('2d');
    if (!ctx) return;
    stamps??={
      ion:stamp('#ebeeff','rgba(83,134,255,.72)','rgba(49,65,246,0)'),
      hot:stamp('#fff3cd','rgba(255,163,54,.8)','rgba(255,65,5,0)'),
      ember:stamp('#ffb24b','rgba(255,85,16,.74)','rgba(255,45,5,0)'),
      violet:stamp('#a3dfff','rgba(90,106,255,.76)','rgba(126,52,255,0)')
    };
    strength=start===null?Math.max(strength,power):power;
    blue=blueHeat;seed=Math.random()*100;
    canvas.hidden=false;
    start=null;
    if(!frame)frame=requestAnimationFrame(paint);
  }
  return {pop,clear,get active(){return strength>0}};
};
