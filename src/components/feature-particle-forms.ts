/** Project-specific point models in camera-independent coordinates (Y up, Z towards the viewer). */
export type ParticleFeature = 'vantara' | 'cirs' | 'community'
type Point = [x: number, y: number, z: number, light: number, rose: number, size: number]
type XYZ = [number, number, number]
const TAU = Math.PI * 2
export const POINTS = 8192
export const STRIDE = 6

type Pen = (
  x: number,
  y: number,
  z: number,
  light: number,
  rose?: number,
  size?: number,
  keep?: boolean,
) => void

function line(pen: Pen, a: XYZ, b: XYZ, n: number, light: number, rose = 0) {
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1)
    pen(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, light, rose)
  }
}

function rectangle(pen: Pen, corners: XYZ[], n: number, light: number, rose = 0) {
  corners.forEach((a, i) => line(pen, a, corners[(i + 1) % corners.length], n, light, rose))
}

function reel(pen: Pen) {
  const radius = 0.8
  const holes = Array.from({ length: 6 }, (_, i) => {
    const a = (i * TAU) / 6 + 0.18
    return [Math.cos(a) * 0.49, Math.sin(a) * 0.49] as const
  })
  const ring = (cx: number, cy: number, r: number, z: number, n: number, shine: number, rose = 0) => {
    for (let i = 0; i < n; i++) {
      const a = (TAU * i) / n
      pen(cx + r * Math.cos(a), cy + r * Math.sin(a), z, shine + 0.09 * Math.sin(a - 0.6), rose)
    }
  }
  // Film sits behind the punched front flange; the back lip, winding and hub
  // have different radii so the silhouette retains its depth at oblique angles.
  for (let j = 0; j < 15; j++) ring(0, 0, 0.745, -0.188 + j * 0.025, 180, 0.2 + (j % 3) * 0.035, 0.2)
  for (const z of [-0.22, -0.204, 0.19, 0.212]) ring(0, 0, radius, z, 290, z > 0 ? 0.96 : 0.57, 0.14)
  for (let j = 0; j < 43; j++) {
    const r = 0.092 + (j / 42) * 0.697
    const n = Math.ceil(r * 290)
    for (let i = 0; i < n; i++) {
      const a = (TAU * (i + 0.5 * (j % 2))) / n
      const x = r * Math.cos(a),
        y = r * Math.sin(a)
      if (holes.some(([cx, cy]) => (x - cx) ** 2 + (y - cy) ** 2 < 0.176 ** 2)) continue
      const sheen = 0.35 + 0.22 * (y - x) + 0.2 * Math.pow(Math.cos(a - 0.62), 8)
      pen(x, y, 0.205, sheen + 0.08 * (j % 3 === 0 ? 1 : 0), 0.18 + 0.29 * (x + 0.8), 1.2)
    }
  }
  for (const [cx, cy] of holes) {
    ring(cx, cy, 0.176, 0.204, 99, 0.88, 0.2)
    ring(cx, cy, 0.18, 0.174, 80, 0.3, 0.65)
  }
  for (const r of [0.09, 0.145, 0.18, 0.752, 0.775]) ring(0, 0, r, 0.223, Math.ceil(r * 360), 0.9, 0.12)
  for (let j = 0; j < 8; j++)
    ring(0, 0, 0.071 + j * 0.009, 0.244 + 0.028 * Math.sin((j / 7) * Math.PI), 64, 0.68, 0.45)
  for (let i = 0; i < 220; i++) {
    const t = i / 219
    const x = 0.63 + 0.4 * t - 0.23 * Math.sin(t * Math.PI * 1.9)
    const y = -0.49 - 0.25 * Math.sin(t * Math.PI * 0.88) + 0.028 * t
    for (let j = 0; j < 9; j++) {
      const edge = j === 0 || j === 8,
        perf = (j === 1 || j === 7) && i % 19 < 9
      pen(
        x,
        y + (j / 8 - 0.5) * 0.055 * t,
        -0.16 + (j / 8) * 0.31 + 0.15 * t,
        edge ? 0.85 : perf ? 0.74 : 0.22,
        0.72,
      )
    }
  }
}

// Four-bit luminance sampled from the portfolio's own /media/cirs-home-desktop.webp.
// The laptop shows the actual school homepage, translated to dot density and light.
const CIRS_LUMA =
  '7u7u7v/////////////////svf//7tze3////u63ZmV2VmZ27u7u7v//////////793////+7//////////////+ru1t+sh3/////v///////////s7////////+7/////7v/////L1qyZd37//////+y6q83e/////////////87////+7u7u7//cuZeIiHd4aL3cpoq5q6m6m73v///////////////u7u/+7v/8zKmZiId5l2V2d5nKu7q7upmZvf///////////////u7v/+7+m6mZmZaqmYd2eZec26mZqqqqq73u///////////+7cze7tnMmqqZmZmXmpiIiYiZmIiJmrmJqrq7zN3d//////7dvLzLu9qqqqqqqZZWV4doh4l3ZVVnmbqZmIeJq6uovN//7/3dzszLu7u7uru6qpiJlmd3eGaGRWd2h3m7qbqJu6vN25q8ve/+7d3d3MupqpmambiHl1dWZVRGV2ZXiXeKmJuqqrmszdmavM7/7//u3d3u7d7rztlmZmVFNnind2RVVYh3mJp4iqiJit/LuarN3u////////7///RGFX13lUV3RWdjM0aIh4l3h4iZmJus/tusy7zN//////////JoREdhUkIBRZmYZmdnd4mHiZiHmYiInN25u8y7zMzd7u/u7vVnd3eWZIZSEHYGZUl1dneIiHhniYd3mZnKq7zMzMzMzd3dzdEzEQAAAgBbl5ZKZXN4VVZneIeIZlZldWdqqqq7vLvMzMzMzMdkZCAAAAKJvHd7k/1lZUZlVVZndlZlZolShJqqqrq8u7usy7MwJlVkIAKJVCExV438hEVVimM1Z2Z5mZqEhDRWiaqrurvb263bhlVXVDRERmRREjN6yDQzM4ZFZ4iJeIrdu7qGRUWImc7Lu9vN7//u3KmGZUNERENYh4hnZXiZq87u7//+P73/7clVVpmZu+//7cy7vO7u7v25djIgATd83e3u///////7Lan//8slVVZ4y8JZ3v//////9j3/7u7qh0RFic7/7ttyAAAA//AADaclZVVkMzAAEAAAACic6F/////3v/7bmJyQCwAABr/////+j4BGZERVRVAA9WRmAAUAAAAABIiUn/7v//3Lyc/////87/7//7AzJGZUVDg2+7nXAA+2CWgwAHABAAEzN2e7tAmYiImp3/AAL9AwADcAZU///+7f/+/+St+QB/VbuAP2FQAQACfd3u7t7/A2v/zcynczNEAApnVwAjvcWd3v//19/d//zwDbBJru//////Bqz9WH///8YBAB+7rgAAy4GYkQAbU6uVWdzbruZN7//qmFv/CIn8ADBBAyp2AF+argAA/aKL5QBvYqzAALnAApJKAAABAAj/PJX/59PoVkyXAG6KngAA/JJ55ACfY53QCOvgCdM/AABPaQD/AoT5BsB7SZ/2AH6JngAA+4Jp5ACfUpzQCNnQC8MvAABOWgH/BrT7NdB6CkdAAH2ZjQAA/IJYtQCMdZzQCMnQCaMfEABdOAD/BrPZReB7HDjaAHggBwAAdUBWUACIIWl3irmgB3IsIAA4AwD/J7GalYK8SzfAQZ1jbIQn1WWYcwLMAIgwVnpxGHQnIBIEAADuAGFHUwBzBQPAmGlYj/qY+1XGACuAAXAAIAYAUAAAAQAAAABXAAIAIAAQAAHcACAAAAAAAABFAAEwAVABMAQAIAABEBIjIhR4c1VWkiMzJEM1UP//AAAMAAD/D1ASXx2A/wIzD/BlM0RVVlRERVRVIBAAEAAAQP/8////z///D//xD33///////AgR1ZCIzMjIzMgAAAAAAAAIP///////9//D//2D//////8+wEgBGdAEREREREAAAASI0VmYvzOzV9vng3/D/70D07/v/z8ryNVQzNFVVVVVVVnd3d3d3dmVAAAAAAAAAAAAAACIAAAAAAAACMyExJEVVVVVVVVZlVVVVVVMP/9AAAA/wMI/wAABG8AAAv39JAA/w9CREREREREREREREFEMP/9/9+u//YP9v3/D//8/wv/+P///v8ERERERERERERERCgjQP///P////8P////D////wv4///1//8CMzMzMzMzMzMzMyQjMP//8P//998P9/zwD///9AjS5fq0///AQzMzMzMzMzMzMyEjEgAAAAAABvAQAAAAEAAAARAAAAAAAAADIiIiIiIjIiIiIiIiISIRISIhEAESIhEhEhISIhIiIiIhIiIiIiIiIiIiIiIiIiIiEREREREREBAiERIhEhEhIRIRERERERERIRESERIiIRERERIh'
function laptop(pen: Pen) {
  const pixels = atob(CIRS_LUMA)
  const hingeY = -0.29
  const glass = (x: number, v: number, forward = 0): XYZ => [x, hingeY + v, -0.39 - 0.24 * v + forward]
  const lid = (w: number, bottom: number, top: number, z: number, light: number, rose = 0) =>
    rectangle(
      pen,
      [glass(-w, bottom, z), glass(w, bottom, z), glass(w, top, z), glass(-w, top, z)],
      175,
      light,
      rose,
    )
  lid(0.88, 0, 1.09, -0.048, 0.47, 0.5)
  lid(0.88, 0, 1.09, 0, 0.99)
  lid(0.85, 0.035, 1.055, 0.006, 0.5)
  lid(0.813, 0.094, 1.016, 0.009, 0.84, 0.25)
  for (let v = 0; v < 48; v++)
    for (let u = 0; u < 72; u++) {
      const i = v * 72 + u,
        byte = pixels.charCodeAt(i >> 1)
      const l = (i % 2 === 0 ? byte >> 4 : byte & 15) / 15
      pen(
        ...glass((u / 71 - 0.5) * 1.6, 0.105 + (1 - v / 47) * 0.9, 0.012),
        0.05 + l * 0.93,
        0.15 + (1 - l) * 0.32,
        0.72 + l * 1.24,
        true,
      )
    }
  const deck = (x: number, z: number, lift = 0): XYZ => [x, hingeY - 0.015 - 0.028 * (z + 0.4) + lift, z]
  const base = (lift: number, light: number) =>
    rectangle(
      pen,
      [deck(-0.91, -0.42, lift), deck(0.91, -0.42, lift), deck(0.94, 0.69, lift), deck(-0.94, 0.69, lift)],
      175,
      light,
    )
  base(0, 0.9)
  base(-0.048, 0.54)
  for (let r = 0; r < 41; r++)
    for (let c = 0; c < 84; c++) {
      const x = (c / 83 - 0.5) * 1.81,
        z = -0.395 + (r / 40) * 1.063
      if (z < 0.265 && Math.abs(x) < 0.81) continue
      pen(...deck(x, z), 0.2 + 0.12 * (1 - x) + 0.1 * (1 - z), 0.17)
    }
  const key = (left: number, back: number, w: number, d: number, n: number, light: number) =>
    rectangle(
      pen,
      [
        deck(left, back, 0.014),
        deck(left + w, back, 0.014),
        deck(left + w, back + d, 0.014),
        deck(left, back + d, 0.014),
      ],
      n,
      light,
      0.06,
    )
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 13; c++)
      key(-0.79 + c * 0.123 + (r % 2) * 0.016, -0.31 + r * 0.122, 0.088, 0.072, 9, 0.9)
  key(-0.49, 0.178, 0.98, 0.068, 38, 0.83)
  key(-0.29, 0.335, 0.58, 0.228, 44, 0.85)
  line(pen, deck(-0.63, -0.38, 0.026), deck(0.63, -0.38, 0.026), 144, 0.8, 0.7)
}

function book(pen: Pen) {
  const leaf = (sign: number, u: number, v: number, layer = 0): XYZ => [
    sign * (u * 0.87 + 0.022 * Math.sin(v * Math.PI) * u),
    -0.115 +
      0.24 * Math.sin(u * Math.PI * 0.94) +
      0.12 * u -
      0.036 * v +
      0.13 * u ** 5 * (1 - v) ** 4 +
      layer,
    (v - 0.5) * 1.27 + 0.045 * Math.sin(u * Math.PI) - 0.05 * u,
  ]
  // Typeset the actual two language names once into a mask, then follow the
  // curved paper surface. No external font or script is loaded by the viewer.
  const glyphs = document.createElement('canvas')
  glyphs.width = 96
  glyphs.height = 34
  const ink = glyphs.getContext('2d', { willReadFrequently: true })
  for (const side of [-1, 1]) {
    let mask: Uint8ClampedArray | undefined
    if (ink) {
      ink.clearRect(0, 0, 96, 34)
      ink.font = side < 0 ? 'bold 25px Georgia, serif' : 'bold 23px "Noto Sans Tamil", sans-serif'
      ink.fillStyle = 'white'
      ink.textAlign = 'center'
      ink.textBaseline = 'middle'
      ink.fillText(side < 0 ? 'English' : 'தமிழ்', 48, 17, 92)
      mask = ink.getImageData(0, 0, 96, 34).data
    }
    for (let r = 0; r < 59; r++)
      for (let c = 0; c < 50; c++) {
        const u = c / 49,
          v = r / 58
        const light = 0.18 + 0.29 * Math.sin(u * Math.PI * 0.92) + 0.07 * (1 - v)
        pen(...leaf(side, u, v), light, 0.08 + 0.18 * u, 1.08)
      }
    // Short parallel runs give the leaves their typeset rhythm. Each line has
    // word breaks, a slightly different measure and a visible fore-edge margin.
    for (let row = 0; row < 7; row++) {
      const length = row === 6 ? 0.42 : 0.67 + 0.045 * Math.sin(row + side)
      for (let j = 0; j < 91; j++) {
        const u = 0.16 + (j / 90) * length
        if ((j + row * 5) % 23 < 4) continue
        pen(...leaf(side, u, 0.36 + row * 0.069, 0.008), 0.79, 0.22, 1.16)
      }
    }
    if (mask)
      for (let y = 0; y < 34; y++)
        for (let x = 0; x < 96; x++) {
          if (mask[(y * 96 + x) * 4 + 3] < 125 || (x + y) % 2) continue
          const u = side < 0 ? 0.9 - (x / 95) * 0.76 : 0.14 + (x / 95) * 0.76
          pen(...leaf(side, u, 0.13 + (y / 33) * 0.17, 0.008), 1, 0.7, 1.25)
        }
    for (let layer = 0; layer < 8; layer++) {
      const h = -layer * 0.015
      for (let k = 0; k < 125; k++) {
        const t = k / 124
        const l = layer === 0 ? 0.97 : layer % 2 ? 0.47 : 0.27
        pen(...leaf(side, t, 1, h), l)
        pen(...leaf(side, 1, t, h), l)
        if (layer === 0) pen(...leaf(side, t, 0, h), 0.89)
        if (layer === 7) {
          pen(...leaf(side, t * 1.045, 1.036, h - 0.021), 0.8, 0.98)
          pen(...leaf(side, 1.045, t * 1.036, h - 0.021), 0.85, 0.98)
        }
      }
    }
  }
  for (let i = 0; i < 180; i++) {
    const v = i / 179
    // A slip of ribbon leaves the gutter and catches the light below the fore-edge.
    for (let j = 0; j < 7; j++) {
      const [x, y, z] = leaf(1, 0.022 * j, v * 1.17, 0.01)
      pen(x + 0.08 * v * v, y - 0.065 * Math.max(0, (v - 0.84) * 5), z, 0.47 + 0.07 * j, 0.98)
    }
  }
}

function morton(x: number, y: number, z: number) {
  const units = (v: number) => Math.max(0, Math.min(31, Math.round((v + 1.15) * 13.4)))
  const spread = (n: number) => (n & 1) | ((n & 2) << 2) | ((n & 4) << 4) | ((n & 8) << 6) | ((n & 16) << 8)
  return spread(units(x)) | (spread(units(y)) << 1) | (spread(units(z)) << 2)
}

export function makeFeatureModel(feature: ParticleFeature) {
  const points: Point[] = []
  const fixed: Point[] = []
  const [yaw, pitch, roll] =
    feature === 'vantara'
      ? [-0.45, 0.18, -0.13]
      : feature === 'cirs'
        ? [-0.34, 0.31, -0.035]
        : [-0.26, 0.92, -0.035]
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch),
    cr = Math.cos(roll),
    sr = Math.sin(roll)
  const pen: Pen = (x, y, z, l, rose = 0, size = 1, keep = false) => {
    const a = x * cy + z * sy,
      b = z * cy - x * sy,
      h = y * cp - b * sp
    const bank = keep ? fixed : points
    bank.push([a * cr - h * sr, h * cr + a * sr, b * cp + y * sp, Math.min(1, Math.max(0, l)), rose, size])
  }
  const build = { vantara: reel, cirs: laptop, community: book }[feature]
  build(pen)
  // Locality preserves recognizable motion; permuting the ordered pairs also
  // lets a phone draw a smaller, spatially representative prefix of the cloud.
  const byPosition = (a: { key: number }, b: { key: number }) => a.key - b.key
  const key = (p: Point) => ({ p, key: morton(p[0], p[1], p[2]) })
  const keyed = points.map(key).sort(byPosition)
  // Preserve every tonal sample of the actual CIRS screen before giving the
  // remaining points to the chassis; otherwise resampling holes obscure the image.
  const optionalCount = POINTS - fixed.length
  const samples = Array.from(
    { length: optionalCount },
    (_, i) => keyed[Math.floor(((i + 0.5) * keyed.length) / optionalCount)],
  )
    .concat(fixed.map(key))
    .sort(byPosition)
  const result = new Float32Array(POINTS * STRIDE)
  for (let i = 0; i < POINTS; i++) {
    const rank = (i * 3701) % POINTS
    result.set(samples[rank].p, i * STRIDE)
  }
  return result
}
