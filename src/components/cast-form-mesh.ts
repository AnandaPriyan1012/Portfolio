/** A closed, pleated metal band wound twice around a three-lobed centreline. */
type Vec = [number, number, number];
const TAU = Math.PI * 2;
const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a: Vec, n: number): Vec => [a[0] * n, a[1] * n, a[2] * n];
const unit = (a: Vec): Vec => scale(a, 1 / Math.max(Math.hypot(...a), 1e-7));
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0],
];
const signedPow = (n: number, exp: number) => Math.sign(n) * Math.pow(Math.abs(n), exp);

function axis(t: number): Vec {
  const radius = 1.18 + .52 * Math.cos(3 * t + .17) + .055 * Math.sin(t - .25);
  return [
    1.02 * radius * Math.cos(2 * t), radius * Math.sin(2 * t),
    .64 * Math.sin(3 * t + .17) + .095 * Math.cos(t + .65),
  ];
}

export function createCastMesh() {
  const length = 276;
  const section = 142;
  const loop = (i: number, n: number) => (i + n) % n;
  const axes = Array.from({ length }, (_, i) => axis(TAU * i / length));
  const points: Vec[] = [];
  const pleats: number[] = [];
  for (let i = 0; i < length; i++) {
    const t = TAU * i / length;
    const along = unit(sub(axes[loop(i + 1, length)], axes[loop(i - 1, length)]));
    const outward: Vec = [Math.cos(2 * t), Math.sin(2 * t), 0];
    const up = unit(cross(along, outward));
    const side = unit(cross(up, along));
    const twist = .52 + .78 * Math.sin(3 * t + .7) + .28 * Math.cos(2 * t - .5);
    const broad = add(scale(side, Math.cos(twist)), scale(up, Math.sin(twist)));
    const thin = cross(along, broad);
    const halfWidth = .33 + .07 * Math.cos(3 * t + .4) + .04 * Math.sin(t - .15);
    const halfHeight = .134 + .017 * Math.sin(2 * t + .7);
    for (let j = 0; j < section; j++) {
      const v = TAU * j / section;
      const u = signedPow(Math.cos(v), .85);
      const face = signedPow(Math.sin(v), .67);
      // Long flutes follow the band continuously around all three crossings.
      const groove = .5 + .5 * Math.cos((u * 3.45 + .14 * Math.sin(3 * t + .3)) * TAU);
      const shoulder = Math.pow(Math.abs(face), 1.65);
      const gauge = halfHeight + .0085 * groove * shoulder;
      points.push(add(axes[i], add(scale(broad, halfWidth * u), scale(thin, face * gauge))));
      pleats.push(groove * shoulder);
    }
  }

  const vertices = new Float32Array(length * section * 8);
  const indices = new Uint16Array(length * section * 6);
  for (let i = 0; i < length; i++) {
    const next = loop(i + 1, length), prev = loop(i - 1, length);
    for (let j = 0; j < section; j++) {
      const j1 = loop(j + 1, section), j0 = loop(j - 1, section);
      const id = i * section + j, b = next * section + j, c = next * section + j1, d = i * section + j1;
      const p = points[id];
      const normal = unit(cross(sub(points[d], points[i * section + j0]), sub(points[b], points[prev * section + j])));
      // Diffuse occlusion from neighboring folds, baked once in object space.
      let occlusion = 0;
      for (let k = 0; k < length; k += 6) {
        const delta = Math.abs(k - i);
        if (Math.min(delta, length - delta) < 15) continue;
        const a = axes[k];
        const x = a[0] - p[0], y = a[1] - p[1], z = a[2] - p[2];
        const dist2 = x*x + y*y + z*z;
        if (dist2 > 1.8) continue;
        const facing = Math.max(0, (normal[0]*x + normal[1]*y + normal[2]*z) / Math.sqrt(dist2));
        occlusion += facing * Math.max(0, 1.34 - Math.sqrt(dist2)) * .068 / (.27 + dist2);
      }
      vertices.set([...p, ...normal, Math.max(.37, 1 - occlusion), pleats[id]], id * 8);
      indices.set([id, d, b, d, c, b], id * 6);
    }
  }
  return { vertices, indices };
}
