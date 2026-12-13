// The original M4 camera is sampled 60 times per second of film, but a
// finger can travel much less than one film frame per display refresh.
// Resolve that fractional camera position on the GPU. Sampling is stateless
// so a reversal follows exactly the path it took on the way in.
(() => {
  'use strict';
  const shader = `
    struct Lens { frame:vec4f, tile:vec4f }
    @group(0) @binding(0) var<uniform> lens:Lens;
    @group(0) @binding(1) var linearClamp:sampler;
    @group(0) @binding(2) var before:texture_external;
    @group(0) @binding(3) var after:texture_external;
    @group(0) @binding(4) var field:texture_2d<f32>;
    @vertex fn screen(@builtin(vertex_index) i:u32) -> @builtin(position) vec4f {
      return vec4f(select(-1.,3.,i==1u),select(-1.,3.,i==2u),0.,1.);
    }
    fn velocity(uv:vec2f) -> vec2f {
      let p = clamp(uv*lens.tile.zw, vec2f(.5),lens.tile.zw-.5);
      let lookup = (lens.tile.xy+p)/vec2f(textureDimensions(field));
      let q = textureSampleLevel(field,linearClamp,lookup,0.).rg*255.-128.;
      return q*abs(q)*.01*lens.frame.xy;
    }
    @fragment fn image(@builtin(position) pos:vec4f) -> @location(0) vec4f {
      let uv = pos.xy*lens.frame.xy;
      let t = lens.frame.z;
      if (t==0.) { return textureSampleBaseClampToEdge(before,linearClamp,uv); }
      // The measured flow lives at the midpoint of the exposure. Project
      // both input frames back to that location before sampling the image.
      let v = velocity(uv + velocity(uv)*(.5-t));
      let source = uv-t*v;
      let dest = uv+(1.-t)*v;
      let a = textureSampleBaseClampToEdge(before,linearClamp,source).rgb;
      let b = textureSampleBaseClampToEdge(after,linearClamp,dest).rgb;
      // Favour the closer exposure on disocclusion or a passing light.
      let delta = abs(a-b);
      let mismatch = smoothstep(.05,.23,max(max(delta.r,delta.g),delta.b));
      var weight = mix(t,smoothstep(.22,.78,t),mismatch);
      if (any(source<vec2f(0)) || any(source>vec2f(1))) { weight=1.; }
      if (any(dest<vec2f(0)) || any(dest>vec2f(1))) { weight=0.; }
      return vec4f(mix(a,b,weight),1.);
    }`;
  let shared,adapterTask, available=false;
  window.addEventListener('ap-motion-warm',()=>{available=true;},{once:true});
  window.apCameraAdapter = ()=>adapterTask ??= navigator.gpu?.requestAdapter();
  const handles = new Set();
  async function pipeline() {
    const adapter = await window.apCameraAdapter();
    if (!adapter || adapter.isFallbackAdapter || adapter.info?.isFallbackAdapter) return null;
    const device = await adapter.requestDevice();
    if (!device.importExternalTexture) { device.destroy(); return null; }
    const stop = () => { shared=Promise.resolve(null); for (const reset of [...handles]) reset(); };
    device.lost.then(stop);
    device.addEventListener('uncapturederror',stop);
    const format = navigator.gpu.getPreferredCanvasFormat();
    const module = device.createShaderModule({code:shader});
    const pipe = await device.createRenderPipelineAsync({
      layout:'auto', vertex:{module,entryPoint:'screen'},
      fragment:{module,entryPoint:'image',targets:[{format}]},
      primitive:{topology:'triangle-list'}
    });
    const sampler = device.createSampler({magFilter:'linear',minFilter:'linear'});
    return {device,format,pipe,sampler};
  }
  function loadField(file,signal) {
    // Leave the main thread and the video decode queues out of unpacking.
    return new Promise(resolve=>{
      const worker = new Worker('camera-feed.js');
      const cancel=()=>finish(null);
      const timer=setTimeout(cancel,16000);
      function finish(data){
        clearTimeout(timer);
        signal.removeEventListener('abort',cancel);
        worker.terminate();
        resolve(data);
      }
      signal.addEventListener('abort',cancel,{once:true});
      worker.onmessage=e=>finish(e.data);
      worker.onerror=event=>{event.preventDefault();cancel();};
      worker.onmessageerror=cancel;
      worker.postMessage(file);
    });
  }
  // WebGL2 can upload a VideoFrame too. Use the same map on browsers
  // without WebGPU. Keep only two re-usable textures for the film.
  function glLens(base,data,signal,reset) {
    const canvas=base.cloneNode(false);
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,
      failIfMajorPerformanceCaveat:true,powerPreference:'low-power'});
    if (!gl || gl.isContextLost()) return;
    const program=gl.createProgram();
    const release=gl.getExtension('WEBGL_lose_context');
    const slots=[];
    const target=gl.TEXTURE_2D;
    let closed=false;
    function close(){
      if (closed) return;
      closed=true;
      canvas.removeEventListener('webglcontextlost',reset);
      gl.deleteProgram(program);
      for(const slot of slots)gl.deleteTexture(slot.tex);
      if (!gl.isContextLost()) release?.loseContext();
    }
    function attach(kind,code) {
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,code);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    function allocate(width,height,format) {
      const unit=slots.length;
      const tex=gl.createTexture();
      const slot={unit,tex,frame:null};
      slots.push(slot);
      gl.activeTexture(gl.TEXTURE0+unit);
      gl.bindTexture(target,tex);
      gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texStorage2D(target,1,format,width,height);
      return slot;
    }
    const {w,h,cols,rows,nx,ny}=data;
    try {
      attach(gl.VERTEX_SHADER,glVertex);
      attach(gl.FRAGMENT_SHADER,glImage);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error('Camera pipeline unavailable');
      gl.useProgram(program);
      gl.viewport(0,0,w,h);
      gl.disable(gl.BLEND);
      gl.disable(gl.DITHER);
      const f0=allocate(w,h,gl.RGBA8), f1=allocate(w,h,gl.RGBA8);
      allocate(nx*cols,ny*rows,gl.RG8);
      gl.texSubImage2D(target,0,0,0,nx*cols,ny*rows,gl.RG,gl.UNSIGNED_BYTE,data.grid);
      const loc=name=>gl.getUniformLocation(program,name);
      const tile=loc('tile'),time=loc('t'),first=loc('leftFilm'),last=loc('rightFilm');
      gl.uniform1i(loc('field'),2);
      gl.uniform2f(loc('scale'),1/w,1/h);
      function update(slot,frame) {
        if (slot.frame===frame) return;
        gl.activeTexture(gl.TEXTURE0+slot.unit);
        gl.texSubImage2D(target,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,frame);
        slot.frame=frame;
      }
      let checked=false;
      function draw(a,b,k,t) {
        if(closed || signal.aborted)return;
        const left=(f1.frame===a || (f0.frame===b && a!==b))?f1:f0;
        const right=a===b?left:left===f0?f1:f0;
        update(left,a);
        update(right,b);
        gl.uniform1i(first,left.unit);
        gl.uniform1i(last,right.unit);
        gl.uniform4f(tile,(k%nx)*cols,Math.floor(k/nx)*rows,cols,rows);
        gl.uniform1f(time,t);
        gl.drawArrays(gl.TRIANGLES,0,3);
        // Validate the first import only. Older players can decode H.264
        // but reject a direct VideoFrame as the source of a texture.
        if (!checked && gl.getError()!==gl.NO_ERROR) throw Error('No camera upload');
        checked=true;
      }
      canvas.dataset.motion='webgl';
      canvas.addEventListener('webglcontextlost',reset,{once:true});
      return {canvas,draw,close,rest:()=>{f0.frame=f1.frame=null;}};
    } catch { close(); }
  }
  const glVertex=`#version 300 es
    void main(){
      gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
    }`;
  const glImage=`#version 300 es
    precision highp float;
    uniform sampler2D leftFilm,rightFilm,field;
    uniform vec2 scale;
    uniform vec4 tile;
    uniform float t;
    out vec4 result;
    vec2 velocity(vec2 uv){
      vec2 p=clamp(uv*tile.zw,vec2(.5),tile.zw-.5);
      vec2 q=texture(field,(tile.xy+p)/vec2(textureSize(field,0))).rg*255.-128.;
      return q*abs(q)*.01*scale;
    }
    void main(){
      vec2 uv=gl_FragCoord.xy*scale;
      uv.y=1.-uv.y;
      if(t==0.){result=texture(leftFilm,uv);return;}
      vec2 v=velocity(uv+velocity(uv)*(.5-t));
      vec2 s=uv-t*v,d=uv+(1.-t)*v;
      vec3 a=texture(leftFilm,s).rgb,b=texture(rightFilm,d).rgb;
      vec3 diff=abs(a-b);
      float mismatch=smoothstep(.05,.23,max(max(diff.r,diff.g),diff.b));
      float weight=mix(t,smoothstep(.22,.78,t),mismatch);
      if(any(lessThan(s,vec2(0.)))||any(greaterThan(s,vec2(1.))))weight=1.;
      if(any(lessThan(d,vec2(0.)))||any(greaterThan(d,vec2(1.))))weight=0.;
      result=vec4(mix(a,b,weight),1.);
    }`;

  window.createCameraMotion = async function(url, base, count, signal, reset) {
    const file = /\/(road|departure)-(tall|wide)\.mp4$/.exec(url);
    if (!file || (!navigator.gpu && !window.WebGL2RenderingContext) || !window.Worker || !window.DecompressionStream ||
        navigator.connection?.saveData || reducedTransfer.matches || signal.aborted) return;
    // Keep pipeline compilation out of the AP morph and the first decode.
    if (!available && document.getElementById('drive')?.dataset.phase==='eyes') {
      await new Promise(resolve=>{
        const ready=()=>{
          window.removeEventListener('ap-motion-warm',ready);
          signal.removeEventListener('abort',ready);
          resolve();
        };
        window.addEventListener('ap-motion-warm',ready,{once:true});
        signal.addEventListener('abort',ready,{once:true});
      });
      if (signal.aborted) return;
    }
    const engine=await (shared ??= pipeline().catch(()=>null));
    if ((!engine && !window.WebGL2RenderingContext) || signal.aborted) return;
    const data=await loadField(file[1]+'-'+file[2]+'.bin',signal);
    if (!data || signal.aborted || data.count!==count-1 || data.w!==base.width || data.h!==base.height) return;
    if (!engine) return glLens(base,data,signal,reset);
    const {device,format,pipe,sampler} = engine;
    const canvas=base.cloneNode(false);
    canvas.dataset.motion='continuous';
    const context=canvas.getContext('webgpu');
    if(!context)return;
    context.configure({device,format,alphaMode:'opaque'});
    const {cols,rows,nx,ny}=data;
    const size=[cols*nx,rows*ny];
    const field=device.createTexture({size,format:'rg8unorm',usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING});
    device.queue.writeTexture({texture:field},data.grid,{bytesPerRow:size[0]*2},size);
    const view=field.createView();
    const uniform=device.createBuffer({size:32,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
    const values=new Float32Array([1/base.width,1/base.height,0,0,0,0,cols,rows]);
    const bindings=pipe.getBindGroupLayout(0);
    const textures=new WeakMap();
    function texture(source) {
      if (!textures.has(source)) textures.set(source,device.importExternalTexture({source}));
      return textures.get(source);
    }
    let a,b,group;
    function draw(left,right,k,t) {
      if (a!==left || b!==right) {
        a=left; b=right;
        group=device.createBindGroup({layout:bindings,entries:[
          {binding:0,resource:{buffer:uniform}}, {binding:1,resource:sampler},
          {binding:2,resource:texture(a)}, {binding:3,resource:texture(b)}, {binding:4,resource:view}
        ]});
      }
      values[2]=t;
      values[4]=(k%nx)*cols;
      values[5]=Math.floor(k/nx)*rows;
      device.queue.writeBuffer(uniform,0,values);
      const encoder=device.createCommandEncoder();
      const pass=encoder.beginRenderPass({colorAttachments:[{
        view:context.getCurrentTexture().createView(),loadOp:'clear',clearValue:[0,0,0,1],storeOp:'store'
      }]});
      pass.setPipeline(pipe);
      pass.setBindGroup(0,group);
      pass.draw(3);
      pass.end();
      device.queue.submit([encoder.finish()]);
    }
    const rest=()=>{ a=b=group=null; };
    function close(){
      handles.delete(reset);
      rest(); field.destroy(); uniform.destroy();
      context.unconfigure();
    }
    handles.add(reset);
    return {canvas,draw,rest,close};
  };
})();
