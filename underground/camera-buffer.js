// A short window of decoded frames for the scroll camera. Keep the native
// player for unsupported codecs and devices with little memory.
(() => {
  'use strict';
  const fps = 60;
  window.addEventListener('ap-camera-warm',()=>{window.apDecodersReady=true;},{once:true});
  const keySpacing = 10;

  // Only accept this site's fast-start, single-track, constant-rate AVC takes.
  // Validate the sync samples, presentation offsets, and contiguous payload.
  // A different export simply uses the browser's normal MP4 player.
  function readTake(data, count) {
    const view = new DataView(data);
    const word = n => view.getUint32(n);
    const head = new TextDecoder('latin1').decode(new Uint8Array(data,0,Math.min(16384,data.byteLength)));
    const check = ok => { if (!ok) throw Error('Different camera export'); };
    const avc = head.indexOf('avcC'), sizes = head.indexOf('stsz'), times = head.indexOf('stts');
    const shifts = head.indexOf('ctts'), sync = head.indexOf('stss'), chunk = head.indexOf('stco');
    let pos = head.indexOf('mdat') + 4;
    check(avc > 4 && sizes > 4 && sync > 4 && times > 4 && chunk > 4 &&
      pos > 8 && pos === word(chunk+12) && word(times+8) === 1 &&
      word(times+12) === count && word(sizes+8) === 0 && word(sizes+12) === count &&
      word(sync+8) === Math.ceil(count/keySpacing));
    for (let i=0; i<count; i+=keySpacing) check(word(sync+12+i/keySpacing*4) === i+1);
    const description = new Uint8Array(data,avc+4,word(avc-4)-8);
    const codec = 'avc1.' + Array.from(description.subarray(1,4),n=>n.toString(16).padStart(2,'0')).join('');
    const offsets = new Int32Array(count);
    if (shifts > 0) {
      const tick = word(times+16), base = word(shifts+16), runs = word(shifts+8);
      check(runs > 0 && runs <= count && word(shifts+4) === 0);
      let used = 0;
      for (let i=0; i<runs; i++) {
        const n = word(shifts+12+i*8), delay = (word(shifts+16+i*8)-base)/tick;
        check(Number.isInteger(delay) && used+n <= count);
        offsets.fill(delay,used,used+n);
        used += n;
      }
      check(used === count);
    }
    const frames = [];
    for (let i=0; i<count; i++) {
      const n = word(sizes+16+i*4);
      const timestamp = Math.round((i+offsets[i])*1e6/fps);
      frames.push({type:i%keySpacing ? 'delta' : 'key',timestamp,
        duration:16667,data:new Uint8Array(data,pos,n)});
      pos += n;
    }
    check(pos === data.byteLength);
    return {frames,reorder:shifts > 0 ? 3 : 0,config:{codec,description,optimizeForLatency:true}};
  }

  window.createTakeWindow = function createTakeWindow(video,url,count,schedule,failed,startFrame=0,staged) {
    if (!window.isSecureContext ||
        !window.VideoDecoder || !window.EncodedVideoChunk || !window.VideoFrame ||
        (navigator.deviceMemory && navigator.deviceMemory < 4)) return null;
    const flat = document.createElement('canvas');
    let canvas = flat, motion, lastPosition = -1, presented = -1;
    canvas.setAttribute('aria-hidden','true');
    canvas.className = count === 181 ? 'departure-buffer' : 'road-buffer';
    const hold = new Map();
    // Neighbouring keyframe groups can decode independently. One decoder
    // can refill while the other still holds the pictures we just passed.
    const lanes = [null,null];
    let index, context;
    const transfer = new AbortController();
    let lower = 0, received = 0, waitingFor = 0, readWatch = 0;
    let last = -1, target = Math.max(0,Math.min(count-1,Math.round(startFrame))), active = false, dead = false;
    let boundary = 3, lastStep = 0, readyToDecode=false;
    let watch = 0, startWatch = 0, idle = 0, missed = 0;

    function suspend() {
      clearTimeout(idle);
      clearTimeout(watch);
      idle = watch = 0;
      for (const lane of lanes) if (lane && lane.decoder.state!=='closed') lane.decoder.close();
      lanes.fill(null);
      for (const frame of hold.values()) frame.close();
      hold.clear();
      motion?.rest();
    }
    function release() {
      if (dead) return;
      dead = true;
      transfer.abort();
      clearTimeout(readWatch);
      clearTimeout(startWatch);
      suspend();
      motion?.close();
      canvas.remove();
      canvas.width = 1;
      index = context = null;
    }
    function stageNext() {
      if (dead || !staged) return;
      const ready=staged;
      staged=null;
      ready();
    }
    function fallback() {
      stageNext();
      if (dead) return;
      // If decoding fails after download, let the media element use those
      // exact bytes instead of starting another series of range requests.
      const bytes = index?.frames[0].data.buffer;
      const complete = bytes && !lower && received === bytes.byteLength ? bytes : null;
      release();
      failed(complete);
      schedule();
    }
    function changeSurface(next) {
      if (next === canvas) return;
      next.hidden = canvas.hidden;
      next.style.cssText = canvas.style.cssText;
      if (canvas.isConnected) canvas.replaceWith(next);
      canvas = next;
    }
    function noMotion() {
      if (!motion || dead) return;
      const frame=hold.get(last);
      if(frame)context.drawImage(frame,0,0);
      changeSurface(flat);
      motion.close();
      motion = null;
      presented = frame ? last : -1;
      schedule();
    }
    function draw(k,position=k) {
      const frame=hold.get(k);
      if(!frame)return;
      // A neighbour might still be decoding. Always show the closest real
      // exposure immediately and refine it only when the pair is ready.
      const lo=Math.floor(position), hi=lo+1;
      // A fast flick travels several complete exposures per refresh. Spend
      // one texture import on the exact camera frame in that case.
      const pair=motion && Math.abs(position-presented)<1.85 && position!==lo && hold.has(lo) && hold.has(hi);
      const at=pair?position:k;
      if (presented===at) return;
      if (motion) {
        try {
          if(pair)motion.draw(hold.get(lo),hold.get(hi),lo,position-lo);
          else motion.draw(frame,frame,0,0);
          changeSurface(motion.canvas);
        } catch { noMotion(); }
      }
      if(!motion)context.drawImage(frame,0,0);
      last = k;
      presented = motion ? at : k;
    }
    function retain(frame,lane) {
      const k = Math.round(frame.timestamp*fps/1e6);
      const group = Math.floor(k/keySpacing);
      // Packets that drain reordered frames from this group can produce
      // pictures belonging to the other decoder. Never retain them here.
      if (dead || hold.has(k) || lane.group!==group || lanes[group%2]!==lane) {
        frame.close();
        return;
      }
      hold.set(k,frame);
      if (last<0 && k===target) {
        try {
          canvas.width = frame.displayWidth;
          canvas.height = frame.displayHeight;
          context = canvas.getContext('2d',{alpha:false});
          if (!context) return fallback();
          draw(k);
          // The first parked picture does not wait on graphics setup.
          window.createCameraMotion?.(url,flat,count,transfer.signal,noMotion)
            .then(renderer=>{
              if(dead)renderer?.close();
              else if(renderer){
                motion=renderer;
                // Compile the first render pass on the parked frame while
                // the preceding shot still covers it. Preserve a moving lens.
                if (last===target && hold.has(last)) {
                  const pose=presented;
                  presented=-1;
                  draw(last,pose);
                }
              }
            }).catch(()=>{});
          clearTimeout(startWatch);
          schedule();
        } catch { fallback(); }
        return;
      }
      if ((presented<0 && k===target) || (motion && presented!==lastPosition && Math.abs(k-lastPosition)<1)) schedule();
      if (last!==target && (k===target || (last<target ? k>last && k<target : k<last && k>target))) schedule();
    }
    function open(i) {
      const lane = lanes[i] = {next:-1,group:-1};
      lane.decoder = new VideoDecoder({
        output:frame=>retain(frame,lane),
        error:()=>{ if (lane===lanes[i]) fallback(); }
      });
      lane.decoder.ondequeue=()=>{
        if (lane.pending && lanes[i]===lane && lane.decoder.decodeQueueSize<=3) {
          lane.pending = false;
          schedule();
        }
      };
      lane.decoder.configure(index.config);
      return lane;
    }
    function queue(group) {
      const i = group%2;
      // Decode just beyond the group to drain the last B-frames. Flushing
      // the decoder at every keyframe blocks delivery on some hardware.
      const begin = group*keySpacing, end = Math.min(count,begin+keySpacing+index.reorder);
      const lane = lanes[i] || open(i);
      const decoder = lane.decoder;
      if (group!==lane.group) {
        // Keep a useful picture in flight on slower decoders. Reconfiguring
        // the hardware every time the hand crosses a keyframe can starve
        // both lanes indefinitely. Coalesce requests until this lane drains.
        if (decoder.decodeQueueSize>3) {
          lane.pending=true;
          return;
        }
        lane.pending=false;
        for (const [k,picture] of hold) {
          if (Math.floor(k/keySpacing)!==lane.group) continue;
          picture.close();
          hold.delete(k);
        }
        lane.group = group;
        lane.next = begin;
      }
      if (lane.next===end) return;
      while (lane.next<end) {
        const frame = index.frames[lane.next];
        const need = frame.data.byteOffset + frame.data.byteLength;
        if (frame.data.byteOffset<lower || need>received) {
          waitingFor = waitingFor ? Math.min(waitingFor,need) : need;
          return;
        }
        decoder.decode(new EncodedVideoChunk(frame));
        lane.next++;
        if (last<0 && !startWatch && group===Math.floor(target/keySpacing) &&
            lane.next>=Math.min(count,target+1+index.reorder)) startWatch=setTimeout(fallback,2000);
      }
      if (index.reorder && end===count) decoder.flush().catch(()=>{ if (lane===lanes[i] && lane.group===group) fallback(); });
    }
    function pump() {
      if (!readyToDecode || dead) return;
      const group = Math.floor(target/keySpacing);
      queue(group);
      // Warm both sides of the first boundary before the initial swipe.
      // Keep the previous group when creeping or backing up at a gate.
      const previous = group>0 && target%keySpacing < boundary;
      const adjacent = group + (previous ? -1 : 1);
      if (adjacent>=0 && adjacent*keySpacing<count) queue(adjacent);
    }
    function watchProgress() {
      const painted = last, aimed = target;
      watch = setTimeout(()=>{
        watch=0;
        if (dead || last===target || document.hidden || waitingFor) return;
        // A decoder waking after a long stop can take more than one check.
        // Never tear it down while the picture is still catching up.
        if (last!==painted || target!==aimed) missed=0;
        else if (++missed>3) return fallback();
        else if (missed===2) suspend();
        schedule();
      },120);
    }
    function seek(wanted,position=wanted) {
      if (dead || last<0) return null;
      try {
        if (!active) {
          active = true;
          video.after(canvas);
        }
        if (idle) { clearTimeout(idle); idle=0; }
        if (wanted!==target) {
          const step = wanted - target;
          // Once a gesture is moving more than one frame per tick, queue
          // the group in front immediately. Reverse the lead on a back-swipe.
          if (Math.abs(step)>1) boundary = step<0 ? keySpacing : 0;
          else if (step*lastStep<=0 || Math.abs(lastStep)===1) boundary=step<0 ? 7 : 3;
          lastStep=step;
        }
        target = wanted;
        lastPosition = position;
        let nearest = last;
        if (hold.has(target)) nearest=target;
        else for (const k of hold.keys()) {
          if (target>=nearest ? k>nearest && k<=target : k<nearest && k>=target) nearest=k;
        }
        if (presented<0 || nearest!==last || (motion && position!==presented)) {
          draw(nearest,nearest===target ? position : nearest);
        }
        pump();
        if (last===target) { clearTimeout(watch); watch=0; missed=0; }
        else if (!watch && !waitingFor) watchProgress();
        return last;
      } catch { fallback(); return null; }
    }
    async function prepare(data,table) {
      index = table || readTake(data,count);
      const support = await VideoDecoder.isConfigSupported(index.config);
      if (dead) return;
      if (!support.supported) return fallback();
      function warm(){
        readyToDecode=true;
        try { pump(); } catch { fallback(); }
      }
      if (document.getElementById('drive')?.dataset.phase==='eyes' && !window.apDecodersReady) {
        window.addEventListener('ap-camera-warm',warm,{once:true,signal});
      } else warm();
    }
    // Start decoding as soon as the fast-start MP4 header and the first
    // samples arrive. The same bytes remain available for reverse scrubbing.
    // Watch *inactivity*, not the total time it takes to download the film.
    function armReadWatch() {
      clearTimeout(readWatch);
      readWatch = setTimeout(fallback,8500);
    }
    const headerSize=16384;
    const maxSize=32*1024*1024;
    const signal=transfer.signal;
    // On a direct Vallalar visit, download the native parked group at full
    // resolution. Hold the rest of the road while the gallery owns the view.
    const parked=count===885&&startFrame>0&&
      (location.hash==='#stop-community'||location.hash==='#vallalar-gallery');
    let moved=false, continueRoad;
    const range=(a,b,priority)=>fetch(url,{signal,priority,headers:{Range:'bytes='+a+'-'+b}});
    function resume() {
      waitingFor=0;
      if (lanes.some(Boolean)) pump();
      schedule();
    }
    // Only expose uninterrupted, verified bytes to the decoder. Foreground
    // playback can move forward as chunks land. A preceding range joins the
    // cache once it reaches the already-loaded keyframe at its right edge.
    async function fill(response,bytes,from,to,back=false) {
      let pos=from;
      const reader=response.body.getReader();
      while (!dead) {
        const {done,value}=await reader.read();
        if (done || dead) break;
        if (pos+value.byteLength>to) throw Error('Camera range overrun');
        bytes.set(value,pos);
        pos+=value.byteLength;
        armReadWatch();
        if (back) continue;
        received=pos;
        if (staged && pos>=.78*to) stageNext();
        if (!index && received>=headerSize) await prepare(bytes.buffer);
        else if (waitingFor && received>=waitingFor && waitingFor>lower) resume();
      }
      if (dead) return;
      if (pos!==to) throw Error('Truncated camera range');
      if (back) { lower=from===headerSize ? 0 : from; resume(); }
    }
    async function portion(bytes,from,to,back=false,priority='low') {
      if (dead || to<=from) return;
      const res=await range(from,to-1,priority);
      if (res.status!==206 || res.headers.get('content-range')!=='bytes '+from+'-'+(to-1)+'/'+bytes.length ||
          res.headers.has('content-encoding')) throw Error('Invalid camera range');
      return fill(res,bytes,from,to,back);
    }
    async function atProject(response) {
      const meta=response.headers.get('content-range')?.match(/^bytes 0-16383\/(\d+)$/);
      const size=Number(meta?.[1]);
      if (!Number.isInteger(size) || size<=headerSize || size>maxSize ||
          response.headers.has('content-encoding')) return fallback();
      const header=await response.arrayBuffer();
      if (dead) return;
      if (header.byteLength!==headerSize) return fallback();
      const bytes=new Uint8Array(size);
      bytes.set(new Uint8Array(header));
      const group=Math.floor(target/keySpacing)*keySpacing;
      // The requested shot, ten frames behind it and the next three groups
      // get the wire first. No garage frame is painted on a direct link.
      const table=readTake(bytes.buffer,count);
      const offset=n=>n>=count ? size : table.frames[n].data.byteOffset;
      const begin=offset(group-keySpacing);
      const end=offset(group+4*keySpacing);
      if (begin<headerSize) return fallback();
      lower=received=begin;
      await prepare(bytes.buffer,table);
      await portion(bytes,begin,end,false,'high');
      if (dead) return;
      if(parked&&!moved){
        clearTimeout(readWatch);
        await new Promise(resolve=>{
          continueRoad=resolve;
          signal.addEventListener('abort',resolve,{once:true});
        });
        signal.removeEventListener('abort',continueRoad);
        continueRoad=null;
        if(dead)return;
        armReadWatch();
      }
      async function earlier() {
        // Give a short reverse gesture its nearest keyframes before
        // fetching the rest of the approach. Each byte is requested once.
        const previous=group>=10*keySpacing ? offset(group-9*keySpacing) : headerSize;
        await portion(bytes,previous,begin,true);
        await portion(bytes,headerSize,previous,true);
      }
      await Promise.all([portion(bytes,end,size), earlier()]);
      if (!dead && (received!==size || lower)) return fallback();
      clearTimeout(readWatch);
    }
    let download;
    // Transfer the stream, not an entire buffered film. The first swipe can
    // still start while the worker is fetching the rest of the same file.
    async function fullTake() {
      const local = String(url).match(/(?:^|\/)garage\/art\/((?:departure|road)-(?:wide|tall)\.mp4)$/);
      if (local && window.Worker && window.ReadableStream) {
        const stream = await new Promise(resolve => {
          function finish(data) {
            signal.removeEventListener('abort',abort);
            clearTimeout(timer);
            resolve(data);
          }
          const abort = () => finish(null);
          const timer = setTimeout(abort,3200);
          signal.addEventListener('abort',abort,{once:true});
          try {
            download = new Worker('camera-feed.js');
            download.onmessage = event => finish(event.data);
            download.onmessageerror = abort;
            download.onerror = event => { event.preventDefault(); abort(); };
            download.postMessage(local[1]);
          } catch { abort(); }
        });
        if (stream) return new Response(stream.body,stream);
        download?.terminate();
        download = null;
      }
      return fetch(url,{signal,priority:count===181?'high':'low'});
    }
    async function init() {
      armReadWatch();
      const direct=target>=keySpacing*3;
      const response=direct ? await range(0,headerSize-1,'high') : await fullTake();
      if (dead) return;
      if (direct && response.status===206) return atProject(response);
      // Hosts without byte ranges can return 200 with the whole movie.
      if (response.status!==200) return fallback();
      const size=Number(response.headers.get('content-length'));
      if (!response.body?.getReader || !Number.isInteger(size) || size<headerSize ||
          size>maxSize || response.headers.has('content-encoding')) {
        if (size>maxSize) return fallback();
        const data=await response.arrayBuffer();
        clearTimeout(readWatch);
        if (dead) return;
        received=data.byteLength;
        stageNext();
        return prepare(data);
      }
      await fill(response,new Uint8Array(size),0,size);
      clearTimeout(readWatch);
    }
    function available(k) {
      // React even when the first swipe falls outside the buffered group.
      if(parked&&!moved&&Math.abs(k-startFrame)>1){
        moved=true;
        continueRoad?.();
      }
      if (!index || dead || last<0) return false;
      const begin=index.frames[Math.floor(k/keySpacing)*keySpacing].data.byteOffset;
      const sample=index.frames[Math.min(count-1,k+index.reorder)].data;
      const need=sample.byteOffset+sample.byteLength;
      if (begin>=lower && received>=need) return true;
      waitingFor=need;
      return false;
    }
    // Leave only the last canvas frame and compressed take while the camera
    // is offscreen. A reverse gesture can resume at the nearest sync sample.
    function rest() {
      if (lanes.some(Boolean) && last>=0 && !idle) idle=setTimeout(suspend,1200);
    }
    signal.addEventListener('abort',()=>download?.terminate(),{once:true});
    init().catch(fallback).finally(()=>{ download?.terminate(); download=null; });
    return {seek,available,release,rest,get canvas(){return canvas;},get displayed(){return presented;},ready:()=>!dead && last>=0};
  };
})();
