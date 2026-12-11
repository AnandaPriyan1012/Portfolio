(() => {
  const journey = document.querySelector('.work-journey');
  const contents = document.getElementById('project-index');
  const openIndex = () => { if (location.hash === '#project-index') contents.open = true; };
  document.querySelector('.site-header a[href="#project-index"]').addEventListener('click', () => { contents.open = true; });
  window.addEventListener('hashchange', openIndex);
  openIndex();

  const layer = journey.querySelector('.route-layer');
  const viewport = layer.querySelector('.route-window');
  const canvas = viewport.querySelector('canvas');
  const car = viewport.querySelector('img');
  const spread = journey.querySelector('.route-stops');
  const stops = Array.from(spread.children);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  layer.hidden = false;
  const phone = matchMedia('(max-width:760px)');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const full = new URLSearchParams(location.search).get('opening') === 'full';
  const clamp = (v, a, b) => Math.min(b,Math.max(a,v));
  let visible=false, dirty=true, frame=0, w=0, h=0, length=0, roadWidth=0, dpr=1;
  let waypoints=[], stations=[], active=-1, motion=true;

  // Print the asphalt grain once. It is registered to the page, like the road markings.
  const grain = document.createElement('canvas');
  grain.width=grain.height=48;
  const ink=grain.getContext('2d');
  const tile=ink.createImageData(48,48);
  let noise=7;
  for (let i=0;i<tile.data.length;i+=4) {
    noise=(Math.imul(noise,1664525)+1013904223)>>>0;
    const value=59+(noise>>>28);
    tile.data.set([value,value+1,value-1,255],i);
  }
  ink.putImageData(tile,0,0);
  const asphalt=ctx.createPattern(grain,'repeat');
  function measure() {
    dirty=false;
    w=viewport.clientWidth; h=viewport.clientHeight;
    dpr=Math.min(1.5,window.devicePixelRatio||1);
    canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr);
    const small=phone.matches;
    spread.toggleAttribute('data-composed',!small);
    if(!small) {
      // Set each piece below the previous one on its side. Reserve enough
      // distance between the next pair of stops to read them in travel order.
      const inset=clamp(w*.044,32,80), gap=clamp(w*.078,60,128);
      const bottoms=[inset-gap,inset-gap];
      let previous=inset-clamp(w*.19,135,270);
      const heights=stops.map(el=>el.offsetHeight);
      stops.forEach((el,i)=>{
        const side=i%2;
        const top=Math.round(Math.max(bottoms[side]+gap,previous+clamp(w*.19,135,270)));
        el.style.setProperty('--spread-y',top+'px');
        bottoms[side]=top+heights[i];
        previous=top;
      });
      spread.style.setProperty('--spread-height',(Math.max(...bottoms)+gap)+'px');
    }
    length=journey.clientHeight;
    roadWidth=small?clamp(w*.093,31,51):clamp(w*.059,48,103);
    motion=!reduced.matches||full;
    journey.toggleAttribute('data-motion',motion);
    if (!car.hasAttribute('src')) car.src=car.dataset.file;
    stations=stops.map((el,i)=>{
      const top=el.offsetTop+el.parentElement.offsetTop;
      return {el,top,bottom:top+el.offsetHeight,y:top+Math.min(155,el.offsetHeight*.36),
        left:el.offsetLeft, right:el.offsetLeft+el.offsetWidth, leftPage:small?i%2===1:i%2===0};
    });
    // On a phone, stay in the margin alongside each print and cross only in the
    // white space between prints. Desktop has a continuous central gutter.
    const knots=[];
    for (const s of stations) {
      const x=small?(s.leftPage?(s.right+w)/2:s.left/2)
          :w*(s.leftPage ? .455 : .545);
      if(small) knots.push({y:s.top-9,x},{y:s.bottom+9,x});
      else knots.push({y:s.y,x});
    }
    knots.sort((a,b)=>a.y-b.y);
    waypoints=[{y:0,x:small?knots[0].x:w*.50},...knots,{y:length,x:small?knots.at(-1).x:w*.50}];
  }
  function roadAt(y) {
    const end=waypoints.findIndex(p=>p.y>y);
    if (end<=0) return {x:end===0?waypoints[0].x:waypoints.at(-1).x,slope:0};
    const a=waypoints[end-1], b=waypoints[end], span=Math.max(1,b.y-a.y);
    const t=clamp((y-a.y)/span,0,1);
    return {x:a.x+(b.x-a.x)*t*t*(3-2*t),slope:(b.x-a.x)*6*t*(1-t)/span};
  }
  function draw() {
    frame=0;
    if(!visible || document.hidden) return;
    if(dirty)measure();
    if(!w||!h)return;
    const top=journey.getBoundingClientRect().top;
    const start=clamp(-top,0,Math.max(0,length-h));
    const focus=clamp(window.innerHeight*.47-top,0,length);
    const carY=motion?focus:stations[0].y;
    const position=roadAt(carY);
    const first=Math.max(0,Math.floor((start-65)/5)*5), last=Math.min(length,start+h+65);
    ctx.setTransform(dpr,0,0,dpr,0,-start*dpr);
    ctx.clearRect(0,start,w,h);
    let closest=0;
    for(let i=0;i<stations.length;i++) {
      const s=stations[i];
      if(Math.abs(s.y-focus)<Math.abs(stations[closest].y-focus)) closest=i;
      if (s.bottom < start-140 || s.top > start+h+170) continue;
      const entry=motion?clamp((s.top+top-window.innerHeight*.56)/(window.innerHeight*.47),0,1):0;
      s.el.style.setProperty('--arrive-x',((s.leftPage?-1:1)*entry*(phone.matches?8:22)).toFixed(1)+'px');
      s.el.style.setProperty('--arrive-y',(entry*13).toFixed(1)+'px');
      const branch=roadAt(s.y).x, edge=s.leftPage?s.right+3:s.left-3;
      ctx.beginPath();ctx.moveTo(branch,s.y);ctx.lineTo(edge,s.y);
      ctx.lineWidth=1;ctx.strokeStyle='#9e9a8a';ctx.stroke();
      ctx.beginPath();ctx.arc(edge,s.y,2.2,0,2*Math.PI);ctx.fillStyle='#a8422a';ctx.fill();
    }
    if(closest!==active) {
      if(active>=0)stations[active].el.removeAttribute('data-at-stop');
      active=closest;stations[active].el.setAttribute('data-at-stop','');
    }
    const path=new Path2D();path.moveTo(roadAt(first).x,first);
    for(let y=first+5;y<last;y+=5)path.lineTo(roadAt(y).x,y);
    path.lineTo(roadAt(last).x,last);
    ctx.lineJoin='round';ctx.lineCap='butt';
    function stroke(width,color) {ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke(path);}
    stroke(roadWidth+4,'#b9b4a6');
    stroke(roadWidth+2,'#f7f0de');
    stroke(roadWidth,asphalt||'#41433e');
    // Twin paint lines leave an unmarked lane for the car. The asphalt beneath
    // them remains visible so a bend reads as a strip of road on the printed page.
    stroke(roadWidth*.86,'#c6c4ac');
    stroke(roadWidth*.86-1.8,asphalt||'#41433e');
    const angle=Math.atan2(position.slope,-1)*180/Math.PI;
    car.style.transform='translate('+position.x.toFixed(2)+'px,'+(carY-start).toFixed(2)+'px) translate(-50%,-50%) rotate('+angle.toFixed(2)+'deg)';
  }
  function schedule(){if(visible&&!frame&&!document.hidden)frame=requestAnimationFrame(draw);}
  function resize(){dirty=true;schedule();}
  if('IntersectionObserver' in window){
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible){dirty=true;schedule();}},
      {rootMargin:'160px 0px'}).observe(journey);
  }else visible=true;
  if('ResizeObserver' in window){
    const size=new ResizeObserver(resize);
    size.observe(journey);size.observe(viewport);
    stops.forEach(el=>size.observe(el));
  }
  window.addEventListener('resize',resize);
  window.addEventListener('pageshow',resize);
  window.addEventListener('scroll',schedule,{passive:true});
  reduced.addEventListener('change',resize);
  document.addEventListener('visibilitychange',schedule);
  document.getElementById('detail').addEventListener('close',resize);
  schedule();
})();
