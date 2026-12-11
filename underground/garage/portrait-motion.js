(() => {
  if (!document.documentElement.classList.contains('garage-cinematic')) return;
  const outer=window.frameElement, room=document.getElementById('garage3d');
  const parentEyes=outer?.ownerDocument.getElementById('openingEyes');
  const parentDetail=outer?.ownerDocument.getElementById('detail');
  const light=window.createPortraitLight(plate);
  const water=window.createPortraitWater(plate);
  const figure=window.createPortraitFigure(plate,stage);
  const enamel=window.createPortraitPaint(plate);
  const headOutlines=cuts.map(outline=>outline.split(' Z M')[0]+' Z');
  let visible=!outer, running=false, elapsed=0, lastTime=0, raf=0, timer=0;
  let lastArt=null, warmLayers=0;
  let lastFlare='';
  function stop() {
    if(!running) return;
    running=false;lastTime=0;
    clearTimeout(timer);cancelAnimationFrame(raf);
    stage.classList.remove('portrait-live');
    light.clear();water.clear();enamel.clear();figure.clear();
    lastFlare='';
    if(ready && room.hidden) {ctx.clearRect(0,0,W,H);flare(progress);}
  }
  function tick(now) {
    if(!running) return;
    elapsed+=lastTime ? Math.min(.12,(now-lastTime)/1000) : 0;
    lastTime=now;
    const look=dressed()?outfit:{index:-1,colour:2};
    const state={t:elapsed,portrait,baseArt,emptyArt:studio[+portrait],box:plateBox,
      kit,cutout,outfit:look,lampsOn:headlights,nearOutline:headOutlines[+portrait]};
    // The photograph already contains the practical lights and wet floor.
    // Register its live figure, lamps, water and paint on successive frames
    // so their one-time image readbacks never block the same paint.
    if (baseArt!==lastArt) { lastArt=baseArt; warmLayers=0; }
    figure.draw(state);
    const beams=warmLayers>0 ? light.draw(state) : {beamLeft:1,beamRight:1};
    Object.assign(state,beams);
    if (warmLayers>1) water.draw(state);
    if (warmLayers>2) enamel.draw(state);
    warmLayers=Math.min(3,warmLayers+1);
    title.style.setProperty('--letter-x',(1.9*Math.sin(elapsed*.46)).toFixed(2)+'px');
    title.style.setProperty('--letter-y',(1.55*Math.sin(elapsed*.63+.3)).toFixed(2)+'px');
    title.style.setProperty('--letter-yaw',(.55*Math.sin(elapsed*.34)).toFixed(2)+'deg');
    title.style.setProperty('--letter-light',(48+23*Math.sin(elapsed*.46+.23)).toFixed(2)+'%');
    const flareKey=[beams.beamLeft.toFixed(2),beams.beamRight.toFixed(2)].join('/');
    if(flareKey!==lastFlare) {
      lastFlare=flareKey;ctx.clearRect(0,0,W,H);flare(progress,[beams.beamLeft,beams.beamRight]);
    }
    const remaining=Math.max(0,1000/24-(performance.now()-now));
    timer=setTimeout(()=>{if(running) raf=requestAnimationFrame(tick);},remaining);
  }
  function sync() {
    const eligible=ready && progress===1 && visible && !document.hidden && !reduced.matches &&
      room.hidden && !stage.inert && !photoMode && !document.querySelector('dialog[open]') &&
      (!parentEyes || parentEyes.hidden) && !parentDetail?.open;
    if(!eligible){stop();return;}
    if(!running){running=true;stage.classList.add('portrait-live');raf=requestAnimationFrame(tick);}
  }
  if(outer){
    // At the magazine anchor the two screens touch along a zero-area edge.
    // Observe a positive ratio so the parked scene sleeps at that exact stop.
    const wakeRatio = .001;
    new parent.IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= wakeRatio;
      sync();
    }, {threshold: wakeRatio}).observe(outer);
    if(parentEyes) new MutationObserver(sync).observe(parentEyes,{attributes:true,attributeFilter:['hidden']});
    if(parentDetail) new MutationObserver(sync).observe(parentDetail,{attributes:true,attributeFilter:['open']});
  }
  // Changes to rig/background, layout, printing, scrubbing or the 3D mode
  // reuse the native scene state. Never run a second animation behind them.
  new MutationObserver(sync).observe(room,{attributes:true,attributeFilter:['hidden']});
  new MutationObserver(sync).observe(stage,{attributes:true,attributeFilter:['class','inert']});
  new MutationObserver(sync).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  for(const event of ['pageshow','ap-intro-finished','resize']) window.addEventListener(event,sync);
  window.addEventListener('pagehide',stop);
  reduced.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);
  document.getElementById('progress').addEventListener('input',sync);
  sync();
})();
