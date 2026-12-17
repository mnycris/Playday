import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshLambertMaterial, Object3D } from 'three'
import { hairs, kits, skins, type Look } from './appearance.ts'

type Part = [offset: number, vertices: number, indices: number, slots: string[]]
let table: Record<string, Part>
let data: DataView
export async function loadModels() {
  const response = await fetch('./players.bin')
  if (!response.ok) throw new Error('Missing athlete library')
  const buf = await response.arrayBuffer()
  const size = new DataView(buf).getUint32(0, true)
  table = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, size)))
  data = new DataView(buf, 4 + size)
}

export function attach(part: string, parent: Object3D, mat: MeshLambertMaterial, look: Look) {
  const [offset, count, indexCount, slots] = table[part]
  const hair = new Color(hairs[look.hair])
  const skin = new Color(skins[look.skin])
  const palette: Record<string, Color> = {
    skin,
    hair,
    kit: new Color(kits[look.kit]),
    ear: skin.clone().lerp(new Color('#dd5246'), 0.36),
    deep: hair.clone().multiplyScalar(0.59),
    light: hair.clone().lerp(new Color('#ffb776'), 0.065),
    glint: hair.clone().lerp(new Color('#ffce9d'), 0.17),
  }
  const colors = slots.map((name) => palette[name] ?? new Color(name))
  const geo = new BufferGeometry()
  const pos = new Float32Array(count * 3),
    normal = new Float32Array(count * 3),
    rgb = new Float32Array(count * 3)
  const uv = part === 'head' ? new Float32Array(count * 2) : undefined
  let cursor = offset
  for (let i = 0; i < count; i++, cursor += 10) {
    const j = i * 3
    for (let k = 0; k < 3; k++) {
      pos[j + k] = data.getInt16(cursor + 2 * k, true) / 16000
      normal[j + k] = data.getInt8(cursor + 6 + k) / 127
    }
    const col = colors[data.getUint8(cursor + 9)]
    const shade = uv ? 1 - Math.max(0, Math.min(0.24, pos[j + 1] * 1.65)) : 1
    rgb[j] = col.r * shade
    rgb[j + 1] = col.g * shade
    rgb[j + 2] = col.b * shade
    if (uv) {
      uv[i * 2] = pos[j + 2] > 0.01 ? 0.5 + pos[j] / 1.24 : 0
      uv[i * 2 + 1] = 0.5 + pos[j + 1] / 1.24
    }
  }
  const indices = []
  for (let i = 0; i < indexCount; i++) indices.push(data.getUint16(cursor + i * 2, true))
  geo.setIndex(indices)
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(normal, 3))
  geo.setAttribute('color', new Float32BufferAttribute(rgb, 3))
  if (uv) geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  const node = new Mesh(geo, mat)
  parent.add(node)
  return node
}
