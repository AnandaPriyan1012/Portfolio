// The parked film and its poster share a camera. These are the projections
// of the four pipe mouths, a point .70 m down each jet, and the wet floor
// beneath the diffuser in the two original, uncropped rear frames.
window.createExhaustFilm = function createExhaustFilm(canvas, tall, onEnd) {
  const wide = {
    width:1120, height:700, radius:10, floor:[1012,674],
    pipes:[[964,526,1120,576],[978,540,1134,593],[923,531,1072,583],[900,550,1044,606]]
  };
  const narrow = {
    width:446, height:848, radius:4.3, floor:[367,512],
    pipes:[[347,450,415,471],[353,456,421,478],[330,452,394,474],[320,460,382,484]]
  };
  let ctx, stamps, frame=0, strength=0, start=null, blue=false, seed=0;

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
    const s=shot.radius, [fx,fy]=shot.floor;
    ctx.globalCompositeOperation='lighter';
    // A broad, faint reflection under the jets and a hotter contact streak.
    ctx.globalAlpha=power*.26;
    ctx.drawImage(blue?stamps.violet:stamps.ember,fx-s*13,fy-s*3.4,s*26,s*6.8);
    ctx.globalAlpha=power*.17;
    ctx.drawImage(blue?stamps.ion:stamps.hot,fx-s*7,fy-s*.82,s*14,s*1.64);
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
