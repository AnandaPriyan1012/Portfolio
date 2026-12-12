// A photographed pass of the native camera, with a live projector. The alpha
// plates come from the same render, so the chairs, door and M4 can cross the film.
(() => {
  'use strict';
  const media = new URL('garage/art/', document.currentScript.src);
  const last = 64, fps = 24;
  window.createCinemaSeatFilm = function createCinemaSeatFilm(host, projector) {
    const room = document.createElement('div');
    const photograph = document.createElement('div');
    const clip = document.createElement('video');
    const surface = document.createElement('div');
    const wall = projector.parentNode;
    const spill = document.createElement('div');
    spill.className = 'cinema-spill';
    surface.className = 'cinema-projection';
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText += ';position:absolute;inset:0;overflow:hidden;pointer-events:none;visibility:hidden;';
    room.style.cssText = 'display:none;position:absolute;left:50%;top:50%;overflow:hidden;transform-origin:center;';
    clip.style.cssText = photograph.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
    photograph.style.backgroundSize = '300% 300%';
    photograph.style.backgroundRepeat = 'no-repeat';
    surface.style.cssText = 'position:absolute;left:0;top:0;width:960px;height:540px;transform-origin:0 0;mask-size:900% 800%;mask-repeat:no-repeat;';
    clip.playsInline = true;
    clip.muted = true;
    clip.disablePictureInPicture = true;
    clip.disableRemotePlayback = true;
    clip.tabIndex = -1;
    room.append(photograph, clip, spill, surface);
    host.append(room);

    let profile, width, height, matrices, sheet, stencil, ticket=0;
    let active=false, destroyed=false, wanted=0, decoded=-1, seen=-1;
    let skipFilm=false, failed=false, loading, updating=false;
    let direction=0, travelSign=0, alignRun=false, pendingPlay=false, denied=false, clipRequest=0;
    let w=0, h=0, mask, lastLight=-1;
    function admit() {
      if (projector.parentNode !== surface) surface.append(projector);
      lastLight=-1;
    }
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const saveData = () => navigator.connection?.saveData || matchMedia('(prefers-reduced-data: reduce)').matches;
    const url = name => new URL(name + '-' + profile, media).href;
    const capture = () => host.clientWidth / Math.max(1,host.clientHeight) < .87 ? 'tall' : 'wide';
    function clearVideo() {
      decoded = -1;
      stopRun();
      denied = false;
      if (!clip.hasAttribute('src')) return;
      clip.pause();
      clip.removeAttribute('src');
      clip.load();
    }
    function prepare(lowMotion = reduce.matches) {
      if (destroyed) return Promise.resolve(false);
      const next = capture();
      const stillsOnly = Boolean(lowMotion || saveData());
      if (next === profile && skipFilm === stillsOnly && loading) return loading;
      const id = ++ticket;
      profile = next;
      skipFilm = stillsOnly;
      width = profile === 'wide' ? 1280 : 576;
      height = profile === 'wide' ? 800 : 1056;
      room.style.width = width + 'px';
      room.style.height = height + 'px';
      matrices = null;
      failed = false;
      seen = -1;
      clearVideo();
      host.style.visibility = 'hidden';
      room.style.display = 'none';
      const stillURL = url('seat-stills') + '.webp', maskURL = url('seat-screen') + '.webp';
      sheet = new Image();
      stencil = new Image();
      sheet.src = stillURL;
      stencil.src = maskURL;
      photograph.style.backgroundImage = 'url("' + stillURL + '")';
      mask = 'url("' + maskURL + '")';
      loading = Promise.all([
        fetch(url('seat-camera') + '.json').then(response => {
          if (!response.ok) throw new Error('Camera data unavailable');
          return response.json();
        }),
        sheet.decode(), stencil.decode()
      ]).then(([table]) => {
        if (id !== ticket || table.length !== last+1) return false;
        matrices = table;
        present();
        return true;
      }).catch(() => false);
      if (!skipFilm) {
        clip.preload = 'auto';
        clip.src = url('seat-flight') + '.mp4';
      }
      return loading;
    }
    function fit(frame) {
      const cover=Math.max(w/width, h/height);
      // Very narrow and ultrawide displays need a little more breathing room
      // once seated, so subtitles and the edges of the film stay inside view.
      const screenW=Math.min(width*.92,height*.66*16/9);
      const seated=Math.min(cover,w*.96/screenW,h*.76/(screenW*9/16));
      const t=frame/last, ease=t*t*(3-2*t);
      room.style.transform='translate(-50%,-50%) scale('+(cover+(seated-cover)*ease)+')';
    }
    function present() {
      if (!active || !matrices || updating) return;
      updating = true;
      try {
        // A held still is part of the take. Wait for the decoder to reach it
        // before handing back the picture, in either direction.
        const followsTake = frame => seen < 0 || (frame-seen)*travelSign >= 0;
        const tolerance = travelSign && wanted > 0 && wanted < last ? 5 : 0;
        const useVideo = !failed && !skipFilm && !clip.seeking && decoded >= 0 &&
          Math.abs(decoded-wanted) <= tolerance && followsTake(decoded);
        const tile = travelSign > 0 ? Math.floor(wanted/8) :
          travelSign < 0 ? Math.ceil(wanted/8) : Math.round(wanted/8);
        const frame = useVideo ? decoded : tile*8;
        if (!followsTake(frame)) return;
        clip.style.visibility = useVideo ? 'visible' : 'hidden';
        photograph.style.backgroundPosition = (tile%3*50)+'% '+(Math.floor(tile/3)*50)+'%';
        if (frame !== seen) {
          fit(frame);
          const [a,b,p,c,d,q,x,y] = matrices[frame];
          surface.style.transform = 'matrix3d('+[a,b,0,p,c,d,0,q,0,0,1,0,x,y,0,1].join(',')+')';
          // At the seat the whole screen is unobstructed. Let the browser
          // display native video without a mask or a per-frame canvas copy.
          surface.style.maskImage = frame === last ? 'none' : mask;
          surface.style.maskPosition = (frame%9*100/8)+'% '+(Math.floor(frame/9)*100/7)+'%';
          if (frame === last) {
            spill.style.transform = surface.style.transform;
            updateLight();
          }
          seen = frame;
          host.dataset.seatFrame = String(frame);
        }
        host.style.visibility='visible';
        room.style.display='block';
        host.style.backgroundColor='#090809';
      } finally { updating=false; }
    }
    function seek() {
      if (skipFilm || failed || clip.readyState < 1 || clip.seeking) return;
      // The second half is the same exposure sequence printed backwards.
      // Both trips use ordinary hardware playback, including browsers that
      // cannot decode a video with a negative playbackRate.
      const at = ((direction < 0 ? last*2-wanted : wanted)+.08)/fps;
      if (direction && !denied && clip.requestVideoFrameCallback) {
        if (alignRun) {
          alignRun=false;
          if (Math.abs(clip.currentTime-at) > .4/fps) clip.currentTime=at;
        } else if (at-clip.currentTime > 4/fps) clip.currentTime=at;
        else if (clip.currentTime-at > 4/fps) {
          // If presentation ran ahead of the page clock, hold its exposure.
          // Seeking backwards here would reverse the live picture briefly.
          clip.pause();
          return;
        }
        runClip();
      } else if (Math.abs(clip.currentTime-at) > .4/fps) clip.currentTime=at;
      else if (clip.readyState >= 2) decoded=wanted;
    }
    function stopRun() {
      direction=0;
      if (clipRequest) clip.cancelVideoFrameCallback?.(clipRequest);
      clipRequest=0;
      clip.pause();
    }
    function sampleClip(_now, frame) {
      clipRequest=0;
      if (!direction) return;
      decoded=frameAt(frame.mediaTime);
      present();
      clipRequest=clip.requestVideoFrameCallback(sampleClip);
    }
    function runClip() {
      if (!clipRequest) clipRequest=clip.requestVideoFrameCallback(sampleClip);
      if (!clip.paused || pendingPlay) return;
      pendingPlay=true;
      clip.play().catch(error => {
        if (error.name !== 'AbortError') denied=true;
      }).finally(() => { pendingPlay=false; });
    }
    function decodedFrame() {
      if (!clip.hasAttribute('src') || clip.seeking || clip.readyState < 2) return;
      decoded=frameAt(clip.currentTime);
      present();
      seek();
    }
    function frameAt(time) {
      const index=Math.max(0,Math.min(2*last,Math.round(time*fps)));
      return index>last ? 2*last-index : index;
    }
    function clipError() {
      if (!clip.hasAttribute('src')) return;
      failed=true;
      present();
    }
    clip.addEventListener('loadedmetadata',seek);
    clip.addEventListener('loadeddata',decodedFrame);
    clip.addEventListener('seeked',decodedFrame);
    clip.addEventListener('error',clipError);
    // The light track follows the actual film, including its black intervals.
    // Sampling is done offline so playback never reads pixels back from the GPU.
    const lightTrack = atob('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIiwfJS4iJC4jKDElIywhHyciHiUmGSEmFx8mFx8nFyAnFh8oFyApFyEqFyEqFyErGCIsGCMtGSMuGSQvJjJVEBAMBwcFCAgHCwoJDQwMDg0MDQwLDAwKCwoKCgkJCQgHCgkHDAsIEhENFRUQFBUQEhINDxAKDw8LEQ8MFBERFhQTFhQTFhMTFxQTGBYUGBYTFhUQFBQOEhMNAAAAAAAAFQwEGQ8FGg8FGg8FGg8FGg8FGg8FGg8FGg8FGg8FGg8FGg8FGg8FGg8FGg8FGg8FGg8FGg8FGQ8FFg0EDQsKDQsKDQsKAAAAAAAAAAAAV1ZVV1ZVVlVVVVNSUlFPUE5MUlBOUk9OUU1MVEZIVUlGTjk9Sjc5STY4RzY3SDc5SDg6Rzg6SDk7Rjk7SDs+Sj1ASz5BTD9DTUBFTEBFS0BFTEFFS0BESkBESkBFSUBEgoZCgYJBgnxClIpUv7OAZVo+Y1k+Ylg9YFc7X1Y7XlU6XlU7XlU8X1U8X1U7DQsKDAwMDAwMDAwMDQsKFg0EGA8FGhAFGxEFHBIGHRIGHhIGHhMHHhMGHhMGFw8FEAoECAUCAAAAjJuAjZyBjp2Cj52CkJ6CkqCEk6GFlaKIlqOJl6OJl6KJlaCGlZ+Hlp+ImqONnKWPnqeRnqiSnaaSmqKQlp2Nk5qKjpaHi5KFiI6BiI6EjJSIAAAAAAAAAAAAAAAAJRcRJhcRJBYQHxMOHRMOHhMOHRQPHxUQIhYRIBUPHRINGxEMIhcRHBINAAAAAAAAAAAABwgHCAoIDA8NCgwKCAkIBwkHCQsJAAAAAAAADQsKFxELGBILGBILGBILGBILFxILFxILFxILFxILFxILFxILFxILFxILFxILFBAKDQsKDQsKDQsKDQsKDQsKDQsKAAAAZzADZzADZzAEZzAEZzAEaDAEZzADZzADZzAEZzADaDAEZzAEaDAEZzAEAAAAAAAAAAAAAAAAAAAAFg8JFQ4IEg0HEw8JFBAJExAJEw8JEg8JEw8JEg4JEg4JEQ0IEA0IEQ4IEg8JDQsKDQsKFQwDGhEEGhAEGQ8EGA8EGQ8EGA8EGA8EGA8EGA8EGA8EGA8EGA8EGA8EGA8EGA8EGA8EGA8EGA8EFw4EDQsKDQsKDQsKDQsKPj48RkVERURDRkVDR0ZESUhFSEZDSEZDSEVDSEVDSEZCSUdDSkdDSkdESUZDSUZDSUZDS0hETElFSkhEAAAAAAAAAAAAAAAAAAAAAAAAAAAACw4JCw4IDg4IEg4JEg4JEg8KCggFAwMBAgIBAgEBAQEBAQEAAQEAAQAAAQAAAQAAAQAAAQAAAQEBAgIBAwIBBQQCCggFDw0IFxQMGxgOIB4QHBkOFxQMCwkFBgUDBAMCAwIBAgIBAwIBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACw0LCw0LCQsJDxEPEBIQDhAPDA4MDhAPEBIQCgwKCw0MERQSDhAPCw0LCgwKCw4MCQwKCAkIAAAAAAAAAAAAAAAAIRQNIxUOIxQOIhUOIxUPJxcOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAQFBAQFBAQFBAQEBAQFBQQFBQQFBQQFBQQFBQQEBQQFBQQFBQQFBQQFBQQFBQQFBQQFBQQEBAQEBAQEBAQEBAMEBAMDBAMDBAMDAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAMDAwMDBAMDCAYECAUECAUEBgQDBwUFBwUECAYFBwUECAUECQYFCAUEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADQsKDQsKDQsKDQsKDw0JGhQKIxgGIRcGIBYGIBYGIBYGIBYGIBYGIBYGIBYGIBYGIBYGIBYGIBYGIBYGIBYGIBYGIBYGIBYGFAsDFAsD');
    function updateLight() {
      if (!active || reduce.matches) return;
      const i = Math.min(lightTrack.length-3, Math.floor(projector.currentTime*4)*3);
      if (i === lastLight) return;
      lastLight=i;
      const [r,g,b] = [0,1,2].map(k => lightTrack.charCodeAt(i+k));
      const peak = Math.max(r,g,b,1);
      const color = [r,g,b].map(c => Math.round(40+215*c/peak));
      spill.style.color = 'rgb('+color.join(' ')+')';
      spill.style.opacity = String(Math.min(1,peak/72));
    }
    projector.addEventListener('timeupdate',updateLight);
    function show(progress, travel = 0) {
      if (destroyed) return false;
      if (!active) { w=host.clientWidth; h=host.clientHeight; }
      active=true;
      if (!loading || capture() !== profile) prepare(loading ? skipFilm : reduce.matches);
      wanted=Math.max(0, Math.min(last, Math.round(Number(progress)*last) || 0));
      travelSign=Math.sign(travel);
      if (travel && !skipFilm && !failed && !denied) {
        const next=travel < 0 ? -1 : 1;
        if (next!==direction) {
          clip.playbackRate=next<0 ? 1.19 : 1;
          alignRun=true;
        }
        direction=next;
      } else if (direction) stopRun();
      seek();
      present();
      return Boolean(matrices);
    }
    function hide() {
      active=false;
      seen=-1;
      travelSign=0;
      stopRun();
      host.style.visibility='hidden';
      room.style.display='none';
      if (projector.parentNode === surface) wall.append(projector);
      spill.style.opacity='0';
    }
    const resize = new ResizeObserver(() => {
      if (!active) return;
      w=host.clientWidth;
      h=host.clientHeight;
      if (seen>=0) fit(seen);
      show(wanted/last,travelSign);
    });
    resize.observe(host);
    function destroy() {
      hide();
      destroyed=true;
      ++ticket;
      resize.disconnect();
      projector.removeEventListener('timeupdate',updateLight);
      clearVideo();
      room.remove();
    }
    return {admit,prepare,show,hide,destroy};
  };
})();
