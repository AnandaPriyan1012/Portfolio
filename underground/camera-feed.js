// Keep completion of multi-megabyte camera transfers away from input and
// animation callbacks. Only the two local, single-track camera files are valid.
'use strict';
async function readMotion(file){
  const r=await fetch('./garage/art/'+file,{priority:'low',mode:'same-origin'});
  if(!r.ok)throw Error('Motion unavailable');
  const bytes=await r.arrayBuffer(),header=new DataView(bytes);
  const cols=header.getUint8(4),rows=header.getUint8(5),mode=header.getUint8(6);
  const count=header.getUint16(8,true),w=header.getUint16(10,true),h=header.getUint32(12,true);
  if(header.getUint32(0)!==0x41505631 || !cols || !rows || cols>64 || rows>64 ||
     mode>2 || ![180,884].includes(count)) throw Error('Unrecognised camera data');
  const size=cols*rows*2;
  const stream=new Blob([new Uint8Array(bytes,16)]).stream().pipeThrough(new DecompressionStream('gzip'));
  const raw=new Uint8Array(size*count);
  let at=0;
  const reader=stream.getReader();
  while(true){
    const {value,done}=await reader.read();
    if(done)break;
    if(at+value.length>raw.length){reader.cancel();throw Error('Motion overflow');}
    raw.set(value,at);at+=value.length;
  }
  if(at!==raw.length)throw Error('Incomplete motion');
  if(mode===2)for(let j=size;j<raw.length;j++)raw[j]+=raw[j-size];
  const nx=count>200?32:16,ny=Math.ceil(count/nx);
  const stride=cols*2;
  const grid=new Uint8Array(size*nx*ny);
  for(let i=0;i<count;i++)for(let row=0;row<rows;row++){
    const src=i*size+row*stride;
    if(mode===1)for(let j=src+2;j<src+stride;j++)raw[j]+=raw[j-2];
    const dest=(Math.floor(i/nx)*rows*nx+row*nx+i%nx)*stride;
    grid.set(raw.subarray(src,src+stride),dest);
  }
  self.postMessage({cols,rows,nx,ny,grid,w,h,count},[grid.buffer]);
}
self.onmessage = async ({data}) => {
  if (/^(?:departure|road)-(?:wide|tall)\.bin$/.test(data)) {
    try {await readMotion(data);} catch {self.postMessage(null);}
    return;
  }
  if (!/^(?:departure|road)-(?:wide|tall)\.mp4$/.test(data)) return;
  try {
    const response = await fetch('./garage/art/'+data, {
      priority:data.startsWith('departure') ? 'high' : 'low',
      mode:'same-origin'
    });
    const {body, status} = response;
    if (!body) throw Error('No camera body');
    self.postMessage({body,status,headers:[...response.headers]},[body]);
  } catch {
    self.postMessage(null);
  }
};

