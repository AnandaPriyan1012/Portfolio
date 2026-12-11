(() => {
  // Both photographs show the same body but have different framing. These
  // registrations put the bonnet badge, mirror cap and wheel hub on the plate.
  const registers=[
    {x:495,y:380,sx:840/820,sy:840/820},
    {x:271,y:920,sx:.831,sy:.829}
  ];
  const canonW=800,canonH=406;
  // Traces stay inside each panel. An additional guard around the two real
  // DRLs keeps the independent headlamp mattes in charge of the entire lens.
  const regions=[
    [1,'M77 181Q107 149 179 137Q267 118 383 120Q511 112 615 124L642 137 644 163Q565 167 504 182L443 194 422 205 405 196Q386 184 346 190L326 194 323 182 284 181 282 195Q244 184 207 197L190 210Q150 191 77 181Z M655 156Q696 139 746 148L755 167 699 225 676 244Q676 197 655 174Z M692 278L751 208 758 211 751 249 704 284Z M439 241Q489 236 570 230L605 230 595 243 538 244 484 253 435 255Z'],
    [2,'M255 118Q278 80 328 48Q393 33 482 34Q561 33 601 41Q617 62 625 114Q523 108 438 110L328 115Z'],
    [3,'M217 114Q258 67 310 41Q363 23 462 22Q542 20 599 27L600 35Q520 30 459 32Q366 33 322 47Q274 76 225 117Z M652 100Q680 90 720 95L727 99 724 107Q685 103 653 107Z M182 107Q202 98 232 100L239 104 234 109Q203 108 183 116Z M193 212Q227 204 280 213L282 272 186 273Z M321 211Q359 204 396 210L410 265 312 271Z M505 357Q559 341 598 341L599 349Q568 353 531 364L605 359 618 359 617 369 405 374 404 369Z M58 349Q98 351 150 360L256 361 270 367 44 368Z'],
    [4,'M649 215C673 203 689 228 688 273C692 315 685 366 665 388C650 401 631 385 628 353C624 329 625 284 632 249Q638 223 649 215Z M757 223Q767 200 775 223Q783 260 778 324L773 343 768 344Q777 268 760 231Z']
  ];
  const headlights=[
    ['M561 566Q607 565 677 596L672 609 657 623 578 616Q563 613 561 566Z','M940 599Q1020 566 1125 568L1100 612 964 622Z'],
    ['M321 1072L377 1079 419 1094 415 1110 394 1118 331 1107Z','M626 1096Q686 1070 774 1070L754 1108 651 1117Z']
  ];
  const clamp=x=>Math.max(0,Math.min(1,x));
  const curve=Float32Array.from({length:1025},(_,i)=>Math.exp(-Math.pow(i/256,2)));
  const gaussian=x=>curve[Math.min(1024,Math.round(Math.abs(x)*256))];
  function soft(low,high,x) {const u=clamp((x-low)/(high-low));return u*u*(3-2*u);}
  function make(w,h) {const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
  function luminance(p,k) {return .213*p[k]+.715*p[k+1]+.072*p[k+2];}

  // This is the reflected area light in each surface's own coordinates. It
  // bows over the bonnet contour and breaks at the seams. Chrome only receives
  // localized accents along an existing highlight or a rim edge.
  function footprint(material,x,y,offset) {
    if(material===1) {
      if(x>650) return .77*gaussian((y-234+.79*(x-698)-offset*10)/17)*gaussian((x-707)/64);
      if(y>225) return .58*gaussian((y-244+.06*(x-506)-offset*3)/7)*gaussian((x-503-offset*13)/78);
      const front=159+.00045*(x-332)*(x-332)-.063*(x-332);
      const top=130+.00017*(x-460)*(x-460);
      return .70*gaussian((y-front-offset*10)/20)*gaussian((x-283-offset*22)/215)
        +.61*gaussian((y-top+offset*6)/9)*gaussian((x-405+offset*16)/155);
    }
    if(material===2) {
      const upper=52+.00042*(x-455)*(x-455);
      const left=91-.6*(x-305);
      return .74*gaussian((y-upper-offset*7)/13)*gaussian((x-443+offset*25)/138)
        +.48*gaussian((y-left+offset*6)/18)*gaussian((x-316-offset*11)/47);
    }
    if(material===4) {
      // Small stationary sections of the lip and spokes catch the moving source.
      const shoulder=gaussian((x-653-offset*4)/15)*gaussian((y-236-offset*8)/19);
      const lower=gaussian((x-669+offset*3)/12)*gaussian((y-354+offset*9)/22);
      const rear=gaussian((x-772)/7)*gaussian((y-251-offset*8)/14);
      return shoulder+.78*lower+.61*rear;
    }
    if(y<90)return .78*gaussian((x-399-offset*35)/84);
    if(y<126)return x>500?gaussian((x-687-offset*13)/18):.63*gaussian((x-208+offset*8)/16);
    if(y<300)return .64*gaussian((x-239-offset*18)/28)+.60*gaussian((x-358+offset*15)/29);
    return .92*gaussian((x-550-offset*26)/56)+.56*gaussian((x-120+offset*16)/51);
  }

  window.createPortraitPaint=function createPortraitPaint(plate) {
    const layer=document.createElement('div');
    layer.setAttribute('aria-hidden','true');
    layer.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden;display:none;';
    layer.className='portrait-paint-layer';
    // The parked-car photograph covers the wall title. Putting the optical
    // pass immediately above that copy keeps highlights on the actual bonnet.
    const parked=plate.id==='plate'?plate.closest('#stage')?.querySelector('#foreground'):null;
    if(parked){layer.style.inset='auto';parked.after(layer);}else plate.append(layer);
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    let art=null,view=null,groups=[],revision=0;

    const yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0));
    async function register(image,portrait,version) {
      // Let the first cover frame paint, then generate the photographic
      // response maps in short slices while the other layers keep animating.
      await yieldTask();
      if(version!==revision)return [];
      const r=registers[Number(portrait)],iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height;
      const width=portrait?390:510,height=Math.round(width*canonH/canonW);
      const sw=r.sx*canonW,sh=r.sy*canonH;
      const work=make(width,height),ctx=work.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(image,r.x,r.y,sw,sh,0,0,width,height);
      let source,under;
      try {
        source=ctx.getImageData(0,0,width,height).data;
        ctx.filter='blur(2px)';ctx.drawImage(image,r.x,r.y,sw,sh,0,0,width,height);ctx.filter='none';
        under=ctx.getImageData(0,0,width,height).data;
      } catch {return [];}
      ctx.clearRect(0,0,width,height);
      ctx.save();ctx.scale(width/canonW,height/canonH);
      for(const [id,path] of regions){ctx.fillStyle='rgb('+id*50+',0,0)';ctx.fill(new Path2D(path));}
      ctx.restore();
      ctx.save();ctx.scale(width/sw,height/sh);ctx.translate(-r.x,-r.y);
      ctx.globalCompositeOperation='destination-out';ctx.lineJoin='round';ctx.lineWidth=13;
      for(const path of headlights[Number(portrait)]) {const p=new Path2D(path);ctx.fill(p);ctx.stroke(p);}
      ctx.restore();
      const materialMask=ctx.getImageData(0,0,width,height).data;
      const result=[[],[]],stops=[-1,0,1];
      let deadline=performance.now()+5;
      for(const offset of stops) {
        const softPanel=ctx.createImageData(width,height),polished=ctx.createImageData(width,height);
        for(let y=0;y<height;y++){
          if(y%8===0 && performance.now()>deadline) {
            await yieldTask();
            if(version!==revision)return [];
            deadline=performance.now()+5;
          }
          for(let x=0;x<width;x++){
            const k=(y*width+x)*4,coverage=materialMask[k+3]/255;
            if(!coverage)continue;
            const m=Math.round(materialMask[k]/50),L=luminance(source,k),edge=Math.max(0,L-luminance(under,k));
            const neutral=1-soft(4,29,source[k]-(source[k+1]+source[k+2])*.5);
            const spec=m===1?.64*soft(4,87,L)+.36*soft(1,19,edge)
              :m===2?.24+.57*soft(3,29,L)+.19*soft(.5,9,edge)
              :.48*soft(8,86,L)+.52*soft(.7,18,edge);
            const field=footprint(m,x*canonW/width,y*canonH/height,offset);
            const strength=m===1?.22:m===2?.12:m===3?.28:.39;
            const a=clamp(coverage*neutral*spec*field*strength);
            const p=m<3?softPanel.data:polished.data;
            // Take the colour of the photograph with a cool overhead white point.
            p[k]=160+Math.min(55,source[k]*.32);
            p[k+1]=175+Math.min(55,source[k+1]*.32);
            p[k+2]=183+Math.min(55,source[k+2]*.32);
            p[k+3]=Math.round(a*255);
          }
        }
        for(const [i,p] of [softPanel,polished].entries()){
          const c=make(width,height);c.getContext('2d').putImageData(p,0,0);
          c.style.cssText='position:absolute;display:block;pointer-events:none;mix-blend-mode:screen;opacity:0;left:'+100*r.x/iw+'%;top:'+100*r.y/ih+'%;width:'+100*sw/iw+'%;height:'+100*sh/ih+'%;';
          result[i].push(c);
        }
      }
      return result;
    }
    function illuminate(stamps,offset,strength) {
      const side=offset<0?0:2,a=Math.abs(offset);
      for(let i=0;i<stamps.length;i++){
        const opacity=i===1?(1-a)*strength:i===side?a*strength:0;
        stamps[i].style.opacity=opacity.toFixed(3);
      }
    }
    function draw({t,portrait,baseArt,lampsOn,beamLeft,beamRight}) {
      if(!baseArt||!(baseArt.naturalWidth||baseArt.width)||!(baseArt.naturalHeight||baseArt.height)){clear();return;}
      if(parked){
        for(const axis of ['left','top','width','height']) {
          const value=parked.style[axis]||plate.style[axis];
          if(layer.style[axis]!==value)layer.style[axis]=value;
        }
      }
      const narrow=Boolean(portrait);
      if(art!==baseArt||view!==narrow){
        art=baseArt;view=narrow;layer.replaceChildren();groups=[];
        const version=++revision;
        register(art,narrow,version).then(stamps=>{
          if(version!==revision||!stamps.length)return;
          groups=stamps;layer.append(...groups[0],...groups[1]);
        });
      }
      if(!groups.length){clear();return;}
      const time=reduce.matches?0:(Number.isFinite(t)?t:0);
      const beam=lampsOn?clamp(((beamLeft??1)+(beamRight??1))*.5):0;
      layer.style.display='block';
      const sheet=.79*Math.sin(time*.39-.44)+.18*Math.sin(time*.17+.9);
      const glint=.71*Math.sin(time*.49+.47)+.27*Math.sin(time*.29-1.6);
      illuminate(groups[0],sheet,.73+.19*beam+.075*Math.sin(time*.29));
      illuminate(groups[1],glint,.65+.23*beam+.095*Math.sin(time*.37+.82));
    }
    function clear(){layer.style.display='none';}
    return {draw,clear};
  };
})();
