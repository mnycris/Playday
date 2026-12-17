import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three'
import { Batch, around, randomSource, tau, type P } from './mesh.ts'

const white = 0xfffcde,
  wood = 0xd89252,
  mint = 0x40ceb1,
  berry = 0xff5448,
  sun = 0xffcb37

/** A single soft cutout shared by all palms, shrubs and court furniture. */
export class SunPrint {
  private ctx: CanvasRenderingContext2D
  constructor() {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1024
    this.ctx = canvas.getContext('2d')!
    this.ctx.setTransform(1024 / 44, 0, 0, 1024 / 44, 512, 512)
    this.ctx.fillStyle = '#fff'
  }
  oval(x: number, z: number, w: number, d: number) {
    this.ctx.beginPath()
    this.ctx.ellipse(x, z, w, d, 0, 0, tau)
    this.ctx.fill()
  }
  silhouette(points: P[]) {
    const ctx = this.ctx
    ctx.beginPath()
    for (const [x, y, z] of points) ctx.lineTo(x + 0.58 * y, z - 0.5 * y)
    ctx.fill()
  }
  bake() {
    const map = new CanvasTexture(this.ctx.canvas)
    const plane = new Mesh(
      new PlaneGeometry(44, 44),
      new MeshBasicMaterial({
        map,
        color: 0x17616e,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    )
    plane.rotation.x = -Math.PI / 2
    plane.position.y = 0.014
    plane.renderOrder = -2
    return plane
  }
}

// Fold the blades along their ribs. Small splits in the edges break up the silhouette.
export function palm(
  b: Batch,
  shade: SunPrint | null,
  x: number,
  z: number,
  height: number,
  bend: number,
  seed: number,
  y = 0,
) {
  const rand = randomSource(seed)
  const lean = (t: number) => bend * t * (1.55 - 0.55 * t)
  const scale = height / 6
  const point = (t: number): P => [x + lean(t), y + t * height, z + 0.24 * t * t]
  const [cx, cy, cz] = point(1)
  const segments = shade ? 9 : 4
  for (let i = 0; i < segments; i++) {
    const t = i / segments
    const radius = (0.225 - 0.107 * t) * scale
    const a = point(t),
      c = point((i + 1) / segments)
    b.post(i % 3 === 0 ? 0xb37145 : 0xc48150, a, c, radius, radius * 0.88, 6, false)
  }
  shade?.silhouette([
    [x - 0.21, y, z],
    [x + 0.21, y, z],
    [cx + 0.11, cy, cz],
    [cx - 0.11, cy, cz],
  ])
  shade?.oval(x, z, 0.58, 0.46)
  const count = shade ? 12 : 9
  for (let j = 0; j < count; j++) {
    const top = j >= count * 0.62
    const a = j * tau * 0.38196 + seed
    const length = scale * (2.45 + rand() * 0.65) * (top ? 0.83 : 1)
    const rise = (top ? 0.95 + rand() * 0.4 : -0.38 - rand() * 0.52) * scale
    const blade = (t: number, s: number): P => {
      const w = ((0.015 + 0.47 * Math.sin(Math.PI * t) ** 0.68) * length) / 2.65
      const center = around(
        cx,
        cy + Math.sin(Math.PI * t) * scale * (top ? 0.75 : 1) + rise * t,
        cz,
        a,
        t * length,
      )
      return around(center[0], center[1] - Math.abs(s) * w * 0.67, center[2], a + Math.PI / 2, s * w)
    }
    const color = (top ? [0x93d83c, 0x6dcc36, 0xb0de35] : [0x26a84e, 0x299e57, 0x4abc32, 0x38b54a])[
      j % (top ? 3 : 4)
    ]
    const n = shade ? 7 : 4
    const left: P[] = [],
      right: P[] = []
    for (let i = 0; i < n; i++) {
      const lo = i / n,
        hi = (i + 1) / n,
        p = blade(lo, 0),
        q = blade(hi, 0)
      for (const s of [-1, 1]) {
        const split = shade && i > 1 && i < n - 1 && rand() > 0.37
        const l = blade(lo, s * (split ? 0.19 : 1)),
          r = blade(hi, s)
        b.quad(color, p, l, r, q)
        const edge = s > 0 ? left : right
        edge.push(l, r)
      }
    }
    shade?.silhouette([...left, ...right.reverse()])
  }
  if (shade)
    for (let j = 0; j < 4; j++) {
      const [u, v, w] = around(cx, cy - 0.12 - (j % 2) * 0.14, cz, (j * tau) / 4, 0.24)
      b.puff(j % 2 === 0 ? 0xdf8426 : 0xffb032, u, v, w, 0.16, 0.185, 0.16, 5)
    }
}

function parasol(b: Batch, s: SunPrint, x: number, z: number, color: number, radius: number) {
  const y = 2.86
  b.post(wood, [x, -0.15, z], [x, y, z], 0.05)
  b.post(white, [x, y, z], [x, y + 0.12, z], 0.085, 0.06)
  const n = 12
  for (let i = 0; i < n; i++) {
    const angle = (i * tau) / n,
      next = ((i + 1) * tau) / n
    const lower = around(x, y - 0.62, z, angle, radius)
    const end = around(x, y - 0.62, z, next, radius)
    const shade = i % 2 ? white : color
    const p = around(x, y - 0.21, z, angle, radius * 0.57)
    const q = around(x, y - 0.21, z, next, radius * 0.57)
    b.tri(shade, [x, y, z], q, p)
    b.quad(shade, p, q, end, lower)
    const center = around(x, y - 0.81, z, (angle + next) * 0.5, radius * 0.96)
    b.tri(shade, lower, end, center)
  }
  s.oval(x + 1.5, z - 1.17, radius, radius)
}

function garden(b: Batch, s: SunPrint, x: number, z: number, size: number, rand: () => number) {
  const green = [0x23935a, 0x43b445, 0x78cd35, 0x19a466]
  b.puff(green[Math.floor(rand() * 4)], x, 0.16, z, 0.85 * size, 0.66 * size, 0.87 * size, 6)
  s.oval(x + 0.14, z - 0.15, 0.86 * size, 0.91 * size)
  for (let i = 0; i < 7; i++) {
    const a = (i * tau) / 7,
      d = 0.7 + rand() * 0.45
    const base = around(x, 0.16, z, a, size * 0.36)
    const end = around(x, (1.58 - d * 0.7) * size, z, a, size * d)
    const middle = around(x, end[1] * 0.83, z, a, d * size * 0.76)
    const rib = around(middle[0], middle[1] + 0.11, middle[2], a, 0.04)
    const color = green[i % 4]
    for (const dir of [-1, 1]) {
      const edge = around(middle[0], middle[1], middle[2], a + dir * 1.57, size * 0.22)
      b.tri(color, base, rib, edge)
      b.tri(color, rib, end, edge)
    }
  }
  if (rand() > 0.36) {
    const flower = rand() > 0.42 ? 0xff5372 : 0xffb31a
    for (let i = 0; i < 5; i++) {
      const [u, v, w] = around(x, 0.67 * size, z, (i * tau) / 5, size * 0.48)
      b.post(flower, [u, v - 0.07, w], [u, v + 0.17, w], 0.035, 0.13, 5)
      b.tri(sun, [u - 0.05, v + 0.175, w], [u + 0.05, v + 0.175, w - 0.06], [u + 0.05, v + 0.175, w + 0.06])
    }
  }
}

export type Spectators = { bodies: Batch; hands: Batch }

function audience(
  { bodies: b, hands }: Spectators,
  dir: number,
  x: number,
  y: number,
  z: number,
  rand: () => number,
) {
  const pick = (colors: number[]) => colors[Math.floor(rand() * colors.length)]
  const skin = pick([0xffc48b, 0xc57844, 0xf5a961, 0x904631, 0xffd5a5])
  const hair = pick([0x4a2d32, 0x352841, 0x723429, 0xffae33, 0x99432c])
  const shirt = pick([berry, mint, sun, 0xff819c, white, 0x339bed, 0x9177ee])
  b.post(shirt, [x, y - 0.114, z], [x, y + 0.46, z], 0.25, 0.17, 6)
  b.post(white, [x, y + 0.29, z], [x, y + 0.355, z], 0.206, 0.193, 6, false)
  b.puff(skin, x, y + 0.752, z, 0.382, 0.37, 0.38, 7)
  const style = rand()
  if (style < 0.36) {
    b.post(hair, [x + dir * 0.06, y + 0.89, z], [x + dir * 0.06, y + 1.045, z], 0.36, 0.24)
    b.puff(shirt, x, y + 1, z, 0.404, 0.2, 0.401, 7)
    b.box(shirt, x - dir * 0.32, y + 0.973, z, 0.48, 0.04, 0.47)
  } else {
    b.puff(hair, x + dir * 0.091, y + 0.969, z, 0.393, 0.239, 0.404, 7)
    if (style > 0.6) b.puff(hair, x + dir * 0.245, y + 1.169, z + 0.12, 0.187, 0.17, 0.18, 5)
    b.puff(hair, x + dir * 0.21, y + 0.79, z, 0.239, 0.325, 0.392, 6)
  }
  for (const sign of [-1, 1]) {
    b.box(0x301f35, x - dir * 0.347, y + 0.746, z + sign * 0.13, 0.042, 0.092, 0.058)
    const handZ = z + sign * (0.259 + rand() * 0.1)
    hands.puff(skin, x - dir * 0.224, y + 0.237 + rand() * 0.166, handZ, 0.112, 0.119, 0.113, 5)
    b.box(0xff8d6a, x - dir * 0.291, y + 0.669, z + sign * 0.189, 0.043, 0.039, 0.068)
    b.tri(
      0x632c36,
      [x - dir * 0.342, y + 0.678, z + sign * 0.079],
      [x - dir * 0.365, y + 0.653, z],
      [x - dir * 0.323, y + 0.601, z],
    )
  }
}

export function resort(side: number, b: Batch, crowd: Spectators[], s: SunPrint) {
  const rand = randomSource(487 + side)
  for (let row = 0; row < 2; row++) {
    const x = (9.55 + row * 1.05) * side,
      y = 0.53 + row * 0.65
    for (const dir of [-1, 1]) {
      const z = 4.6 * dir
      b.box(0x176789, x, y * 0.5 - 0.08, z, 1.08, y + 0.1, 7.53)
      b.box(0xffcd86, x, y - 0.02, z, 1.09, 0.135, 7.55)
      b.box(white, x - side * 0.55, y - 0.075, z, 0.025, 0.096, 7.55)
      b.box(0x258eab, x + side * 0.4, y + 0.202, z, 0.107, 0.52, 7.55)
      s.oval(x + 0.18, z - 0.29, 0.85, 4)
      for (let i = 0; i < 7; i++) {
        if (rand() < 0.115) continue
        const pz = z + 1.035 * (i - 3)
        audience(crowd[Math.floor(rand() * crowd.length)], side, x, y + 0.088, pz, rand)
        for (const sign of [-1, 1]) {
          b.box(0x284267, x - side * 0.255, y + 0.118, pz + 0.138 * sign, 0.56, 0.183, 0.182)
          b.box(white, x - side * 0.56, y - 0.052, pz + 0.138 * sign, 0.205, 0.211, 0.184)
        }
      }
    }
  }

  for (const [x, z, height, lean] of [
    [9.56, -14.5, 5.5, -0.88],
    [12.73, -16, 7.65, 1.36],
    [14.2, -11.4, 5.65, -1],
    [11.77, -4, 6.45, -1.47],
    [12.14, 3.8, 7.48, 1.62],
    [9.8, 11.27, 5.82, -0.67],
    [10.33, 15.26, 6.36, 1.07],
    [17.97, -4.41, 7.8, 2],
    [15.3, 9.3, 4.54, 0.35],
  ])
    palm(b, s, x * side, z, height, lean * side, Math.floor(rand() * 1000))

  for (const [x, z, color, r] of [
    [9.85, -10.65, side === 1 ? berry : sun, 1.68],
    [12.5, -0.4, mint, 1.62],
    [13.13, 7.23, berry, 1.72],
    [10.62, 13.74, sun, 1.59],
    [16, -8.51, sun, 1.83],
    [15.8, 3.2, mint, 1.87],
    [17.76, -13.7, berry, 1.72],
  ])
    parasol(b, s, x * side, z, color, r)

  const planting = (x: number, z: number, size: number) => garden(b, s, x * side, z, size, rand)
  for (let i = 0; i < 17; i++) planting(11.9 + rand() * 0.48, i - 8, 1.06 + rand() * 0.76)
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 7; i++) planting(9.2 + rand(), dir * (9 + i * 1.18), 0.68 + rand() * 0.57)
    for (let i = 0; i < 7; i++)
      planting(7.7 + rand() + i * 0.83, dir * (16.95 + rand()), 0.68 + rand() * 0.59)
  }
  // Two bright pennant strings along the stands with a break at center court.
  for (const dir of [-1, 1]) {
    const start = dir * 1,
      end = dir * 8.46,
      x = 11.2 * side
    for (const z of [start, end]) {
      b.post(white, [x, 0, z], [x, 4.73, z], 0.052)
      b.puff(sun, x, 4.78, z, 0.104, 0.119, 0.104, 5)
    }
    const point = (t: number): P => [x, 4.65 - Math.sin(t * Math.PI) * 0.82, start + (end - start) * t]
    for (let i = 0; i < 12; i++) {
      const p = point(i / 12),
        q = point((i + 1) / 12),
        c = point((i + 0.5) / 12)
      b.quad(white, p, q, [x, q[1] - 0.03, q[2]], [x, p[1] - 0.03, p[2]])
      b.tri([berry, white, sun, mint][i % 4], p, q, [x + dir * 0.17, c[1] - 0.48, c[2]])
    }
  }
}
