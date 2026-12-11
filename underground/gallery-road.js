// The native M4 scene, filmed fallback and roadside links share one projection.
// X increases toward screen-right when travelling forward along positive Z.
(() => {
  'use strict';
  const eye = 1.66, routeLength = 132, firstWork = 18, interval = 15;
  const windowRatio = 1.74, glazingX = 5.86, gazeLead = 6.2;
  // Each room's street frontage and sill height, measured in scene metres.
  const bays = [
    [6.42,.30], [6.74,.41], [5.76,.58], [5.94,.58],
    [5.64,.47], [6.18,.43], [6.5,.25], [5.92,.66]
  ];
  const clamp = (v, low = 0, high = 1) => Math.max(low, Math.min(high, v));
  function smooth(a, b, v) {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  }

  window.createGalleryRoad = function createGalleryRoad(canvas) {
    if (!canvas.getContext('2d', {alpha:false})) return null;
    let width=0, height=0, focal=1, restFocal=1, horizon=1, center=1;
    let distance=0, cameraX=0, cameraZ=0, yaw=0, sinYaw=0, cosYaw=1;
    let compact=false, disposed=false;
    function measure() {
      const w=canvas.clientWidth, h=canvas.clientHeight;
      if (!(w && h)) return false;
      if (w === width && h === height) return true;
      width=w; height=h;
      compact=width < 640 && height > width;
      restFocal=Math.min(height*1.04,width*.91);
      horizon=height*(compact?.456:.418);
      return true;
    }
    function stopProgress(index) {
      return clamp((firstWork + interval * index - gazeLead) / routeLength);
    }
    function cameraDepth(x, z) {
      return (x - cameraX) * sinYaw + (z - cameraZ) * cosYaw;
    }
    function pose() {
      const apron = 1-smooth(3.4,11.3,distance);
      return {width,height,focal,center,horizon,eye,cameraX,cameraZ,yaw,distance,
        carX:0,carZ:distance+(compact?5.32:5.52)-apron*.96};
    }
    function project(x, y, z) {
      const k = focal / Math.max(.08, cameraDepth(x,z));
      return [center + ((x - cameraX) * cosYaw - (z - cameraZ) * sinYaw) * k, horizon + (eye - y) * k];
    }
    function station(index) {
      const z = firstWork + interval * index;
      const side = index % 2 ? 1 : -1, d = z - distance;
      const [span, sill] = bays[index], x = side * glazingX, top = sill + span / windowRatio;
      const start = z + side * span / 2, end = z - side * span / 2;
      const placeDepth = cameraDepth(x,z), firstDepth = cameraDepth(x,start);
      const p = project(x,(sill+top)/2,z);
      const corners = [project(x,top,start),project(x,top,end),project(x,sill,end),project(x,sill,start)];
      const cssWidth = Math.max(1,span * focal / Math.max(2,placeDepth));
      // A horizontal artwork pixel moves along the street. A vertical pixel moves down the wall.
      // CSS perspective divides by the same optical depth as the camera projecting the M4.
      const du = -side * span / cssWidth / Math.max(.08,firstDepth);
      const matrix = [
        du*(center*cosYaw-focal*sinYaw),du*horizon*cosYaw,0,du*cosYaw,
        0,focal*span/(cssWidth*Math.max(.08,firstDepth)),0,0,
        0,0,1,0,corners[0][0],corners[0][1],0,1
      ];
      const inside = !corners.every(c=>c[0]<0) && !corners.every(c=>c[0]>width);
      const focus = 1 - smooth(0, interval * .59, Math.abs(d - gazeLead));
      return {
        x:p[0], y:p[1], width:cssWidth, depth:d, side, focus, cameraYaw:yaw, placeDepth, corners,
        opacity:1-smooth(32,49,d),
        visible:inside && Math.min(firstDepth,cameraDepth(x,end))>.55 && d<49,
        transform:'matrix3d('+matrix.join(',')+')'
      };
    }

    function position(value = 0) {
      if (disposed || !measure()) return false;
      distance = clamp(Number(value) || 0) * routeLength;
      // Turn toward the approaching room and look forward again between the two facades.
      const stage = (distance+gazeLead-firstWork)/interval;
      const stop = Math.round(stage);
      const offset = stage-stop;
      const glance = stop<0 || stop>=bays.length ? 0 :
        smooth(-.5,-.07,offset)*(1-smooth(.07,.50,offset));
      yaw = (stop%2?1:-1) * glance * (compact?45:36) * Math.PI/180;
      sinYaw=Math.sin(yaw);cosYaw=Math.cos(yaw);
      const apron=1-smooth(3.4,11.3,distance);
      focal=restFocal*(1-(compact?.08:.04)*glance);
      center=width*(.50-apron*(compact?.35:.23));
      cameraX = -2.8*sinYaw - apron*(compact?2.34:2.95);
      cameraZ = distance + 2.8*(1-cosYaw);
      return true;
    }
    // The film capture calls draw() to sample the same camera used by the live scene.
    return {position, draw:position, station, stopProgress, pose, dispose() { disposed=true; }};
  };
})();
