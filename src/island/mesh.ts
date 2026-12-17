import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  Uint8BufferAttribute,
  type Material,
} from 'three'

export type P = [number, number, number]
export const tau = Math.PI * 2
export function around(x: number, y: number, z: number, a: number, rx: number, rz = rx): P {
  return [x + Math.cos(a) * rx, y, z + Math.sin(a) * rz]
}

// All scenery uses a fixed seed, independent of the match RNG.
export function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

/** Bake a group of faceted shapes into a single draw. Colors are linear RGB. */
export class Batch {
  private positions: number[] = []
  private colors: number[] = []
  private tint = new Color()
  private color = -1

  tri(color: number, a: P, b: P, c: P) {
    this.positions.push(...a, ...b, ...c)
    if (color !== this.color) {
      this.color = color
      this.tint.setHex(color)
    }
    const { r, g, b: blue } = this.tint
    for (let i = 0; i < 3; i++)
      this.colors.push(Math.round(r * 255), Math.round(g * 255), Math.round(blue * 255))
  }

  quad(color: number, a: P, b: P, c: P, d: P) {
    this.tri(color, a, b, c)
    this.tri(color, c, d, a)
  }

  band(color: number, bottom: P[], top: P[]) {
    for (let i = 0; i < bottom.length; i++) {
      const j = (i + 1) % bottom.length
      this.quad(color, bottom[i], top[i], top[j], bottom[j])
    }
  }

  lid(color: number, ring: P[], center: P) {
    for (let i = 0; i < ring.length; i++) this.tri(color, center, ring[(i + 1) % ring.length], ring[i])
  }

  box(color: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    const ring = (py: number): P[] => [
      [x - w / 2, py, z - d / 2],
      [x + w / 2, py, z - d / 2],
      [x + w / 2, py, z + d / 2],
      [x - w / 2, py, z + d / 2],
    ]
    const a = ring(y - h / 2),
      b = ring(y + h / 2)
    this.band(color, a, b)
    this.quad(color, b[3], b[2], b[1], b[0])
    this.quad(color, a[0], a[1], a[2], a[3])
  }

  post(color: number, from: P, to: P, r: number, end = r, n = 7, cap = true) {
    const ring = ([x, y, z]: P, radius: number) =>
      Array.from({ length: n }, (_, i) => around(x, y, z, (tau * i) / n, radius))
    const b = ring(to, end)
    this.band(color, ring(from, r), b)
    if (cap) this.lid(color, b, to)
  }

  puff(color: number, x: number, y: number, z: number, w: number, h = w, d = w, n = 7) {
    const ring = (height: number, radius: number) =>
      Array.from({ length: n }, (_, i) =>
        around(x, y + h * height, z, (tau * (i + 0.1)) / n, w * radius, d * radius),
      )
    const bottom = ring(-0.54, 0.8),
      middle = ring(0.24, 1),
      top = ring(0.81, 0.64)
    this.lid(color, bottom.reverse(), [x, y - h, z])
    this.band(color, bottom.reverse(), middle)
    this.band(color, middle, top)
    this.lid(color, top, [x, y + h, z])
  }

  bake<T extends Material>(material: T) {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new Uint8BufferAttribute(this.colors, 3, true))
    if (material.type !== 'MeshBasicMaterial') geo.computeVertexNormals()
    this.positions.length = this.colors.length = 0
    return new Mesh(geo, material)
  }
}
