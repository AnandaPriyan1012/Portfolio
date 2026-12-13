// The native M4 scene, filmed fallback and roadside links share one projection.
// X increases toward screen-right when travelling forward along positive Z.
(() => {
  'use strict';
  const routeLength = 157, firstWork = 18, interval = 15;
  const windowRatio = 1.74, glazingX = 5.86, gazeLead = 7.15;
  // Move over the rear quarter, clear the B-pillar, then cross the side
  // window. Keep the path reversible and independent of scroll velocity.
  const entryEnd = 7.25, exitStart = 123.35, exitEnd = 138.35;
  // The disc spans .211 radians in the sky shader. The ratios are the
  // world-space bearing and elevation from coast-light.js.
  const moonBearing=.17, moonElevation=Math.atan2(.242,Math.hypot(1,moonBearing));
  const roofElevation=moonElevation-.60*Math.asin(.211*.5);
  const listeningPosition = distance => distance<5.7?'garage':distance<125?'cabin':'street';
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
  // Run the travelling camera at its own speed without displacing any of
  // the room anchors or the cinema's window projection on the 157 m road.
  const filmFrames=720, entryFrames=92, exitFrames=72;
  const last=filmFrames+entryFrames+exitFrames;
  function timeAt(position){
    const metres=clamp(position)*routeLength;
    return (filmFrames*clamp(position)+entryFrames*smooth(0,10.65,metres)+
      exitFrames*smooth(120,139,metres))/last;
  }
  function positionAt(time){
    if(time<=0||time>=1)return clamp(time);
    // The entire stretch between door and coast is linear. Avoid a search
    // at every paint for the road, captions, sound and window hit areas.
    const frame=time*last;
    if(frame>=entryFrames+filmFrames*10.65/routeLength &&
       frame<=entryFrames+filmFrames*120/routeLength) return (frame-entryFrames)/filmFrames;
    if(frame>=entryFrames+exitFrames+filmFrames*139/routeLength)
      return (frame-entryFrames-exitFrames)/filmFrames;
    let low=0,high=1;
    for(let i=0;i<23;i++){
      const p=(low+high)*.5;
      if(timeAt(p)<time)low=p;
      else high=p;
    }
    return (low+high)*.5;
  }
  window.APTrackingShot={last,timeAt,positionAt};
  // Distance accumulated while speed eases from rest into steady travel.
  function easedTravel(time, span) {
    if (time <= 0) return 0;
    if (time >= span) return time - span * .5;
    return .5 * (time - span * Math.sin(Math.PI*time/span)/Math.PI);
  }

  window.createGalleryRoad = function createGalleryRoad(canvas) {
    if (!canvas.getContext('2d', {alpha:false})) return null;
    let width=0, height=0, focal=1, horizon=1, center=1, cabinMix=0;
    let distance=0, cameraX=0, cameraZ=0, carZ=0, eye=1.66, cabin=false;
    let yaw=0, sinYaw=0, cosYaw=1, seatProgress=0, flightProgress=0;
    let carHeight=0, carPitch=0, carRoll=0, air=0, cameraPitch=0;
    let compact=false, disposed=false, carX=0, heading=0, steering=0;
    function measure(capture) {
      const w=capture?.width ?? canvas.clientWidth, h=capture?.height ?? canvas.clientHeight;
      if (!(w && h)) return false;
      if (w === width && h === height) return true;
      width=w; height=h;
      compact=width / height < .87;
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
      return {width,height,focal,center,horizon,eye,cameraX,cameraZ,yaw,distance,carX,heading,steering,carZ,cabin,cabinMix,seatProgress,
        flightProgress,carHeight,carPitch,carRoll,air,cameraPitch};
    }
    function project(x, y, z) {
      const k = focal / Math.max(.08, cameraDepth(x,z));
      return [center + ((x - cameraX) * cosYaw - (z - cameraZ) * sinYaw) * k, horizon + (eye - y) * k];
    }
    function wallPlane(side,x,z,span,sill,top) {
      const d = z - distance;
      const start = z + side * span / 2, end = z - side * span / 2;
      const placeDepth = cameraDepth(x,z), firstDepth = cameraDepth(x,start);
      const p = project(x,(sill+top)/2,z);
      const corners = [project(x,top,start),project(x,top,end),project(x,sill,end),project(x,sill,start)];
      // Keep the layout plane fixed (1392 × 800 or 1392 × 783). The
      // perspective matrix alone scales the hit area and the projection.
      const cssWidth = 1392;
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
    function station(index, visibleOnly = false, linkOnly = false) {
      const side=index%2 ? 1 : -1, [span,sill]=bays[index];
      const z=firstWork+interval*index, x=side*glazingX;
      // Outside the focus envelope an ordinary window has no interactive
      // area. The cinema still needs its projection as it approaches.
      if (linkOnly && Math.abs(z-distance-gazeLead) >= interval*.59) return {visible:false};
      // Apply wallPlane's depth rejection before projecting corners or
      // serializing a CSS matrix. Other consumers can still request full poses.
      if (visibleOnly && (z-distance>=49 || cameraDepth(x,z)-Math.abs(cosYaw)*span/2<=.55)) {
        return {visible:false};
      }
      return wallPlane(side,x,z,span,sill,sill+span/windowRatio);
    }
    function dictationScreen() {
      // The fourth bay holds two projects. Project the right display and
      // microphone at desk depth, behind the window rather than on the glass.
      return wallPlane(1, glazingX + 1.038, firstWork + interval * 3 - 1.37, 2.94, .93, 3.73);
    }
    function screen() {
      return wallPlane(1,8.41,34.65,4.48,1.02,3.54);
    }

    // A continuous take from the passenger window to the raised last row.
    // These coordinates are in road metres, including the .41 m cinema sill.
    // The car never advances during the take. Evaluating the same curve
    // backwards retraces the threshold and the side glass to the original eye.
    function takeSeat() {
      const t=smooth(0,1,seatProgress), u=1-t;
      const originX=cameraX, originZ=cameraZ;
      const seatX=6.54, seatZ=34.37, seatEye=1.70;
      cameraX=u*u*u*originX+3*u*u*t*(originX+2.64)+3*u*t*t*6.69+t*t*t*seatX;
      cameraZ=u*u*u*originZ+3*u*u*t*(originZ+.26)+3*u*t*t*32.95+t*t*t*seatZ;
      // Stay under the M4's roof rail, rise over the sill and chairs, then
      // settle behind the armrests. Turning to follow the projection gives
      // the near window frame, entrance and front row distinct parallax.
      eye+=(1.88-eye)*smooth(.10,.76,t);
      eye+=(seatEye-eye)*smooth(.77,1,t);
      const follow=smooth(.035,.46,t);
      yaw+=(Math.atan2(8.41-cameraX,34.65-cameraZ)-yaw)*follow;
      yaw+=(Math.PI*.5-yaw)*smooth(.70,1,t);

      const seatDistance=8.41-seatX;
      const screenWidth=Math.min(width*.92,height*.66*16/9);
      const seatFocal=screenWidth*seatDistance/4.48;
      const settle=smooth(.22,1,t);
      focal+=(seatFocal-focal)*settle;
      center+=(width*.5+(34.65-seatZ)*seatFocal/seatDistance-center)*settle;
      horizon+=(height*.47+(2.28-seatEye)*seatFocal/seatDistance-horizon)*settle;
    }

    // Continue along the ramp tangent, then lift toward the fixed moon.
    // Keep the car climbing through the contact fade, even during slow motion.
    function flyCoast(){
      const u=flightProgress;
      const travel=92*easedTravel(u,.28)-27*easedTravel(u-.46,.19);
      const swing=smooth(2,39,travel);
      carZ+=travel;
      const climb=clamp(carZ-171,0,17.8), beyond=Math.max(0,carZ-188.8);
      carHeight=.010*climb*climb+.356*beyond+.001*beyond*beyond;
      carPitch=-Math.atan(.020*climb+.002*beyond);
      air=smooth(0,2.4,beyond);
      carRoll=-.041*air*Math.sin(.54+.066*beyond);
      const lift=smooth(0,43,beyond);
      const radius=(compact?10.4:14.15)+lift*(compact?1.0:1.9);
      cameraX+=(radius-cameraX)*swing;
      cameraZ=carZ-8.35+swing*(7.0-2.35*lift);
      eye+=.28*smooth(0,9,travel)+3.00*smooth(7,27,travel)+1.48*smooth(26,41,travel);
      const lineup=smooth(.43,.755,u);
      if(lineup>0){
        // The crown of the scanned cabin is 44 cm behind the axles' midpoint.
        // Rotate the reference with the body as its nose lifts, then solve
        // the camera position from the lunar bearing and the roof's elevation.
        const crownY=1.415*Math.cos(carRoll),crownX=-1.415*Math.sin(carRoll);
        const roofY=carHeight+crownY*Math.cos(carPitch)+.44*Math.sin(carPitch);
        const roofZ=carZ+crownY*Math.sin(carPitch)-.44*Math.cos(carPitch);
        const across=cameraX+crownX;
        cameraZ+=(roofZ-moonBearing*across-cameraZ)*lineup;
        eye+=(roofY-across*Math.hypot(1,moonBearing)*Math.tan(roofElevation)-eye)*lineup;
      }
      const targetAngle=Math.atan2(-cameraX,carZ-cameraZ);
      const follow=smooth(0,10,travel);
      yaw+=(targetAngle-yaw)*follow;
      cameraPitch=Math.atan2(carHeight+.70-eye,Math.hypot(cameraX,carZ-cameraZ))*follow;
      center+=(width*((compact?.56:.64)+.025*lift)-center)*swing;
      horizon+=(height*((compact?.43:.485)-.105*lift)-horizon)*swing;
      focal*=1+.09*swing;
    }
    // The lane bends a few centimetres between shopfronts. Derive steering
    // from path curvature, independently of the passenger's side glances.
    function lane(z) {
      return .16*Math.cos((z-18.35)*Math.PI/15)*smooth(5,18,z)*(1-smooth(114,131,z));
    }
    function position(value = 0, seat = 0, flight = 0, capture) {
      if (disposed || !measure(capture)) return false;
      distance = clamp(Number(value) || 0) * routeLength;
      seatProgress=clamp(Number(seat)||0);
      flightProgress=distance===routeLength?clamp(Number(flight)||0):0;
      carHeight=carPitch=carRoll=air=cameraPitch=0;
      carX=lane(distance);
      const back=lane(distance-.5),ahead=lane(distance+.5),slope=ahead-back;
      heading=Math.atan(slope);
      const curvature=4*(ahead+back-2*carX)/Math.pow(1+slope*slope,1.5);
      steering=14.5*Math.atan(2.86*curvature);
      // Cross the driver's glass before looking left into the first shop.
      const stage = (distance+gazeLead-firstWork)/interval;
      const stop = Math.round(stage);
      const offset = stage-stop;
      const glance = stop<0 || stop>=bays.length ? 0 :
        (stop===0?smooth(entryEnd,10.65,distance):smooth(-.50,-.10,offset))*(1-smooth(.12,.50,offset));
      const apron=1-smooth(3.4,11.3,distance);
      carZ=distance+(compact?5.32:5.52)-apron*.96;
      const enter=distance<entryEnd;
      const track=enter?distance/entryEnd:clamp((exitEnd-distance)/(exitEnd-exitStart));
      cabinMix=smooth(.44,.83,track);
      cabin=cabinMix>.5;
      if(track>=1){
        const side=stop%2?1:-1;
        cameraX=.055+side*(compact?.49:.35)*glance;
        cameraZ=carZ-.27+.09*glance;
        eye=1.10-.025*glance;
        const mark=firstWork+interval*stop+(stop===1?1.3:.65);
        const pan=Math.atan2(7.15,mark-cameraZ);
        yaw=side*pan*glance;
        focal=Math.min(height*.82,width*(compact?1.04:.64));
        center=width*.5;
        horizon=height*(compact?.53:.54);
        const forward=1-smooth(.02,.86,glance);
        cameraX+=(carX-(compact?.36:.25))*forward;
        yaw+=heading*forward;
        eye+=forward*(.035+.003*Math.sin(distance*1.4));
        horizon-=height*forward*(compact?.095:.046);
        carRoll=curvature*.68;
      }else{
        const outside=enter?0:smooth(132,157,distance);
        const x0=enter?-2.02:-(compact?1.8:2.65)+outside*(compact?.7:1.15);
        const z0=enter?-5.24:-6.6-outside*1.75;
        const y0=enter?1.31:1.38+outside*.78;
        const turn0=enter?Math.atan2(2.02,5.42):Math.atan2(-x0,13+12*outside);
        const lens0=enter?width/(2*Math.tan((compact?53:57)*Math.PI/360)):Math.min(height*.93,width*.92);
        const cx0=enter?(compact?.5:.605):.50+outside*(compact?.045:.10);
        const cy0=enter?(compact?.44:.5):.46+outside*.01;
        const side=smooth(0,.64,track), window=smooth(.44,1,track), ease=smooth(0,1,track);
        const seated=carX+.055-(compact?.36:.25);
        cameraX=x0+(-1.55-x0)*side+(seated+1.55)*window;
        cameraZ=carZ+z0+(-.21-z0)*smooth(0,.73,track)-.06*window;
        eye=y0+(1.13-y0)*side+(.005+.003*Math.sin(distance*1.4))*window;
        yaw=turn0+(.56-turn0)*side+(heading-.56)*window;
        cameraPitch=enter?Math.atan2(-.58,Math.hypot(2.02,5.42))*(1-side):0;
        center=width*(cx0+(.5-cx0)*side);
        horizon=height*(cy0+((compact?.435:.494)-cy0)*ease);
        focal=lens0+(Math.min(height*.82,width*(compact?1.04:.64))-lens0)*ease;
        carRoll=curvature*.68;
      }
      if(seatProgress>0)takeSeat();
      else if(flightProgress>0)flyCoast();
      sinYaw=Math.sin(yaw);cosYaw=Math.cos(yaw);
      return true;
    }
    // The film capture calls draw() to sample the same camera used by the live scene.
    return {position, draw:position, station, screen, dictationScreen, stopProgress, pose,
      listeningAt:progress=>listeningPosition(clamp(progress)*routeLength), dispose() { disposed=true; }};
  };
})();
