import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { BASE, BOX, SINGLE, netHeight } from './ballistics.ts'

export function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function lights(scene: T.Scene) {
  scene.background = new T.Color(0x9fe5ff)
  scene.fog = new T.Fog(0xbcf0ff, 34, 125)
  const sun = new T.DirectionalLight(0xfff4d9, 2.03)
  sun.position.set(-6, 10, 5)
  scene.add(sun, new T.HemisphereLight(0xfffaff, 0xffecd9, 1.94))
  const geo = new T.SphereGeometry(160, 32, 64)
  const pos = geo.attributes.position
  const colors = []
  for (let i = 0; i < pos.count; i++) {
    const t = Math.max(0, pos.getY(i) / 160)
    const col = new T.Color(0xb9f9ff)
      .lerp(new T.Color(0x38bfff), 1 - Math.exp(-11 * t))
      .lerp(new T.Color(0x1678ef), Math.min(1, 1.7 * t))
    colors.push(col.r, col.g, col.b)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const sky = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true, fog: false, depthWrite: false }),
  )
  sky.renderOrder = -10
  scene.add(sky)
  return sky
}

export function court(scene: T.Scene) {
  // Bake the painted lines, posts, pads and boards into one static batch.
  const geometry: T.BufferGeometry[] = []
  function box(x: number, y: number, z: number, w: number, h: number, d: number, tint: number) {
    const g = new T.BoxGeometry(w, h, d)
    const c = new T.Color(tint)
    const rgb = []
    for (let i = 0; i < g.attributes.position.count; i++) rgb.push(c.r, c.g, c.b)
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    geometry.push(g.translate(x, y, z))
  }
  const ivory = 0xfffef3,
    blue = 0x218ddc,
    navy = 0x18448a,
    mint = 0x0fbcae
  const outer = 5.485
  box(0, -0.17, 0, 17, 0.32, 32, mint)
  // Adjacent faces avoid depth flicker across the service boxes on mobile.
  box(0, -0.035, 0, SINGLE * 2, 0.07, BOX * 2, 0x299be6)
  for (const s of [-1, 1]) {
    box((s * (outer + SINGLE)) / 2, -0.035, 0, outer - SINGLE, 0.07, BASE * 2, blue)
    box(0, -0.035, (s * (BASE + BOX)) / 2, SINGLE * 2, 0.07, BASE - BOX, blue)
  }
  function line(x: number, z: number, w: number, d: number) {
    box(x, 0.003, z, w, 0.005, d, ivory)
  }
  line(0, 0, 0.06, BOX * 2)
  for (const s of [-1, 1]) {
    line(0, s * BASE, outer * 2, 0.092)
    line(0, s * BOX, SINGLE * 2, 0.066)
    line(0, s * (BASE - 0.14), 0.069, 0.28)
    for (const x of [outer, SINGLE]) line(x * s, 0, 0.065, BASE * 2)
    box(outer * s, 0.55, 0, 0.13, 1.12, 0.13, navy)
    box(outer * s, 0.44, 0, 0.21, 0.9, 0.22, 0x1056ac)
    box(outer * s, 0.86, 0, 0.215, 0.04, 0.23, 0xffdc4f)
    box(outer * s, 1.1, 0, 0.145, 0.07, 0.145, ivory)
    box(8.42 * s, 0.38, 0, 0.14, 0.8, 31.9, navy)
    box(8.42 * s, 0.81, 0, 0.155, 0.06, 31.9, 0x67e6ce)
  }
  box(0, 0.42, -15.91, 17, 0.87, 0.17, navy)
  box(0, 0.88, -15.91, 17, 0.06, 0.18, 0x67e6ce)
  const mesh = new T.Mesh(mergeGeometries(geometry), new T.MeshLambertMaterial({ vertexColors: true }))
  scene.add(mesh)
  // High contrast top tape over a fine mesh, softened by mipmaps at distance.
  const netTex = paint(1024, 128, (g) => {
    g.fillStyle = '#153662b0'
    for (let i = 0; i < 1024; i += 10) g.fillRect(i, 0, 2, 128)
    for (let j = 6; j < 128; j += 12) g.fillRect(0, j, 1024, 2)
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, 1024, 8)
    g.fillRect(509, 0, 6, 128)
  })
  const netGeo = new T.PlaneGeometry(outer * 2, 1, 24, 1)
  const pos = netGeo.attributes.position
  for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) > 0 ? netHeight(pos.getX(i)) : 0)
  scene.add(
    new T.Mesh(
      netGeo,
      new T.MeshBasicMaterial({ map: netTex, transparent: true, side: T.DoubleSide, depthWrite: false }),
    ),
  )

  const banner = paint(2048, 108, (g) => {
    g.fillStyle = '#154689'
    g.fillRect(0, 0, 2048, 108)
    for (let i = 0; i < 5; i++) {
      g.save()
      g.translate(i * 410, 0)
      g.fillStyle = ['#1573c6', '#0c9d9b', '#ff6754', '#0c9d9b', '#1573c6'][i]
      g.fillRect(2, 0, 406, 108)
      g.translate(45, 54)
      g.fillStyle = '#ffe452'
      g.beginPath()
      g.arc(0, 0, 27, Math.PI, 0)
      g.fill()
      g.lineWidth = 6
      g.strokeStyle = '#fff'
      for (const y of [8, 20]) {
        g.beginPath()
        g.moveTo(-30, y)
        g.bezierCurveTo(-8, y - 10, 9, y + 8, 30, y)
        g.stroke()
      }
      g.fillStyle = 'white'
      g.textAlign = 'center'
      g.font = 'italic 900 48px Lilita, sans-serif'
      g.fillText(i % 2 ? 'SUNBEAM' : 'PLAYDAY!', 235, 18)
      g.restore()
    }
  })
  const mat = new T.MeshBasicMaterial({ map: banner })
  const back = new T.Mesh(new T.PlaneGeometry(17, 0.83), mat)
  back.position.set(0, 0.425, -15.81)
  scene.add(back)
  for (const side of [-1, 1]) {
    for (const z of [-8, 8]) {
      const board = new T.Mesh(new T.PlaneGeometry(15.96, 0.79), mat)
      board.rotation.y = (-side * Math.PI) / 2
      board.position.set(side * 8.34, 0.4, z)
      scene.add(board)
    }
  }
  // Fade under the boards and net and anchor the court in the sand.
  const shade = paint(256, 64, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 64)
    grad.addColorStop(0, '#11285c80')
    grad.addColorStop(1, '#12276200')
    g.fillStyle = grad
    g.fillRect(0, 0, 256, 64)
  })
  const sm = new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false })
  for (const s of [-1, 0, 1]) {
    const shadow = new T.Mesh(new T.PlaneGeometry(s ? 31.7 : 16.68, 0.7), sm)
    shadow.rotation.order = 'YXZ'
    shadow.rotation.x = -Math.PI / 2
    shadow.rotation.y = (-s * Math.PI) / 2
    shadow.position.set(8 * s, 0.008, s ? 0 : -15.45)
    scene.add(shadow)
  }
  const shadeNet = new T.Mesh(
    new T.PlaneGeometry(outer * 2, 0.47),
    new T.MeshBasicMaterial({ color: 0x0b3773, transparent: true, opacity: 0.22, depthWrite: false }),
  )
  shadeNet.rotation.x = -Math.PI / 2
  shadeNet.position.set(0.26, 0.009, -0.24)
  scene.add(shadeNet)
}

let blob: T.Texture
export function shadow(width: number, depth: number, opacity: number) {
  blob ??= paint(128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, '#031342')
    grad.addColorStop(0.68, '#031342ec')
    grad.addColorStop(1, '#03134200')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
  })
  const shade = new T.Mesh(
    new T.PlaneGeometry(width, depth),
    new T.MeshBasicMaterial({ map: blob, transparent: true, opacity, depthWrite: false }),
  )
  shade.rotation.x = -Math.PI / 2
  return shade
}
