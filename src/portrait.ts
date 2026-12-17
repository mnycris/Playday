import { CanvasTexture, MeshLambertMaterial, SRGBColorSpace } from 'three'
import { skins, type Look } from './appearance.ts'

// One expression atlas surface per player. Repaint only on an expression
// change. Project the ink onto the cheek mesh, including over its curvature.
export class Portrait {
  private surface = document.createElement('canvas')
  private g: CanvasRenderingContext2D
  private texture: CanvasTexture
  private look: Look
  private last = -1
  material: MeshLambertMaterial
  constructor(look: Look) {
    this.look = { ...look }
    this.surface.width = this.surface.height = 512
    this.g = this.surface.getContext('2d')!
    this.texture = new CanvasTexture(this.surface)
    this.texture.colorSpace = SRGBColorSpace
    this.material = new MeshLambertMaterial({ map: this.texture })
  }
  dispose() {
    this.texture.dispose()
    this.material.dispose()
  }
  express(eye: number, mouth: number) {
    const key = eye * 4 + mouth
    if (key === this.last) return
    this.last = key
    const g = this.g,
      variant = this.look.face
    const dark = '#291932',
      milk = '#fffcf2'
    function oval(x: number, y: number, w: number, h: number, c: string | CanvasGradient, angle = 0) {
      g.beginPath()
      g.ellipse(x, y, w, h, angle, 0, Math.PI * 2)
      g.fillStyle = c
      g.fill()
    }
    function path(d: string, c: string, width = 0) {
      const shape = new Path2D(d)
      if (width) {
        g.strokeStyle = c
        g.lineWidth = width
        g.stroke(shape)
      } else {
        g.fillStyle = c
        g.fill(shape)
      }
    }
    g.save()
    g.fillStyle = skins[this.look.skin]
    g.fillRect(0, 0, 512, 512)
    const shade = g.createLinearGradient(0, 170, 0, 500)
    shade.addColorStop(0, '#963d3a66')
    shade.addColorStop(0.28, '#ffb47600')
    shade.addColorStop(0.66, '#ffb47600')
    shade.addColorStop(1, '#d7606166')
    g.fillStyle = shade
    g.fillRect(0, 0, 512, 512)
    g.lineCap = 'round'
    g.translate(256, 256)
    for (const s of [-1, 1]) {
      g.save()
      g.scale(s, 1)
      const flush = g.createRadialGradient(159, 72, 5, 159, 72, 62)
      flush.addColorStop(0, '#ff4a5599')
      flush.addColorStop(1, '#ff586900')
      oval(159, 72, 67, 48, flush)
      if (variant === 2) {
        for (const [x, y] of [
          [121, 75],
          [144, 65],
          [183, 64],
          [161, 81],
          [192, 83],
        ])
          oval(x, y, 5, 5, '#733731a6')
      } else if (variant === 1) path('M129 74 L181 63', milk, 10)
      else for (let j = 0; j < 3; j++) oval(142 + 14 * j, 74, 3.8, 8, '#fff2c299', 0.41)
      g.translate(94, 16)
      const focus = variant === 1
      if (eye === 2) g.rotate(0.26)
      if (focus) g.rotate(-0.16)
      path('M-37 -64 Q-10 -92 30 -70 Q37 -65 33 -61 Q4 -68 -31 -57 Q-40 -55 -37 -64', dark)
      if (eye === 1) path('M-30 8 Q0 -33 32 8', dark, 12)
      else if (eye === 3) {
        path('M-23 -20 L23 24 M-23 24 L23 -20', dark, 13)
      } else {
        if (focus) g.scale(1.05, 0.82)
        oval(0, 4, 36, 47, milk)
        oval(-3, -1, 31, 45, dark)
        const iris = g.createLinearGradient(0, 0, 0, 43)
        iris.addColorStop(0, dark)
        iris.addColorStop(1, ['#c25929', '#409cc7', '#25b699', '#b853c1'][variant])
        oval(-3, 4, 27, 36, iris)
        oval(-3, -6, 20, 32, dark)
        path('M-38 -6 C-39 -57 17 -69 36 -20 L40 -8 Q5 -61 -38 -6', dark)
        if (variant === 3) {
          path('M22 -23 Q41 -25 48 -34 Q45 -13 29 -12', dark)
          path('M-10 -38 Q-8 -18 10 -16 Q-7 -14 -10 6 Q-12 -14 -31 -16 Q-13 -18 -10 -38', milk)
        } else oval(-10 * s, -19, 10.5, 12, milk)
        oval(10 * s, 15, 4, 5, milk)
      }
      g.restore()
    }
    oval(0, 63, 12, 6, '#a2463880')
    oval(-3, 57, 7, 3, '#ffdda0')
    if (mouth === 0) {
      path('M-56 94 C-57 83 -38 93 0 93 C36 93 56 82 56 94 Q43 143 0 142 Q-43 143 -56 94', dark)
      path('M-47 97 Q0 104 47 97 Q45 108 33 109 Q0 113 -33 109 Q-44 108 -47 97', milk)
      path('M-28 128 Q0 105 28 128 Q0 146 -28 128', '#ff6d79')
    } else if (mouth === 1) path('M-39 97 Q-1 129 40 95', dark, 10)
    else if (mouth === 2) path('M-34 119 Q0 89 34 119', dark, 10)
    else oval(0, 111, 22, 27, dark)
    g.restore()
    this.texture.needsUpdate = true
  }
}
