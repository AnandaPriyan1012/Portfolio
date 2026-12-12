'use strict';
const $=id=>document.getElementById(id);
const shots=[
 {name:'garage door',fps:30,count:108,first:0,wipe:36,title:'The door weighed nothing.',copy:'It opened like a PowerPoint transition. Watch the locks let go and the light creep under the seal before nine panels fold overhead.'},
 {name:'paint',fps:30,count:108,first:46,wipe:51,title:'Matte black ate half the car.',copy:'I wanted the M4 black. I also wanted to see it. So I kept the paint dark and let the ceiling lights trace the roof and wheel arches.'},
 {name:'mirrors',fps:24,count:62,first:40,wipe:43,title:'Who even checks the mirrors?',copy:'Me, apparently. The first ones were black. Now a tiny version of the tunnel runs in the glass, so the lights fall away as you drive.'}
];
const buttons=[...document.querySelectorAll('[data-choice]')];
const posters=buttons.map(btn=>btn.querySelector('img'));
const early=$('old').getContext('2d',{alpha:false}),late=$('new').getContext('2d',{alpha:false});
const W=1088,H=680;
let idx=-1,media,serial=0,raf=0,scheduled,n=0,hasMoved=false,wantsPlay=false;
const clips=["departure-comp.mp4","pass-comp.mp4","road-comp.mp4"];
const padded=v=>String(v).padStart(3,'0');
const frameUI=i=>{
 const info=shots[idx],last=info.count-1;
 n=Math.max(0, Math.min(last,i));
 $('track').value=n;
 $('track').setAttribute('aria-valuetext','Frame '+(n+1)+' of '+info.count);
 $('track').parentNode.style.setProperty('--pos',n/last*100+'%');
 $('frame').textContent=padded(n+1)+' / '+padded(info.count);
};
function draw(source){
 early.drawImage(source,0,0,W,H,0,0,W,H);
 late.drawImage(source,0,H,W,H,0,0,W,H);
}
function blend(){
 const amt=Number($('wipe').value);
 $('picture').style.setProperty('--split',amt+'%');
 $('wipe').setAttribute('aria-valuetext',amt+'% earlier, '+(100-amt)+'% final');
 $('cursor').firstChild.style.left=amt<=5?'22px':amt>=95?'-22px':'50%';
}
function state(playing){
 wantsPlay=playing;
 $('play').classList.toggle('playing',playing);
 const label=playing?'Pause':n===shots[idx].count-1?'Replay':'Play';
 $('play').ariaLabel=label+' shot';
 $('playtext').textContent=label;
}
let needsFrames=null,lastRequested=-1;
const pages=new Map();
function sheet(batch){
 const path='frames/'+['departure','pass','road'][idx]+'-'+batch+'.webp';
 if(!pages.has(path)){
  const img=new Image();
  img.src=path;
  pages.set(path,img);
 }
 return pages.get(path);
}
function readFrame(number) {
 const generation=serial,batch=Math.floor(number/9),slot=number%9;
 const img=sheet(batch);
 lastRequested=number;
 if((batch+1)*9<shots[idx].count)sheet(batch+1);
 if(pages.size>3)for(const [src,node] of pages){
   if(node!==img&&node!==sheet(Math.min(Math.floor((shots[idx].count-1)/9),batch+1))){pages.delete(src);if(pages.size<=3)break}
 }
 const place=()=>{
   if(lastRequested!==number||generation!==serial||!img.naturalWidth)return;
   const sx=(slot%3)*640,sy=Math.floor(slot/3)*800;
   early.drawImage(img,sx,sy,640,400,0,0,W,H);
   late.drawImage(img,sx,sy+400,640,400,0,0,W,H);
 };
 if(img.complete)place();
 else {img.onload=place;img.onerror=()=>{if(serial===generation)problem()}}
}
function movieFrame(v,frame){
 if(needsFrames===null){
  const t=document.createElement('canvas');t.width=t.height=2;
  const test=t.getContext('2d');
  test.fillStyle='#ff00ff';test.fillRect(0,0,2,2);
  try{
   test.drawImage(v,0,0,2,2);
   const pixel=test.getImageData(0,0,1,1).data;
   needsFrames=pixel[0]===255&&pixel[1]===0&&pixel[2]===255;
  }catch{needsFrames=true}
 }
 if(needsFrames){
  readFrame(frame);
  if(wantsPlay&&!v.paused){v.pause();frameRun()}
 }else draw(v);
}
function render(v,stamp){
 if(media!==v||v.readyState<2||v.seeking||$('track').matches(':active'))return;
 frameUI(Math.round((stamp??v.currentTime)*shots[idx].fps));movieFrame(v,n);
}
function loop(v) {
 if(v!==media||!wantsPlay||needsFrames)return;
 if(v.requestVideoFrameCallback){
   if(scheduled!=null)v.cancelVideoFrameCallback?.(scheduled);scheduled=v.requestVideoFrameCallback((_,meta)=>{if(v!==media||!wantsPlay)return;render(v,meta.mediaTime);loop(v)});
 } else {
   cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{if(v===media&&wantsPlay){render(v);loop(v)}});
 }
}
function pause(){
 cancelAnimationFrame(raf);if(scheduled!=null)media?.cancelVideoFrameCallback?.(scheduled);scheduled=null;
 if(media)media.pause();
 state(false);
}
function frameRun(){
 cancelAnimationFrame(raf);
 const first=n,begin=performance.now(),{fps,count}=shots[idx];
 const step=now=>{
  if(!wantsPlay)return;
  const next=Math.min(count-1,first+Math.floor(Math.max(0,now-begin)*fps/1000));
  if(n!==next){frameUI(next);readFrame(next)}
  if(next===count-1)state(false);else raf=requestAnimationFrame(step);
 };
 readFrame(first);raf=requestAnimationFrame(step);
}
function fallback(){
 if(needsFrames)return;
 needsFrames=true;
 if(wantsPlay)frameRun();else readFrame(n);
}
function problem(){
 pause();$('fault').textContent='Motion unavailable in this browser. Drag the line to compare the two renders.';$('fault').hidden=false;
 $('play').disabled=$('track').disabled=true;
 draw(posters[idx]);frameUI(shots[idx].first);
}
function select(i) {
 if(idx===i)return;
 serial++;pages.clear();lastRequested=-1;
 if(media){pause();media.removeAttribute('src');media.load();media=null}
 idx=i;
 const info=shots[i],version=serial;
 buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
 $('scene').setAttribute('aria-label','Earlier and final '+info.name+' shots');
 $('num').textContent='0'+(i+1);$('line').textContent=info.title;$('reason').textContent=info.copy;
 $('track').max=info.count-1;$('track').disabled=$('play').disabled=false;$('fault').hidden=true;
 $('picture').style.setProperty('--crop',['-12%','-30%','-53%'][i]);$('wipe').value=info.wipe;blend();frameUI(info.first);state(false);hasMoved=false;
 const poster=posters[i];
 function ready(){if(version===serial&&!hasMoved)draw(poster)}
 if(poster.complete&&poster.naturalWidth)ready();else poster.addEventListener('load',ready,{once:true});
}
function getVideo() {
 if(media)return media;
 const v=document.createElement('video');
 media=v;v.muted=true;v.playsInline=true;v.preload='auto';v.disablePictureInPicture=true;
 v.onplaying=()=>{if(media===v&&wantsPlay)loop(v)};
 v.onended=()=>{if(media===v){render(v);frameUI(shots[idx].count-1);pause()}};
 v.onseeked=()=>{if(media===v&&!wantsPlay&&!needsFrames&&v.readyState>=2)movieFrame(v,n)};
 v.onerror=()=>{if(media===v)fallback()};
 v.src=clips[idx];
 return v;
}
function play(){
 if(wantsPlay){pause();return}
 if($('play').disabled)return;
 if(needsFrames){
   if(!hasMoved||n===shots[idx].count-1)frameUI(0);
   hasMoved=true;state(true);frameRun();return;
 }
 const v=getVideo();
 if(!hasMoved||n===shots[idx].count-1){frameUI(0);v.currentTime=0}
 hasMoved=true;state(true);
 v.play().catch(err=>{if(media===v&&wantsPlay&&err.name!=='AbortError')fallback()});
}
function seek(){
 const to=Number($('track').value);
 const v=getVideo();hasMoved=true;
 pause();frameUI(to);state(false);
 if(needsFrames){readFrame(n);return}v.currentTime=(n+.06)/shots[idx].fps;
}
function zoom(on) {
 document.body.classList.toggle('big',on);
 $('expand').setAttribute('aria-expanded',String(on));
 $('expand').setAttribute('aria-label',on?'Exit enlarged comparison':'Enlarge comparison');
 document.querySelectorAll('header,.lead,.choices,#note,footer').forEach(el=>el.inert=on);
}
buttons.forEach((b,i)=>b.onclick=()=>select(i));
$('wipe').oninput=blend;$('play').onclick=play;
$('track').oninput=seek;
$('expand').onclick=()=>zoom(!document.body.classList.contains('big'));
document.querySelector('.credits').onclick=()=>{pause();$('credits').showModal()};
document.addEventListener('keydown',e=>{
 if($('credits').open||e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.key==='Escape'&&document.body.classList.contains('big')){e.preventDefault();zoom(false);$('expand').focus()}
 if(e.code==='Space'&&!e.target.closest('button,input,a')){e.preventDefault();if(!e.repeat)play()}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('pagehide',pause);
select(0);
