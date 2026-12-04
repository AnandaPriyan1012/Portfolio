import { makeFeatureModel, POINTS, STRIDE, type ParticleFeature } from './feature-particle-forms'
export type { ParticleFeature } from './feature-particle-forms'

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const DEPTH = 14,
  SHADES = 14,
  TINTS = 3
const COLORS = SHADES * TINTS
const palette = Array.from({ length: COLORS }, (_, key) => {
  const light = (key % SHADES) / (SHADES - 1)
  const tint = Math.floor(key / SHADES) / (TINTS - 1)
  const steel = [59 + 190 * light, 57 + 189 * light, 68 + 175 * light]
  const enamel = [91 + 164 * light, 35 + 175 * light, 65 + 158 * light]
  return 'rgb(' + steel.map((c, j) => Math.round(c + (enamel[j] - c) * tint)).join(',') + ')'
})

/**
 * Projects solid point models into a transparent canvas. The host supplies each
 * frame and the motion clock, so an idle, hidden or static view costs no frames.
 * morph = source → target, burst = dispersal amplitude; pointer Y is positive down.
 */
export function createParticleStage(canvas: HTMLCanvasElement, initial: ParticleFeature) {
  const ctx = canvas.getContext('2d', { alpha: true })
  if (!ctx) throw new Error('A canvas context is required for particle view')
  const models = new Map<ParticleFeature, Float32Array>()
  const get = (id: ParticleFeature) => {
    let model = models.get(id)
    if (!model) {
      model = makeFeatureModel(id)
      models.set(id, model)
    }
    return model
  }
  let targetId = initial,
    target = get(initial)
  // snapshot is separate from the three original models and survives rapid retargeting.
  const source = target.slice(),
    displayed = target.slice()
  let wasDrawn = false,
    disposed = false
  let width = 0,
    height = 0,
    ratio = 1,
    count = POINTS
  const xs = new Float32Array(POINTS),
    ys = new Float32Array(POINTS),
    sizes = new Float32Array(POINTS)
  const next = new Int16Array(POINTS),
    heads = new Int16Array(DEPTH * COLORS)
  // Stable signed directions split the piece along a narrow, oblique fault.
  const ex = new Float32Array(POINTS),
    ey = new Float32Array(POINTS),
    ez = new Float32Array(POINTS)
  const swirl = new Float32Array(POINTS)
  let seed = 721263
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < POINTS; i++) {
    const a = rand() * Math.PI * 2,
      z = rand() * 2 - 1,
      r = Math.sqrt(1 - z * z),
      w = 0.18 + 0.78 * rand()
    ex[i] = Math.cos(a) * r * w
    ey[i] = Math.sin(a) * r * w
    ez[i] = z * w
    swirl[i] = rand()
  }

  function resize(w: number, h: number, dpr: number) {
    if (disposed) return
    width = Math.max(0, w)
    height = Math.max(0, h)
    ratio = Math.min(clamp(dpr || 1, 0.25, 1.7), 1800 / Math.max(1, width, height))
    const bw = Math.max(1, Math.round(width * ratio)),
      bh = Math.max(1, Math.round(height * ratio))
    if (canvas.width !== bw) canvas.width = bw
    if (canvas.height !== bh) canvas.height = bh
    // A smaller surface needs fewer dots to preserve the same optical weight.
    count = width < 380 ? 3900 : width < 580 ? 5500 : POINTS
  }

  function draw(timeMs: number, morph: number, burst: number, pointerX: number, pointerY: number) {
    if (disposed || !width || !height) return
    const t = clamp(morph, 0, 1),
      b = clamp(burst, 0, 1)
    const time = timeMs * 0.001
    const yaw = clamp(pointerX, -1, 1) * 0.29 + Math.sin(time * 0.42) * 0.043
    const tilt = clamp(pointerY, -1, 1) * 0.16 + Math.sin(time * 0.31) * 0.024
    const cy = Math.cos(yaw),
      sy = Math.sin(yaw),
      cx = Math.cos(tilt),
      sx = Math.sin(tilt)
    const scale = Math.min(width * 0.375, height * 0.443)
    const cx0 = width * 0.5,
      cy0 = height * 0.48
    const dot = clamp(scale * Math.sqrt(POINTS / count) * 0.0076, 0.94, 2.9)
    const phase = Math.sin(time * 1.7),
      wave = Math.cos(time * 1.3)
    ctx!.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx!.clearRect(0, 0, width, height)
    heads.fill(-1)
    // Keep the full geometry snapshot even when the device draws a smaller subset.
    for (let i = 0; i < POINTS; i++) {
      const k = i * STRIDE
      const x = source[k] + (target[k] - source[k]) * t
      const y = source[k + 1] + (target[k + 1] - source[k + 1]) * t
      const z = source[k + 2] + (target[k + 2] - source[k + 2]) * t
      const l = source[k + 3] + (target[k + 3] - source[k + 3]) * t
      const r = source[k + 4] + (target[k + 4] - source[k + 4]) * t
      const size = source[k + 5] + (target[k + 5] - source[k + 5]) * t
      // A transverse split and an angular eddy give the break a direction. Each
      // grain's path remains deterministic when reversing or interrupting progress.
      const side = x * 0.76 + y * 0.27 + z * 0.1 >= 0 ? 1 : -1
      const u = x + b * (ex[i] * 1.18 + side * (0.31 + swirl[i] * 0.27) + phase * 0.24 * y)
      const v = y + b * (ey[i] * 0.64 + side * (0.15 + 0.12 * wave) + 0.13 * (x - y) + 0.13 * swirl[i])
      const w = z + b * (ez[i] * 0.89 + 0.22 * y - 0.13 * x + side * phase * 0.16)
      const luminance = l + (b * 0.065) / 0.84,
        enamel = r + (b * 0.2) / 0.95
      displayed[k] = u
      displayed[k + 1] = v
      displayed[k + 2] = w
      displayed[k + 3] = luminance
      displayed[k + 4] = enamel
      displayed[k + 5] = size
      if (i >= count) continue
      const vx = u * cy + w * sy,
        vz = w * cy - u * sy
      const vy = v * cx - vz * sx,
        depth = vz * cx + v * sx
      const perspective = 3.9 / (3.9 - depth)
      const px = cx0 + vx * scale * perspective,
        py = cy0 - vy * scale * perspective
      if (px < -3 || py < -3 || px > width + 3 || py > height + 3) continue
      const light = clamp(luminance * 0.84 + 0.081 + 0.13 * depth, 0, 1)
      const tone = Math.round(clamp(enamel * 1.9, 0, 2))
      const bin =
        Math.trunc(clamp((depth + 1.1) / 2.2, 0, 0.9999) * DEPTH) * COLORS +
        tone * SHADES +
        Math.round(light * (SHADES - 1))
      sizes[i] = dot * size * perspective * (0.78 + 0.46 * luminance)
      xs[i] = px
      ys[i] = py
      next[i] = heads[bin]
      heads[bin] = i
    }
    // Far to near, grouped by a small material palette instead of reallocating
    // and sorting thousands of objects or changing a fill style per grain.
    for (let bin = 0; bin < heads.length; bin++) {
      if (heads[bin] < 0) continue
      ctx!.fillStyle = palette[bin % COLORS]
      for (let i = heads[bin]; i >= 0; i = next[i]) {
        const s = sizes[i]
        ctx!.fillRect(xs[i] - s / 2, ys[i] - s / 2, s, s)
      }
    }
    wasDrawn = true
  }
  function setFeature(id: ParticleFeature) {
    if (disposed || id === targetId) return
    // Preserve the last burst pose and material when interrupting a transition.
    // The following draw starts at morph=0, burst=0 with this exact silhouette.
    source.set(wasDrawn ? displayed : target)
    targetId = id
    target = get(id)
  }
  function dispose() {
    if (disposed) return
    disposed = true
    models.clear()
    ctx!.setTransform(1, 0, 0, 1, 0, 0)
    ctx!.clearRect(0, 0, canvas.width, canvas.height)
  }
  return { draw, setFeature, resize, dispose }
}
