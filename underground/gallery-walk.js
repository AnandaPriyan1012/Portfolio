// Vallalar's gallery stays on the portfolio origin and is loaded only on entry.
(() => {
  const dialog=document.getElementById('vallalar-walk');
  const hash='#vallalar-gallery', stop='#stop-community';
  const sources=['entrance','gateway','shrine'];
  const prints=[
    [0,.37,.5,1,'The entrance','நுழைவாயில்'],
    [1,.265,.418,3.1,'Lotus and flame','தாமரையும் தீபமும்'],
    [2,.5,.5,1,'The shrine','மண்டபம்'],
    [1,.49,.31,1.82,'Vallalar','வள்ளலார்'],
    [2,.5,.54,3.9,'The Jyoti','திருஜோதி'],
    [1,.245,.734,3.3,'The carved elephant','யானைச் சிற்பம்'],
    [2,.5,.155,2.15,'The golden dome','பொற்கலசம்'],
    [0,.15,.59,1.7,'At the gate','வாயிலில்'],
    [2,.496,.334,3.3,'Flower garlands','மலர் மாலைகள்']
  ];
  // Projected bounds of the physical display sampled from the M4 camera at
  // 60Hz. Retract the visitor's actual view until it is back behind glass.
  const aperture={"wide":[-573,-334,2013,1234,-446,-257,1886,1157,-335,-190,1775,1090,-240,-132,1680,1032,-156,-81,1596,981,-83,-37,1523,937,-19,2,1459,898,38,37,1402,863,88,67,1352,833,133,94,1307,806,173,119,1267,781,209,140,1231,759,242,159,1198,739,271,176,1169,720,298,190,1142,702,322,203,1118,686,344,214,1097,670,364,224,1077,656,383,232,1059,642,401,240,1042,629,417,247,1028,617,432,253,1014,606,447,259,1001,596,460,265,990,586,473,270,979,577,484,275,970,569,495,279,961,561,506,284,953,554,515,288,945,548,525,292,938,542,534,296,931,536,542,299,925,531,550,303,920,527,557,307,914,523,564,310,909,519,571,314,905,515,578,317,901,512,584,320,897,510,590,324,893,507,596,327,890,505,601,331,887,503,606,334,884,501,612,337,881,500,617,340,879,498,621,343,876,497,626,346,874,496,630,349,872,495,635,352,871,494,639,355,869,493,643,358,868,493,648,361,867,492,652,363,866,491,656,365,865,491,660,368,865,490,664,370,864,490,667,372,864,489,671,374,864,488,675,375,864,487,679,377,864,487,683,378,864,486,687,379,865,485,691,380,866,484,695,381,867,482,699,382,868,481,703,382,869,480,707,382,870,478,711,383,872,477,715,382,873,475,720,382,875,473,724,382,877,471,728,381,879,469,732,380,881,467,737,380,884,465,741,379,886,462,745,377,889,460,750,376,891,458,754,375,894,455,759,373,897,453,763,372,900,450,767,370,903,447,772,369,906,445,776,367,909,442,780,365,912,439,785,363,915,437,789,362,918,434,793,360,921,432,797,358,924,429,801,356,927,427,805,355,930,424,809,353,933,422,813,351,936,420,817,350,939,417,820,348,942,415,824,347,945,413,827,345,948,411,831,344,950,410,834,343,953,408,837,342,955,406,840,341,957,405,843,340,960,404,845,339,962,402,848,338,964,401,850,338,966,400,852,337,967,400,854,337,969,399,856,337,970,399,857,337,972,398,859,337,973,398,860,337,974,398,861,337,974,398,862,338,975,399,862,338,975,399],"tall":[-949,-193,1573,1337,-826,-118,1450,1262,-718,-53,1342,1197,-625,4,1249,1140,-544,53,1168,1091,-473,96,1097,1048,-410,134,1034,1010,-355,168,979,976,-306,198,930,946,-262,224,886,920,-223,248,847,896,-188,269,812,875,-156,287,780,855,-127,303,751,836,-102,318,726,819,-78,330,702,803,-56,341,681,788,-36,351,661,773,-18,359,643,760,-1,367,627,747,15,374,612,735,30,380,599,725,44,386,586,714,57,391,575,705,69,396,564,696,80,401,554,688,91,405,545,681,101,410,537,674,111,414,529,667,120,418,522,661,128,422,515,656,136,425,509,651,144,429,503,646,151,433,498,642,158,436,493,639,165,440,488,635,171,443,484,632,178,446,480,629,183,450,476,627,189,453,473,625,194,456,470,623,199,460,467,621,205,463,464,619,209,466,461,618,214,469,459,617,219,472,457,615,223,475,455,614,227,478,453,614,232,481,451,613,236,484,450,612,240,486,449,611,244,489,448,611,248,491,447,610,252,493,446,609,255,495,445,609,259,497,445,608,263,499,445,607,267,501,445,607,271,502,445,606,275,504,445,605,278,505,445,604,282,506,446,603,286,507,447,602,290,508,447,600,294,508,448,599,298,509,450,598,302,509,451,596,305,509,452,595,309,509,454,593,313,509,455,591,317,508,457,589,321,508,459,587,325,507,461,585,329,506,463,583,333,506,465,581,337,505,467,579,342,504,470,577,346,502,472,575,350,501,475,572,354,500,477,570,358,499,480,568,361,497,482,565,365,496,485,563,369,494,487,561,373,493,490,558,377,492,493,556,380,490,495,554,384,489,498,552,388,487,500,550,391,486,503,548,395,485,505,546,398,484,508,544,401,482,510,542,404,481,513,540,407,480,515,539,410,479,517,537,413,478,519,536,416,477,521,535,418,476,523,533,420,476,525,532,423,475,527,531,425,475,529,530,427,474,530,530,429,474,532,529,430,473,533,528,432,473,534,528,433,473,535,528,435,473,536,528,436,474,537,528,437,474,538,528,437,474,538,528,438,475,538,528]};
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>clamp(x)**2*(3-2*clamp(x));
  const profile=()=>innerWidth/innerHeight<.87?'tall':'wide';
  // Match the theatre. Automatic entries respect reduced motion. Choosing to
  // enter plays the glide unless AP's motion switch or data saver is on.
  const quiet=linked=>limitDrive()||navigator.connection?.saveData||
    matchMedia('(prefers-reduced-data: reduce)').matches||
    (linked&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  const q=s=>dialog.querySelector(s);
  const roadLink=document.getElementById('route-open');
  let visit,warm,primeTimer;
  function film(direction,view){
    const el=document.createElement('video');
    el.className='walk-take';el.playsInline=el.muted=el.defaultMuted=true;
    el.setAttribute('playsinline','');el.setAttribute('muted','');
    el.setAttribute('aria-hidden','true');el.tabIndex=-1;
    el.disablePictureInPicture=true;el.disableRemotePlayback=true;
    el.dataset.view=view;el.preload='auto';el.src='vallalar/'+direction+'-'+view+'.mp4';
    return el;
  }
  function release(el){
    if(!el)return;
    el.pause();el.remove();el.removeAttribute('src');el.load();
  }
  function prime(){
    if(visit||document.hidden||quiet(false)||navigator.connection?.effectiveType?.includes('2g'))return;
    const view=profile();
    if(warm?.dataset.view!==view){release(warm);warm=film('enter',view)}
  }
  // Only prime a take when the car actually stops here or the visitor
  // points at Enter. Never start a 3D engine merely for passing the window.
  function nearby(){
    clearTimeout(primeTimer);
    if(roadLink.hash===hash&&!visit)primeTimer=setTimeout(()=>{
      if(roadLink.hash===hash&&!document.querySelector('dialog[open]')&&
        document.querySelector('.board-vl[data-near]'))prime();
    },620);
    else if(warm&&!visit){release(warm);warm=null}
  }
  new MutationObserver(nearby).observe(roadLink,{attributeFilter:['href']});
  document.addEventListener('pointerover',e=>{if(e.target.closest?.('a')?.hash===hash)prime()},{passive:true});
  function enter(lang='en',linked=false,fromWindow=false){
    if(visit)return;
    document.dispatchEvent(new Event('ap-gallery-enter'));
    if(!linked){
      history.replaceState(null,'',stop);
      history.pushState({walk:true,lang},'',hash);
    }
    window.APRoad.overlayChanged(false);
    const ta=lang==='ta', reduced=quiet(linked);
    const ac=new AbortController(),signal=ac.signal;
    const turn=window.APRoad.parkVallalar(fromWindow&&!reduced,signal);
    const v=visit={ac};
    const on=(el,type,fn)=>el.addEventListener(type,fn,{signal});
    const view=profile(),title=document.title;
    const touch=matchMedia('(pointer:coarse)').matches;
    const active=()=>visit===v&&!signal.aborted;
    let phase,ready=false,ended=reduced,failed=false,hall,focused=null,previous;
    let inbound,outbound,loadingTimer,fadeTimer,guard,animation=0,cycle=0;
    const setPhase=p=>{phase=p;dialog.dataset.phase=p};
    dialog.innerHTML=`<div class="walk-room"><canvas aria-label="Vallalar 3D gallery" tabindex="0" aria-describedby="walk-help"></canvas><div class="walk-grid" hidden></div></div>
      <header><button data-back><span aria-hidden="true">←</span> Back to M4</button>
        <span class="walk-title">Vallalar <i>Kalpakkam</i></span>
        <button data-skip>Skip glide</button><button data-grid hidden></button>
      </header>
      <div class="walk-note" role="status" hidden>Opening gallery…</div>
      <nav aria-label="Gallery controls" hidden>
        <button aria-label="Walk back" title="Walk back (←)">←</button>
        <div class="walk-guides">
          <span id="walk-help">${touch?'Swipe up to walk':'Scroll or use WASD to walk'} <i>·</i> Drag to look</span>
          <button data-step hidden>Step back</button><button data-photo hidden></button>
        </div>
        <button aria-label="Walk ahead" title="Walk ahead (→)">→</button>
      </nav>
      <button class="walk-photo" aria-label="Close photograph" hidden><img alt=""><span></span><b aria-hidden="true">×</b></button>`;
    let canvas=q('canvas');
    const room=q('.walk-room'),grid=q('.walk-grid'),photo=q('.walk-photo');
    const nav=q('nav'),skip=q('[data-skip]'),mode=q('[data-grid]'),status=q('.walk-note'),backButton=q('[data-back]');
    const frameLink=q('[data-photo]'),retreat=q('[data-step]'),helper=q('#walk-help');
    setPhase('loading');skip.hidden=reduced;
    dialog.showModal();
    document.title='Vallalar gallery — Ananda Priyan';
    const images=sources.map(()=>new Image()),files=sources.map(file=>'vallalar/'+file+'.webp');
    const urls=[];
    const fetchPictures=()=>Promise.all(files.map(async file=>{
      try{
        const r=await fetch(file,{signal,priority:'low'});
        if(r.ok)return await r.blob();
      }catch{}
      return null;
    }));
    const source=i=>urls[i]||files[i];
    signal.addEventListener('abort',()=>urls.forEach(url=>URL.revokeObjectURL(url)),{once:true});
    const items=prints.map(([source,x,y,zoom,en,tamil])=>({image:images[source],en,ta:tamil,title:ta?tamil:en,focus:[x,y],zoom}));
    const applyControls=()=>hall?.setActive(phase==='inside'&&grid.hidden&&photo.hidden&&!document.hidden);
    function select(i){
      if(phase!=='inside'||!photo.hidden)return;
      previous=document.activeElement;
      const item=items[i],img=photo.querySelector('img');
      img.alt=item.title;img.src=source(prints[i][0]);
      photo.querySelector('span').textContent=item.title;
      photo.querySelector('span').lang=lang;
      photo.hidden=false;
      for(const el of [room,q('header'),nav])el.inert=true;
      applyControls();photo.focus({preventScroll:true});
    }
    function closePhoto(){
      if(photo.hidden)return;
      photo.hidden=true;
      for(const el of [room,q('header'),nav])el.inert=false;
      applyControls();previous?.focus({preventScroll:true});
    }
    function focus(i){
      focused=i;
      helper.hidden=i!==null;
      retreat.hidden=frameLink.hidden=i===null;
      frameLink.lang=lang;
      frameLink.textContent=i===null?'':items[i].title+' ↗';
      if(i!==null)frameLink.setAttribute('aria-label','Open full photograph, '+items[i].title);
    }
    function toggle(show){
      if(show&&!grid.childElementCount)buildGrid();
      grid.hidden=!show;canvas.hidden=nav.hidden=show;
      dialog.toggleAttribute('data-photos',show);
      mode.textContent=show?'3D walk':'Photos';
      mode.hidden=!hall;
      if(!show)hall?.resize();
      applyControls();
    }
    // Reuse the exact crop of each wall print in the accessible photo index.
    function buildGrid(){
      for(const [i,item] of items.entries()){
        const tile=document.createElement('button'),crop=document.createElement('span'),img=item.image.cloneNode();
        img.alt='';tile.lang=lang;img.src=source(prints[i][0]);
        const fit=()=>{
          const w=img.naturalWidth,h=img.naturalHeight;
          if(!w||!h)return;
          const scale=Math.max(567/w,763/h)*item.zoom;
          const sw=w*scale/567,sh=h*scale/763;
          img.style.width=100*sw+'%';img.style.height=100*sh+'%';
          img.style.left=-100*Math.max(0,Math.min(sw-1,item.focus[0]*sw-.5))+'%';
          img.style.top=-100*Math.max(0,Math.min(sh-1,item.focus[1]*sh-.5))+'%';
        };
        if(img.complete)fit();else on(img,'load',fit);
        on(img,'error',()=>{tile.disabled=true;tile.textContent=item.title+' · Photo unavailable'});
        crop.append(img);tile.append(crop,item.title);grid.append(tile);on(tile,'click',()=>select(i));
      }
    }
    function showStatus(){
      if(!active()||phase==='leaving'||phase==='inside')return;
      if(phase==='loading'||ended)status.hidden=false;
    }
    // Playback is driven by the decoder. A missing or blocked clip must
    // never strand someone behind the windscreen or inside the gallery.
    function prepareExit(){
      if(reduced||failed||!active()||phase==='leaving')return;
      const next=profile();
      if(outbound?.dataset.view!==next){release(outbound);outbound=film('exit',next)}
    }
    function play(el,backwards,start,first,end){
      const own=++cycle;
      const current=()=>active()&&own===cycle;
      let shown=false;
      const done=ok=>{
        if(!current())return;
        cycle++;clearTimeout(guard);clearTimeout(loadingTimer);el.pause();end(ok);
      };
      const timeout=ms=>{clearTimeout(guard);guard=setTimeout(()=>done(false),ms)};
      const reveal=()=>{
        if(!current()||shown||el.seeking||el.readyState<2)return;
        shown=true;el.style.opacity='1';status.hidden=true;first();
        timeout(backwards?3800:5600);
      };
      on(el,'playing',reveal);
      // A cold mobile request can outlast the film itself. Count stalls
      // from the latest advancing frame and queue the exit during entry.
      let lastTime=-1;
      on(el,'timeupdate',()=>{
        if(!current()||el.paused)return;
        reveal();
        if(shown&&el.currentTime>lastTime){
          lastTime=el.currentTime;timeout(backwards?3800:5600);
          if(!backwards&&!outbound&&lastTime>1.05)prepareExit();
        }
      });
      on(el,'ended',()=>done(true));
      on(el,'error',()=>done(false));
      if(el.error){done(false);return}
      room.before(el);
      if(start>0)el.currentTime=start;
      timeout(backwards?5600:9600);
      if(backwards)loadingTimer=setTimeout(()=>{
        if(current()&&!shown){status.textContent='Returning to M4…';status.hidden=false}
      },700);
      // Give a preloaded first frame one paint after the road has paused.
      const run=()=>{if(current())el.play().catch(()=>done(false))};
      if(el.readyState>=2&&start===0){
        el.style.opacity='1';
        setTimeout(run,82);
      }else run();
    }
    function enterHall(){
      if(!active()||!ready||!ended||phase==='leaving'||phase==='inside')return;
      clearTimeout(loadingTimer);clearTimeout(guard);
      setPhase('inside');status.hidden=skip.hidden=true;
      toggle(!hall);
      room.style.opacity='1';
      if(document.activeElement===skip||document.activeElement===dialog)backButton.focus({preventScroll:true});
      if(inbound){
        fadeTimer=setTimeout(()=>{release(inbound);inbound=null},220);
      }
      if(hall)prepareExit();
    }
    function settle(ok){
      if(!active()||phase==='leaving'||ended)return;
      ended=true;
      if(!ok&&inbound)inbound.pause();
      if(!ready)showStatus();
      enterHall();
    }
    function fallback(){
      if(!active()||phase==='leaving')return;
      failed=true;
      hall?.dispose();hall=null;
      focus(null);ready=true;
      if(phase==='inside')toggle(true);
      else enterHall();
    }
    function finish(){
      if(!active())return;
      cycle++;
      clearTimeout(fadeTimer);clearTimeout(guard);clearTimeout(loadingTimer);
      cancelAnimationFrame(animation);ac.abort();hall?.dispose();
      release(inbound);release(outbound);
      dialog.close();dialog.replaceChildren();visit=null;
      dialog.removeAttribute('data-photos');delete dialog.dataset.phase;
      if(!document.querySelector('#detail[open]'))document.title=title;
      window.APRoad.overlayChanged(document.hidden||!!document.querySelector('dialog[open]'));
      if(location.hash===stop)window.APRoad.parkVallalar();
      else if(location.hash===hash)enter(history.state?.lang,true);
    }
    // Walk back along the current gaze, then pull that view into the same
    // plane in the filmed window. This also works after walking a full lap.
    function returnView(){
      const movie=outbound,data=aperture[movie.dataset.view];
      const w=dialog.clientWidth,h=dialog.clientHeight;
      const zoom=Math.max(w/movie.videoWidth,h/movie.videoHeight);
      const x0=(w-movie.videoWidth*zoom)/2,y0=(h-movie.videoHeight*zoom)/2;
      // The compositor can omit callbacks for movie frames hidden by the
      // 3D room. Keep retracting the camera at display cadence. Resync the
      // aperture to each presented frame when the glass comes into view.
      let sample=0,stamp=0,lead=0;
      function presented(now,metadata){
        if(!active()||metadata.mediaTime>=1.86)return;
        sample=metadata.mediaTime;stamp=now;
        lead=Math.max(0,Math.min(.025,sample-movie.currentTime));
        movie.requestVideoFrameCallback(presented);
      }
      movie.requestVideoFrameCallback?.(presented);
      function mask(now){
        if(!active()||phase!=='leaving')return;
        const t=stamp&&Math.abs(now-stamp)<5?sample:movie.currentTime+lead;
        const k=Math.round(t*60)*4;
        if(k>=data.length-4){room.style.opacity='0';return}
        const x=x0+data[k]*zoom,y=y0+data[k+1]*zoom;
        const farX=x0+data[k+2]*zoom,farY=y0+data[k+3]*zoom;
        const edge=[y,w-farX,h-farY,x].map(a=>Math.max(0,a));
        const scale=Math.min(1,Math.max((farX-x)/w,(farY-y)/h)*1.006);
        const tx=(farX+x-w)/2,ty=(farY+y-h)/2;
        room.style.clipPath='inset('+edge.join('px ')+'px)';
        canvas.style.transform='translate('+tx+'px,'+ty+'px) scale('+scale+')';
        room.style.opacity=String(1-ease((t-1.48)/.33));
        if(t<.63)hall.leave(clamp(t/.60));
        animation=requestAnimationFrame(mask);
      }
      mask(performance.now());
    }
    v.exit=()=>{
      if(!active()||phase==='leaving')return;
      clearTimeout(loadingTimer);clearTimeout(fadeTimer);clearTimeout(guard);
      const inside=phase==='inside',t=inbound?.currentTime||0;
      const live=inside&&hall&&!failed;
      closePhoto();
      setPhase('leaving');cycle++;
      photo.hidden=mode.hidden=nav.hidden=status.hidden=true;
      skip.hidden=false;inbound?.pause();
      if(reduced||document.hidden||(!inside&&t<.18)){finish();return}
      hall?.setActive(false);
      if(live&&!grid.hidden){canvas.hidden=false;grid.hidden=true;hall.resize()}
      if(!inside&&t>2.14&&hall){
        hall.glide(t/3.2);room.style.opacity='1';
      }
      const target=inside?profile():view;
      if(outbound?.dataset.view!==target){release(outbound);outbound=film('exit',target)}
      const start=inside?0:Math.max(0,129/60-t);
      play(outbound,true,start,()=>{
        release(inbound);inbound=null;
        if(live||(!inside&&t>2.14&&hall))returnView();
        else room.style.opacity='0';
      },finish);
    };
    function back(){
      if(phase==='leaving'){finish();return}
      if(history.state?.walk)history.back();
      else{history.replaceState(null,'',stop);v.exit()}
    }
    on(backButton,'click',back);
    on(skip,'click',()=>{
      if(phase==='leaving'){finish();return}
      cycle++;clearTimeout(guard);skip.hidden=true;
      settle(false);
    });
    on(mode,'click',()=>toggle(grid.hidden));
    on(photo,'click',closePhoto);
    on(nav.firstElementChild,'click',()=>{pointOutFrames();hall?.step(-1)});
    on(nav.lastElementChild,'click',()=>{pointOutFrames();hall?.step(1)});
    on(retreat,'click',()=>{hall?.reset();canvas.focus({preventScroll:true})});
    on(frameLink,'click',()=>{if(focused!==null)select(focused)});
    on(dialog,'cancel',e=>{
      e.preventDefault();
      if(!photo.hidden)closePhoto();
      else if(focused!==null&&grid.hidden)hall?.reset();
      else back();
    });
    on(dialog,'keydown',e=>{
      if(!grid.hidden||!photo.hidden||phase!=='inside'||e.altKey||e.metaKey||e.ctrlKey)return;
      const key=e.key.toLowerCase();
      if(/^[wasd]$/.test(key))hall.key(key,true);
      else if(key==='home')hall.home();
      else if(key==='arrowleft'||key==='arrowdown')hall.step(-1);
      else if(key==='arrowright'||key==='arrowup')hall.step(1);
      else if(e.target===canvas&&(key==='enter'||key===' ')){
        if(focused!==null)select(focused);else toggle(true);
      }else return;
      pointOutFrames();e.preventDefault();e.stopPropagation();
    });
    on(window,'keyup',e=>hall?.key(e.key.toLowerCase(),false));
    on(window,'blur',()=>hall?.setActive(false));
    on(window,'focus',applyControls);
    on(document,'visibilitychange',applyControls);
    on(window,'resize',()=>{
      if(!canvas.hidden&&phase!=='leaving')hall?.resize();
      if(phase==='inside'&&outbound&&outbound.dataset.view!==profile()){
        release(outbound);outbound=film('exit',profile());
      }
    });
    loadingTimer=setTimeout(showStatus,turn?1140:660);
    if(!reduced){
      if(warm?.dataset.view!==view){release(warm);warm=null}
      inbound=warm||film('enter',view);warm=null;
      const begin=()=>{
        if(active()&&!ended&&phase==='loading'){
          play(inbound,false,0,()=>{status.hidden=true;setPhase('entering')},settle);
        }
      };
      if(turn)turn.then(begin);else begin();
    }
    const deadline=setTimeout(()=>{if(active()&&!ready)fallback()},12000);
    signal.addEventListener('abort',()=>clearTimeout(deadline),{once:true});
    // Send the three compressed images to be decoded by the worker,
    // never one per frame. Abort and replace a transferred canvas if a
    // browser advertises OffscreenCanvas but lacks a worker WebGL2 context.
    const dimensions=()=>({width:canvas.clientWidth,height:canvas.clientHeight,dpr:devicePixelRatio});
    const moveCursor=cursor=>{if(active())canvas.style.cursor=cursor};
    async function threaded(bitstreams){
      const worker=new Worker('vallalar/hall.js',{type:'module',name:'Vallalar'});
      let closed=false;
      const dispose=()=>{if(!closed){closed=true;worker.terminate()}};
      signal.addEventListener('abort',dispose,{once:true});
      const bridge={dispose};
      const send=(op,...args)=>{if(!closed)worker.postMessage({op,args})};
      for(const name of ['glide','leave','step','reset','home','key','setActive','input']){
        bridge[name]=(...args)=>send(name,...args);
      }
      bridge.resize=()=>send('resize',dimensions());
      return new Promise((resolve,reject)=>{
        let expire=setTimeout(lost,10500);
        const stop=()=>{clearTimeout(expire);dispose()};
        function lost(){
          if(closed)return;
          stop();reject();
          if(active()&&hall===bridge)fallback();
        }
        signal.addEventListener('abort',()=>{clearTimeout(expire);reject()},{once:true});
        worker.onerror=e=>{e.preventDefault();lost()};
        worker.onmessage=({data})=>{
          if(!active()||closed)return;
          if(data.type==='ready'){clearTimeout(expire);resolve(bridge)}
          else if(data.type==='focus')focus(data.id);
          else if(data.type==='select')select(data.id);
          else if(data.type==='cursor')moveCursor(data.cursor);
          else if(data.type==='lost')lost();
        };
        bitstreams.then(blobs=>{
          if(closed)return;
          if(!blobs.every(Boolean)){lost();return}
          clearTimeout(expire);expire=setTimeout(lost,5400);
          try{
            const offscreen=canvas.transferControlToOffscreen();
            const payload=items.map(({image,...it},i)=>({...it,source:prints[i][0]}));
            worker.postMessage({op:'init',canvas:offscreen,items:payload,blobs,reduced,dimensions:dimensions()},[offscreen]);
          }catch{lost()}
        },lost);
      });
    }
    let guided=false;
    function pointOutFrames(){
      if(guided||focused!==null||phase!=='inside'||!grid.hidden)return;
      guided=true;
      const text=Array.from(helper.childNodes);
      helper.textContent='Tap a frame to step closer';
      const timer=setTimeout(()=>{if(active())helper.replaceChildren(...text)},4300);
      signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
    }
    function bindInput(){
      const send=(type,e)=>{
        if(phase!=='inside'||!grid.hidden||!photo.hidden||!hall)return;
        if(!guided&&type==='pointermove'&&e.buttons===1)pointOutFrames();
        const bounds=canvas.getBoundingClientRect();
        hall.input(type,{
          clientX:e.clientX-bounds.left,clientY:e.clientY-bounds.top,button:e.button,
          pointerId:e.pointerId,pointerType:e.pointerType,isPrimary:e.isPrimary,
          deltaX:e.deltaX,deltaY:e.deltaY,deltaMode:e.deltaMode
        });
      };
      on(canvas,'wheel',e=>{
        if(e.ctrlKey||phase!=='inside')return;
        pointOutFrames();e.preventDefault();send('wheel',e);
      });
      on(canvas,'pointerdown',e=>{
        if(e.isPrimary&&e.button===0)canvas.setPointerCapture(e.pointerId);
        send('pointerdown',e);
      });
      for(const type of ['pointermove','pointerup','lostpointercapture'])on(canvas,type,e=>send(type,e));
      on(canvas,'webglcontextlost',fallback);
    }
    async function startRoom(){
      // Put the camera request first. Then start the renderer alongside
      // the images, so a slow print never blocks the worker download.
      if(turn)await turn;
      if(!reduced)await new Promise(resolve=>setTimeout(resolve,140));
      if(!active()||phase==='leaving'||failed)return;
      const bitstreams=Promise.resolve().then(fetchPictures);
      let engine;
      if(window.Worker&&window.OffscreenCanvas&&window.createImageBitmap&&canvas.transferControlToOffscreen){
        try{engine=await threaded(bitstreams)}
        catch{
          if(!active()||phase==='leaving'||failed)return;
          const replacement=canvas.cloneNode(false);
          canvas.replaceWith(replacement);canvas=replacement;
        }
      }
      const blobs=await bitstreams;
      if(!active()||phase==='leaving'||failed){engine?.dispose();return}
      blobs.forEach((blob,i)=>{if(blob)urls[i]=URL.createObjectURL(blob)});
      if(!engine){
        const [mod]=await Promise.all([import('./vallalar/hall.js'),...images.map((img,i)=>{
          img.src=source(i);return img.decode();
        })]);
        if(!active()||phase==='leaving'||failed)return;
        engine=mod.createPassage(canvas,items,{onFocus:focus,onSelect:select,onCursor:moveCursor,reduced});
        try{await engine.prepare()}catch(error){engine.dispose();throw error}
      }
      if(!active()||phase==='leaving'||failed){engine.dispose();return}
      hall=engine;
      bindInput();ready=true;
      enterHall();
    }
    startRoom().catch(fallback).finally(()=>clearTimeout(deadline));
  }
  document.addEventListener('click',e=>{
    const a=e.target.closest?.('a');
    if(a?.hash!==hash||e.button||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
    e.preventDefault();e.stopPropagation();enter(a.dataset.lang,false,!!a.closest('.gallery-stage'));
  },true);
  function sync(){
    if(location.hash===hash)enter(history.state?.lang,true);
    else visit?.exit();
  }
  addEventListener('popstate',sync);addEventListener('hashchange',sync);
  if(location.hash===hash)requestAnimationFrame(sync);
})();
