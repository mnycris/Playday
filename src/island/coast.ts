import { Batch, around, randomSource, tau, type P } from './mesh.ts'
import { palm } from './resort.ts'

const foam = 0xfffce9,
  coral = 0xf7473e,
  wood = 0xb06e41,
  navy = 0x184977,
  sea = -0.82

export function shore(land: Batch, water: Batch, sparkles: Batch[]) {
  const rand = randomSource(889)
  const n = 96
  const square = (a: number) => Math.sign(a) * Math.abs(a) ** 0.46
  const coast = Array.from({ length: n }, (_, i) => {
    const a = (i * tau) / n
    const radius = 21.5 + Math.cos(6 * a) * 0.4 + rand() * 0.28
    return [square(Math.cos(a)) * radius, square(Math.sin(a)) * radius]
  })
  const ring = (r: number, y: number): P[] => coast.map(([x, z]) => [x * r, y, z * r])
  const sand = ring(1, -0.052),
    beach = ring(1.047, sea + 0.007)
  land.lid(0xffdf96, sand, [0, -0.052, 0])
  land.band(0xffca79, beach, sand)
  let last = beach
  for (const [scale, color] of [
    [1.068, 0xffffff],
    [1.13, 0x71edda],
    [1.26, 0x39e3d5],
    [1.57, 0x21d8d1],
    [1.94, 0x16c7d4],
    [2.5, 0x12bcdc],
    [3.32, 0x13b1d2],
    [7, 0x1ba6d9],
  ]) {
    const next = ring(scale, sea)
    water.band(color, last, next)
    last = next
  }
  for (let i = 0; i < 850; i++) {
    const [x, z] = coast[i % n]
    const scale = 1.074 + rand() ** 1.8 * 2.15
    const w = rand() * 0.64 * scale
    const depth = 0.029 + rand() * 0.087 * scale
    const u = x * scale,
      v = z * scale
    const glint = i % 3 === 0 ? water : sparkles[i % 2]
    glint.quad(
      i % 5 === 0 ? 0x86faff : 0xe7fff7,
      [u - w, sea + 0.015, v],
      [u, sea + 0.015, v - depth],
      [u + w, sea + 0.015, v],
      [u, sea + 0.015, v + depth],
    )
  }
}

function mountain(b: Batch, x: number, z: number, w: number, h: number, seed: number) {
  const rand = randomSource(seed)
  const n = 11
  const outline = Array.from({ length: n }, (_, i) => {
    const a = (i * tau) / n + rand() * 0.13
    return [Math.cos(a) * w * (0.76 + rand() * 0.24), Math.sin(a) * w * 0.67]
  })
  let from = outline.map(([u, v]): P => [x + u, sea - 0.5, z + v])
  const slope = 0.11 - rand() * 0.22
  for (const [y, scale, color] of [
    [0.09, 0.93, 0x45768b],
    [0.24, 0.81, 0x379587],
    [0.51, 0.64, 0x41879a],
    [0.77, 0.49, 0x538da2],
    [0.86, 0.44, 0x39a378],
    [0.976, 0.27, 0x64b84b],
  ]) {
    const top = outline.map(([u, v]): P => [
      x + u * scale + w * slope * y,
      sea + h * (y + rand() * 0.08),
      z + v * scale,
    ])
    b.band(color, from, top)
    from = top
  }
  b.lid(0x84cd56, from, [x + w * slope, sea + h * 1.08, z])
  for (let j = 0; j < 20; j++) {
    const [u, , v] = around(x, 0, z, rand() * tau, w * (0.66 + rand() * 0.23), w * (0.52 + rand() * 0.18))
    b.puff(j % 2 === 0 ? 0x2d9455 : 0x71bd3c, u, 0.11, v, 1.3 + rand() * 1.7, 1.19 + rand() * 1.65, 2.1, 5)
  }
}

function beacon(b: Batch, x: number, z: number) {
  const base = (color: number, low: number, high: number, r: number, end: number) =>
    b.post(color, [x, low, z], [x, high, z], r, end, 14)
  base(0xb78d75, sea - 0.26, 0.59, 6.52, 5.6)
  base(0x7dc641, 0.52, 1.12, 5.76, 4.76)
  const rand = randomSource(998)
  for (let i = 0; i < 20; i++) {
    const [u, , v] = around(x, 0, z, (tau * i) / 20, 5.95 + rand() * 0.32)
    b.puff(i % 2 ? 0xeab785 : 0xd59677, u, sea + 0.25, v, 0.81 + rand() * 0.63, 0.68 + rand() * 0.74, 1.14, 5)
    b.puff(
      i % 2 ? 0x40b439 : 0x93d026,
      u * 0.72 + x * 0.28,
      1,
      v * 0.72 + z * 0.28,
      1.05,
      0.44 + rand() * 0.69,
      1.12,
      5,
    )
  }
  palm(b, null, x + 2.6, z + 1, 3.98, 1.24, 34, 1)
  palm(b, null, x - 3, z - 1.6, 3, -0.93, 19, 1)
  // Scalloped surf and the short shadow of the rocks on clear water.
  const islandRing = (r: number) =>
    Array.from({ length: 44 }, (_, i) => around(x, sea + 0.034, z, (tau * i) / 44, r + rand() * 0.41))
  const wash = islandRing(7.43)
  b.band(0x108dad, islandRing(6.39), wash)
  b.band(0xc9fdf3, wash, islandRing(7.97))
  // The flag stays inside the baseline camera's field of view.
  base(navy, 1.1, 1.3, 1.57, 1.47)
  for (let i = 0; i < 4; i++) {
    const h = 1.3 + 1.01 * i,
      r = 1.28 - 0.14 * i
    base(i % 2 === 0 ? foam : coral, h, h + 1.011, r, r - 0.14)
    b.box(navy, x, h + 0.55, z + r - 0.053, 0.237, 0.422, 0.092)
  }
  base(navy, 5.34, 5.55, 0.97, 1.14)
  base(foam, 5.55, 5.61, 1.18, 1.18)
  base(0x51e9ef, 5.61, 6.64, 0.653, 0.653)
  for (let j = 0; j < 10; j++) {
    const a = (tau * j) / 10
    const p = around(x, 6.02, z, a, 1.08),
      q = around(x, 6.02, z, a + tau / 10, 1.08)
    b.post(navy, around(x, 5.61, z, a, 1.08), p, 0.031)
    b.quad(navy, p, q, [q[0], 5.96, q[2]], [p[0], 5.96, p[2]])
    b.post(navy, around(x, 5.61, z, a, 0.653), around(x, 6.66, z, a, 0.653), 0.038)
  }
  base(coral, 6.64, 6.8, 0.93, 0.93)
  base(coral, 6.8, 7.37, 0.93, 0.102)
  base(navy, 7.37, 7.93, 0.047, 0.047)
  b.tri(0xffb52b, [x, 7.93, z], [x + 0.95, 7.77, z], [x, 7.52, z])
}

export function coastline(b: Batch) {
  for (const [x, z, w, h, seed] of [
    [-43, -54, 20, 11, 45],
    [-35, -63, 14, 18, 229],
    [-27, -57, 10.5, 9.9, 57],
    [-18, -57, 7, 5.36, 88],
    [41, -54, 16.9, 14, 89],
    [52, -57, 18, 21, 920],
    [29, -62, 12.5, 10, 53],
    [-58, -8, 12.5, 9.3, 77],
    [56, 17, 28, 12.9, 111],
    [-61, 15, 12, 16, 34],
  ])
    mountain(b, x, z, w, h, seed)
  beacon(b, 0, -36)
}

export function dinghy(color: number, size: number) {
  const b = new Batch()
  const sail = (y: number, x: number, z: number): P => [x * size, y * size, z * size]
  b.post(wood, [0, 0, 0], sail(3.21, 0, 0), 0.044)
  b.tri(color, sail(3.31, 0, 0), sail(3.18, -0.71, 0), sail(3.03, 0, 0))
  b.tri(foam, sail(2.96, 0, 0), sail(0.59, 0, 0), sail(0.59, -1.27, 0.1))
  b.quad(
    color,
    sail(1.24, -0.93, 0.079),
    sail(1.24, 0, 0.03),
    sail(0.821, 0, 0.03),
    sail(0.821, -1.16, 0.104),
  )
  b.tri(color, sail(2.51, 0.085, 0), sail(0.59, 0.085, 0), sail(0.59, 1.34, 0.1))
  const hull = (width: number, h: number): P[] =>
    Array.from({ length: 8 }, (_, i) => around(0, h * size, 0, (tau * i) / 8, width * size, 0.52 * size))
  b.band(foam, hull(1.12, -0.151), hull(1.49, 0.253))
  b.band(color, hull(1.49, 0.253), hull(1.56, 0.369))
  b.lid(wood, hull(1.56, 0.369), [0, 0.356 * size, 0])
  return b
}

export function wake(size: number) {
  const b = new Batch()
  const shape = (r: number) =>
    Array.from({ length: 10 }, (_, i) => around(0, 0, 0, (tau * i) / 10, size * 2 * r, size * 0.71 * r))
  const shadow = shape(0.97)
  b.lid(0x13a4b7, shadow, [0, 0, 0])
  b.band(0xafffee, shadow, shape(1.09))
  return b
}

export function clouds(b: Batch) {
  const rand = randomSource(73)
  for (let i = 0; i < 17; i++) {
    const a = (tau * i) / 17
    const [x, y, z] = around(0, 7.4 + rand() * 18, 0, a, 51 + rand() * 17)
    const s = 1 + rand()
    for (let j = -2; j <= 2; j++) {
      const [u, , v] = around(x, 0, z, a + tau * 0.25, j * 2.44 * s)
      const h = (0.96 + rand() * 1.34) * (3 - Math.abs(j)) * 0.54 * s
      b.puff(0xfffcf6, u, y + h * 0.69, v, 2.8 * s, h, 2.51 * s, 8)
    }
  }
}

export function gulls() {
  const b = new Batch()
  for (const [x, y, z] of [
    [0, 0, 0],
    [-1.8, 0.82, 1],
    [1.4, 0.51, -1.2],
    [-3.4, 0.54, 1.2],
  ]) {
    for (const dir of [-1, 1]) {
      const elbow: P = [x + 0.38 * dir, y + 0.21, z - 0.11]
      b.tri(foam, [x, y, z], elbow, [x, y, z + 0.39])
      b.tri(foam, elbow, [x + 0.71 * dir, y + 0.06, z + 0.29], [x + 0.34 * dir, y + 0.16, z + 0.14])
    }
  }
  return b
}
