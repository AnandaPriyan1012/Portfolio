// A short window of decoded frames for the scroll camera. Keep the native
// player for unsupported codecs and devices with little memory.
(() => {
  'use strict';
  const fps = 60;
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

  window.createTakeWindow = function createTakeWindow(video,url,count,schedule,failed) {
    if (!window.isSecureContext ||
        !window.VideoDecoder || !window.EncodedVideoChunk || !window.VideoFrame ||
        (navigator.deviceMemory && navigator.deviceMemory < 4)) return null;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    canvas.className = count === 181 ? 'departure-buffer' : 'road-buffer';
    const hold = new Map(), pending = new Set();
    let decoder, index, context;
    const transfer = new AbortController();
    let received = 0, waitingFor = 0, readWatch = 0;
    let last = -1, target = 0, next = 0, reverse = false, active = false, dead = false;
    let watch = 0, startWatch = 0, idle = 0, missed = 0;

    function suspend() {
      clearTimeout(idle);
      clearTimeout(watch);
      idle = watch = 0;
      if (decoder && decoder.state !== 'closed') decoder.close();
      decoder = null;
      for (const frame of hold.values()) frame.close();
      hold.clear();
      pending.clear();
    }
    function release() {
      if (dead) return;
      dead = true;
      transfer.abort();
      clearTimeout(readWatch);
      clearTimeout(startWatch);
      suspend();
      canvas.remove();
      canvas.width = 1;
      index = context = null;
    }
    function fallback() {
      if (dead) return;
      // If decoding fails after download, let the media element use those
      // exact bytes instead of starting another series of range requests.
      const bytes = index?.frames[0].data.buffer;
      const complete = bytes && received === bytes.byteLength ? bytes : null;
      release();
      failed(complete);
      schedule();
    }
    function draw(k) {
      const frame = hold.get(k);
      context.drawImage(frame,0,0);
      hold.delete(k);
      frame.close();
      last = k;
    }
    function retain(frame) {
      const k = Math.round(frame.timestamp*fps/1e6);
      pending.delete(k);
      if (dead || hold.has(k) || k===last || Math.abs(k-target)>12) {
        frame.close();
        return;
      }
      hold.set(k,frame);
      // Retaining the whole drive would exhaust the phone's decoder surfaces.
      // Favour upcoming frames, with room for a short change of direction.
      if (hold.size>8) {
        const center = target+(reverse ? -3 : 3);
        let worst = -1, gap = -1;
        for (const key of hold.keys()) {
          const d = Math.abs(key-center);
          if (d>gap) { worst=key; gap=d; }
        }
        hold.get(worst).close();
        hold.delete(worst);
      }
      if (last<0 && k===0) {
        try {
          canvas.width = frame.displayWidth;
          canvas.height = frame.displayHeight;
          context = canvas.getContext('2d',{alpha:false});
          if (!context) return fallback();
          draw(0);
          clearTimeout(startWatch);
          schedule();
        } catch { fallback(); }
        return;
      }
      if (k===target || (last<target ? k>last && k<target : k<last && k>target)) schedule();
    }
    function open() {
      const current = decoder = new VideoDecoder({
        output:retain,
        error:() => { if (current===decoder) fallback(); }
      });
      current.configure(index.config);
      next = Math.floor(target/keySpacing)*keySpacing;
    }
    function pump() {
      if (!decoder) open();
      if (decoder.decodeQueueSize>12) return;
      // Leave room for a frame behind the lens. Decoding eight full frames
      // ahead on the departure film used to evict the last one before use.
      const {reorder} = index;
      let through = Math.min(count-1,target+(reorder ? 8 : 6));
      if (reverse) {
        // AVC only decodes forward. Start the previous group while its
        // last few images can still be covered by frames already in hand.
        let missing = target;
        const floor = Math.max(0,target-3);
        while (missing >= floor && (missing === last || hold.has(missing) || pending.has(missing))) missing--;
        if (missing < floor) return;
        next = Math.floor(Math.max(0,target-6)/keySpacing)*keySpacing;
        through = Math.min(count-1,missing+reorder);
      } else if (target>=next+keySpacing || (target<next-1 && !hold.has(target) &&
          !pending.has(target) && target!==last)) {
        next = Math.floor(target/keySpacing)*keySpacing;
      }
      if (next>through) return;
      while (next<=through) {
        const frame = index.frames[next];
        // The sample table is loaded first. Never submit an incomplete
        // packet just because we have space reserved for it.
        const end = frame.data.byteOffset + frame.data.byteLength;
        if (end > received) {
          waitingFor = end;
          break;
        }
        next++;
        pending.add(Math.round(frame.timestamp*fps/1e6));
        decoder.decode(new EncodedVideoChunk(frame));
        if (last < 0 && !startWatch) startWatch = setTimeout(fallback,2000);
      }
      if (next===count) {
        const current = decoder;
        current.flush().catch(()=>{ if (current===decoder) fallback(); });
      }
    }
    function seek(wanted) {
      if (dead || last<0) return null;
      try {
        if (!active) {
          active = true;
          video.after(canvas);
        }
        if (idle) { clearTimeout(idle); idle=0; }
        if (wanted!==target) reverse = wanted<target;
        target = wanted;
        let nearest = last;
        if (hold.has(target)) nearest=target;
        else for (const k of hold.keys()) {
          if (target>=nearest ? k>nearest && k<=target : k<nearest && k>=target) nearest=k;
        }
        if (nearest!==last) draw(nearest);
        pump();
        if (last===target) { clearTimeout(watch); watch=0; missed=0; }
        else if (!watch && !waitingFor) watch=setTimeout(()=>{
          watch=0;
          if (dead || last===target || document.hidden || waitingFor) return;
          if (++missed>2) return fallback();
          next=Math.floor(target/keySpacing)*keySpacing;
          schedule();
        },100);
        return last;
      } catch { fallback(); return null; }
    }
    async function prepare(data) {
      index = readTake(data,count);
      const support = await VideoDecoder.isConfigSupported(index.config);
      if (dead) return;
      if (!support.supported) return fallback();
      pump();
    }
    // Start decoding as soon as the fast-start MP4 header and the first
    // samples arrive. The same bytes remain available for reverse scrubbing.
    // Watch *inactivity*, not the total time it takes to download the film.
    function armReadWatch() {
      clearTimeout(readWatch);
      readWatch = setTimeout(fallback,8500);
    }
    async function init() {
      armReadWatch();
      const response = await fetch(url,{signal:transfer.signal,priority:count===181?'high':'low'});
      if (dead || response.status !== 200) return fallback();
      const size = Number(response.headers.get('content-length'));
      if (!response.body?.getReader || !Number.isInteger(size) || size<16384 ||
          size>32*1024*1024 || response.headers.has('content-encoding')) {
        const data = await response.arrayBuffer();
        clearTimeout(readWatch);
        if (dead) return;
        received = data.byteLength;
        return prepare(data);
      }
      const reader = response.body.getReader();
      const bytes = new Uint8Array(size);
      while (!dead) {
        const {done,value} = await reader.read();
        if (done || dead) break;
        bytes.set(value,received);
        received += value.byteLength;
        armReadWatch();
        if (!index && received >= 16384) await prepare(bytes.buffer);
        else if (waitingFor && received >= waitingFor) {
          waitingFor = 0;
          if (decoder) pump();
          schedule();
        }
      }
      clearTimeout(readWatch);
      if (!dead && received !== size) fallback();
    }
    function available(k) {
      if (!index || dead || last<0) return false;
      const sample = index.frames[Math.min(count-1,k+index.reorder)].data;
      const need = sample.byteOffset+sample.byteLength;
      if (received>=need) return true;
      waitingFor = need;
      return false;
    }
    // Leave only the last canvas frame and compressed take while the camera
    // is offscreen. A reverse gesture can resume at the nearest sync sample.
    function rest() {
      if (decoder && last>=0 && !idle) idle=setTimeout(suspend,1200);
    }
    init().catch(fallback);
    return {seek,available,release,rest,canvas,ready:()=>!dead && last>=0};
  };
})();
