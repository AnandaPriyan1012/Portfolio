import type { createCastMesh } from './cast-form-mesh';
type Mesh = ReturnType<typeof createCastMesh>;
const lightingUrl = new URL('./cast-form-light.webp', import.meta.url).href;

// An original 512×256 linear-light panorama of five studio softboxes, encoded
// as sqrt(radiance / 4). Every finish reflects the same fixed lighting rig.
let illumination: Promise<HTMLImageElement> | undefined;
export function loadCastLighting() {
  if (!illumination) {
    const image = new Image();
    image.src = lightingUrl;
    illumination = image.decode().then(() => image).catch(error => {
      illumination = undefined;
      throw error;
    });
  }
  return illumination;
}

// Build and shade geometry once off-thread. Cache the settled result (including
// unavailable workers) so remounts never retry an unsupported graphics path.
let prepared: Promise<Mesh> | undefined;
export function loadCastMesh() {
  if (!prepared) prepared = new Promise<Mesh>((resolve, reject) => {
    const worker = new Worker(new URL('./cast-form-worker.ts', import.meta.url), { type: 'module' });
    const finish = () => { clearTimeout(timeout); worker.terminate(); };
    const fail = () => { finish(); reject(new Error('The sculpture mesh is unavailable')); };
    const timeout = window.setTimeout(fail, 15000);
    worker.onmessage = (event: MessageEvent<Mesh>) => { finish(); resolve(event.data); };
    worker.onerror = fail;
    worker.onmessageerror = fail;
  });
  return prepared;
}

const vertexSource = `
  precision highp float;
  attribute vec3 aPosition;
  attribute vec3 aNormal;
  attribute vec2 aFinish;
  uniform vec2 uAspect;
  uniform mat3 uModel;
  varying vec3 normal;
  varying vec3 surface;
  varying vec2 finish;
  void main() {
    surface = uModel * aPosition;
    surface.x -= .17;
    normal = uModel * aNormal;
    finish = aFinish;
    // Perspective at a fixed focal distance. Preserve scale on narrow screens.
    float w = 7.6 - surface.z;
    gl_Position = vec4(surface.xy * uAspect, 5.5 - surface.z * 1.1, w);
  }`;

const fragmentSource = `
  precision highp float;
  uniform vec2 uMetal;
  varying vec3 normal;
  varying vec3 surface;
  varying vec2 finish;
  uniform sampler2D uStudio;
  void main() {
    vec3 n = normalize(normal);
    vec3 eye = normalize(vec3(0.,0.,7.6)-surface);
    vec3 r = reflect(-eye,n);
    float facing = max(0.,dot(n,eye));
    vec2 uv = vec2(.5+atan(r.z,r.x)/6.2831853,acos(clamp(r.y,-1.,1.))/3.1415927);
    vec3 encoded = texture2D(uStudio,uv).rgb;
    vec3 environment = 4. * encoded * encoded;
    vec3 base = mix(vec3(.84,.82,.80),vec3(1.00,.57,.22),uMetal.x);
    base = mix(base,vec3(.15,.18,.22),uMetal.y);
    vec3 conductor = mix(base,vec3(.95,.93,.94),pow(1.-facing,3.5));
    float wrap = .5+.5*dot(n,normalize(vec3(-.8,1.,1.2)));
    vec3 metal = environment * conductor + vec3(.096,.092,.089) * (wrap*.78+.22);
    metal *= mix(finish.x*finish.x,finish.x,.28) * (.93+.07*finish.y);
    // A soft filmic shoulder keeps adjacent silver and champagne glints legible.
    vec3 mapped = metal*(2.51*metal+.03)/(metal*(2.43*metal+.59)+.14);
    gl_FragColor = vec4(pow(clamp(mapped,0.,1.),vec3(1./2.2)),1.);
  }`;

export function createCastRenderer(canvas: HTMLCanvasElement, light: TexImageSource, geometry: Mesh) {
  const gl = canvas.getContext('webgl', { alpha:true, antialias:true, depth:true,
    premultipliedAlpha:true, preserveDrawingBuffer:false, powerPreference:'low-power' });
  if (!gl) return null;
  const shader = (type: number, source: string) => {
    const result = gl.createShader(type);
    if (!result) return null;
    gl.shaderSource(result, source);
    gl.compileShader(result);
    if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) { gl.deleteShader(result); return null; }
    return result;
  };
  const vs = shader(gl.VERTEX_SHADER, vertexSource), fs = shader(gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  if (!vs || !fs || !program) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    if (program) gl.deleteProgram(program);
    return null;
  }
  gl.attachShader(program,vs);
  gl.attachShader(program,fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) { gl.deleteProgram(program); return null; }
  const vertices = gl.createBuffer(), indices = gl.createBuffer();
  if (!vertices || !indices) {
    gl.deleteBuffer(vertices); gl.deleteBuffer(indices); gl.deleteProgram(program); return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
  gl.bufferData(gl.ARRAY_BUFFER,geometry.vertices,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,geometry.indices,gl.STATIC_DRAW);
  for (const [name, size, offset] of [['aPosition',3,0],['aNormal',3,12],['aFinish',2,24]] as const) {
    const slot = gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot,size,gl.FLOAT,false,32,offset);
  }
  const aspect = gl.getUniformLocation(program,'uAspect');
  const rotation = gl.getUniformLocation(program,'uModel');
  const model = new Float32Array(9);
  const texture = gl.createTexture();
  if (!texture) { gl.deleteBuffer(vertices); gl.deleteBuffer(indices); gl.deleteProgram(program); return null; }
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,light);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.uniform1i(gl.getUniformLocation(program,'uStudio'),0);
  const metal = gl.getUniformLocation(program,'uMetal');
  const count = geometry.indices.length;
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const device = debug ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : '';
  const software = /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(device);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0,0,0,0);
  function draw(width: number,height: number,yaw = 0,pitch = 0,roll = 0,gold = 0,graphite = 0) {
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    gl!.viewport(0,0,width,height);
    gl!.clear(gl!.COLOR_BUFFER_BIT|gl!.DEPTH_BUFFER_BIT);
    const fit = Math.min(width,height)*3.67;
    gl!.uniform2f(aspect,fit/width,fit/height);
    const x = -.04+pitch, y = -.66+yaw, z = -.34+roll;
    const sx = Math.sin(x), cx = Math.cos(x), sy = Math.sin(y), cy = Math.cos(y), sz = Math.sin(z), cz = Math.cos(z);
    // Column-major Rz · Rx · Ry, shared by positions and normals.
    model.set([cz*cy-sz*sx*sy, sz*cy+cz*sx*sy, -cx*sy, -sz*cx, cz*cx, sx,
      cz*sy+sz*sx*cy, sz*sy-cz*sx*cy, cx*cy]);
    gl!.uniformMatrix3fv(rotation,false,model);
    gl!.uniform2f(metal,gold,graphite);
    gl!.drawElements(gl!.TRIANGLES,count,gl!.UNSIGNED_SHORT,0);
  }
  return { draw, motionPixelLimit: software ? 600 : 1120, dispose(releaseContext = false) {
    gl.deleteBuffer(vertices); gl.deleteBuffer(indices); gl.deleteTexture(texture); gl.deleteProgram(program);
    if (releaseContext) gl.getExtension('WEBGL_lose_context')?.loseContext();
  } };
}
