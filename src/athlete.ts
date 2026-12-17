import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshLambertMaterial,
  Vector3,
  MathUtils,
} from 'three'

export type Look = { skin: number; hair: number; style: number; kit: number; face: number }
export const skins = ['#f3a975', '#ffcfad', '#bb7046', '#844430', '#57312c', '#df9156']
export const hairs = ['#472637', '#1d203b', '#a84a26', '#ffc350', '#7840a2', '#149894']
export const kits = ['#ff403e', '#00ac9e', '#4979ff', '#ffab13', '#cc59ca', '#0d3a66']
export const faces = ['Cheery', 'Focused', 'Freckles', 'Sparkle']
export const styles = ['Sunburst', 'Puffs', 'Breaker', 'Pony']

export type Pose = {
  vx: number
  vz: number
  action: 'idle' | 'ready' | 'serve' | 'swing' | 'win' | 'lose' | 'close' | 'miss'
  time: number
  side: number
  anticipation: number
  contact?: { x: number; y: number; z: number }
}

const cream = '#fff9e8'
const gold = '#ffdb43'
const navy = '#193550'
const ink = '#2c1a32'
const { cos, sin, PI } = Math
const { lerp, smoothstep, clamp, damp } = MathUtils
type Ring = [y: number, width: number, depth: number, x?: number, z?: number]
type Knot = [x: number, y: number, z: number, radius: number]

/** One indexed, vertex-coloured mesh per rigid joint, including its trim and decals. */
class Part {
  private positions: number[] = []
  private colors: number[] = []
  private indices: number[] = []
  private grid(shade: string, rows: number, sides: number, point: (i: number, s: number, c: number) => void) {
    const base = this.positions.length / 3
    const rgb = new Color(shade)
    for (let i = 0; i < rows; i++) {
      const row = base + sides * i
      for (let j = 0; j < sides; j++) {
        const a = (2 * PI * j) / sides
        point(i, sin(a), cos(a))
        this.colors.push(rgb.r, rgb.g, rgb.b)
        if (!i) continue
        const l = row + j
        const r = row + ((j + 1) % sides)
        this.indices.push(l - sides, r - sides, l, l, r - sides, r)
      }
    }
  }

  rings(shade: string, profile: Ring[], sides = 20) {
    this.grid(shade, profile.length, sides, (i, s, c) => {
      const [y, rx, rz, x = 0, z = 0] = profile[i]
      this.positions.push(x + s * rx, y, z + c * rz)
    })
  }

  oval(
    shade: string,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    roll = 0,
    yaw = 0,
    n = 12,
  ) {
    const m = Math.ceil(n * 0.6)
    this.grid(shade, m + 1, n, (i, s, c) => {
      const a = PI * (i / m - 0.5)
      const u = s * rx * cos(a)
      const v = ry * sin(a)
      const w = c * rz * cos(a)
      const h = u * cos(roll) - v * sin(roll)
      this.positions.push(
        x + h * cos(yaw) + w * sin(yaw),
        y + u * sin(roll) + v * cos(roll),
        z + w * cos(yaw) - h * sin(yaw),
      )
    })
  }

  // A tapered ribbon with a rounded cross-section. Used for locks, seams and the racquet.
  stroke(shade: string, points: Knot[], depth = 1, n = 8) {
    let ux = 1,
      uy = 0
    this.grid(shade, points.length, n, (i, s, c) => {
      if (s === 0) {
        const a = points[Math.max(0, i - 1)],
          b = points[Math.min(i + 1, points.length - 1)]
        const dx = b[0] - a[0],
          dy = b[1] - a[1]
        const d = Math.hypot(dx, dy) || 1
        ux = dy / d
        uy = -dx / d
      }
      const [x, y, z, r] = points[i]
      this.positions.push(x + r * s * ux, y + r * s * uy, z + r * c * depth)
    })
  }

  // Bake contact shading into vertex colours once, including creases under the kit.
  shadeByHeight(light: (y: number) => number) {
    for (let i = 0; i < this.colors.length; i += 3) {
      const f = light(this.positions[i + 1])
      this.colors[i] *= f
      this.colors[i + 1] *= f
      this.colors[i + 2] *= f
    }
  }

  bind(parent: Group, material: MeshLambertMaterial) {
    const geo = new BufferGeometry()
    geo.setIndex(this.indices)
    geo.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    geo.computeVertexNormals()
    const joint = new Mesh(geo, material)
    parent.add(joint)
    return joint
  }
}

function face(skin: string, variant: number) {
  const f = new Part()
  f.rings(
    skin,
    [
      [-0.466, 0, 0, 0, 0.07],
      [-0.445, 0.2, 0.205, 0, 0.07],
      [-0.39, 0.345, 0.33, 0, 0.06],
      [-0.316, 0.445, 0.42, 0, 0.05],
      [-0.2, 0.53, 0.478, 0, 0.03],
      [-0.08, 0.56, 0.502, 0, 0.02],
      [0.09, 0.559, 0.497, 0, 0.018],
      [0.22, 0.526, 0.47],
      [0.35, 0.43, 0.365],
      [0.44, 0.24, 0.21],
      [0.48, 0, 0],
    ],
    32,
  )
  const blush = '#' + new Color(skin).lerp(new Color('#ff3947'), 0.27).getHexString()
  f.oval(skin, 0, -0.139, 0.518, 0.039, 0.028, 0.034, 0, 0, 10)
  for (const s of [-1, 1]) {
    f.oval(skin, 0.548 * s, -0.133, 0.008, 0.109, 0.13, 0.087, -s * 0.3)
    f.oval(blush, 0.562 * s, -0.14, 0.074, 0.056, 0.071, 0.02, -s * 0.3)
    if (variant === 1) {
      f.oval(cream, 0.327 * s, -0.139, 0.423, 0.103, 0.015, 0.013, 0.21 * s, 0.66 * s, 10)
    } else {
      f.oval(blush, 0.354 * s, -0.173, 0.395, 0.113, 0.053, 0.024, 0, 0.72 * s)
      if (variant === 2) {
        const freckle = '#' + new Color(skin).multiplyScalar(0.28).getHexString()
        for (let i = 0; i < 5; i++) {
          const r = 0.013 + (i % 2) * 0.004
          f.oval(
            freckle,
            s * (0.259 + 0.037 * i),
            -0.154 - (i % 2) * 0.046,
            0.481 - 0.022 * i - 0.0012 * i * i,
            r,
            r,
            0.012,
            0,
            s * 0.679,
            8,
          )
        }
      } else {
        for (let k = 0; k < 2; k++)
          f.oval(
            '#ffc4a0',
            s * (0.337 + k * 0.029),
            -0.168,
            0.434 - k * 0.024,
            0.008,
            0.017,
            0.007,
            -0.45,
            0.7 * s,
            6,
          )
      }
    }
  }
  f.shadeByHeight((y) => 1 - 0.217 * smoothstep(y, 0.078, 0.164))
  return f
}

function eyes(mood: 'open' | 'joy' | 'worry' | 'dazed', variant: number) {
  const f = new Part()
  for (const s of [-1, 1]) {
    const x = s * 0.2
    const focused = variant === 1,
      sparkle = variant === 3
    const h = mood === 'worry' ? -0.035 : focused ? 0.031 : 0
    const thickness = focused ? 0.029 : variant === 2 ? 0.013 : 0.018
    f.stroke(ink, [
      [x - 0.082 * s, 0.083 - h, 0.502, focused ? 0.017 : 0.006],
      [x - 0.04 * s, 0.102 - h * 0.49, 0.483, thickness],
      [x + 0.015 * s, 0.112, 0.461, thickness],
      [x + 0.075 * s, 0.094 + h, 0.436, 0.004],
    ])
    if (mood === 'dazed') {
      for (const d of [-1, 1])
        f.stroke(ink, [
          [x - 0.055, -0.05 - 0.059 * d, 0.482 + 0.021 * s, 0.018],
          [x + 0.055, -0.05 + 0.059 * d, 0.482 - 0.021 * s, 0.018],
        ])
    } else if (mood === 'joy') {
      f.stroke(ink, [
        [x - 0.071 * s, -0.071, 0.512, 0.006],
        [x - 0.046 * s, -0.021, 0.504, 0.023],
        [x, -0.007, 0.491, 0.024],
        [x + 0.048 * s, -0.023, 0.471, 0.021],
        [x + 0.075 * s, -0.063, 0.453, 0.005],
      ])
    } else {
      const height = focused ? 0.078 : sparkle ? 0.115 : variant === 2 ? 0.094 : 0.104
      f.oval(ink, x, -0.044, 0.482, sparkle ? 0.083 : 0.065, height, 0.031, 0, s * 0.34, 16)
      const iris = ['#673a43', '#bf6937', '#15978c', '#b257b7'][variant]
      f.oval(iris, x, -0.044 - height * 0.58, 0.503, 0.039, 0.026, 0.008, 0, s * 0.34)
      if (sparkle) {
        f.stroke(ink, [
          [x + 0.06 * s, -0.028, 0.453, 0.019],
          [x + 0.095 * s, 0.022, 0.441, 0.017],
          [x + 0.113 * s, 0.052, 0.428, 0.003],
        ])
        f.stroke(cream, [
          [x - 0.01, 0.053, 0.513, 0.001],
          [x - 0.01, 0.002, 0.516, 0.018],
          [x - 0.01, -0.048, 0.516, 0.001],
        ])
        f.stroke(cream, [
          [x - 0.051, 0.002, 0.516 + 0.013 * s, 0.001],
          [x - 0.01, 0.002, 0.516, 0.019],
          [x + 0.035, 0.002, 0.516 - 0.013 * s, 0.001],
        ])
      } else {
        f.oval(
          cream,
          x - 0.016,
          focused ? -0.022 : -0.007,
          0.511 + 0.006 * s,
          0.024,
          0.027,
          0.009,
          0,
          s * 0.34,
          10,
        )
      }
      f.oval(cream, x + 0.02, focused ? -0.074 : -0.09, 0.508 - 0.007 * s, 0.01, 0.011, 0.006, 0, s * 0.34, 8)
    }
  }
  return f
}

function mouth(mood: 'grin' | 'smile' | 'worried' | 'gasp', variant: number) {
  const f = new Part()
  if (mood === 'grin') {
    f.rings(
      ink,
      [
        [-0.303, 0.005, 0.006, 0, 0.471],
        [-0.29, 0.061, 0.018, 0, 0.473],
        [-0.253, 0.099, 0.019, 0, 0.488],
        [-0.198, 0.123, 0.02, 0, 0.499],
        [-0.194, 0.118, 0.017, 0, 0.499],
        [-0.19, 0.02, 0.004, 0, 0.495],
      ],
      16,
    )
    f.oval('#ff6874', 0, -0.271, 0.495, 0.061, 0.027, 0.009)
    if (variant === 2) f.oval(cream, 0, -0.207, 0.514, 0.104, 0.017, 0.012)
  } else if (mood === 'gasp') {
    f.oval(ink, 0, -0.243, 0.489, 0.059, 0.071, 0.022)
  } else {
    const d = mood === 'smile' ? 1 : -1
    const points: Knot[] = []
    for (let i = -5; i <= 5; i++) {
      const y = -0.231 + d * (0.058 * (i / 5) ** 2 - 0.027) + (variant === 1 ? i * 0.006 : 0)
      points.push([0.021 * i, y, 0.498 + 0.27 * (y + 0.23) - 0.0004 * i * i, 0.014 - 0.007 * (i / 5) ** 4])
    }
    f.stroke(ink, points)
  }
  return f
}

function haircut(look: Look) {
  const part = new Part()
  const hair = hairs[look.hair],
    kit = kits[look.kit]
  const shine = '#' + new Color(hair).lerp(new Color('#ffd3b0'), 0.048).getHexString()
  // Undercut, shaped to clear the cheeks at the temples.
  part.oval(hair, 0, 0.035, -0.135, 0.584, 0.499, 0.417, 0, 0, 24)
  part.rings(
    hair,
    [
      [0.16, 0.562, 0.488],
      [0.27, 0.593, 0.534],
      [0.389, 0.567, 0.5],
      [0.505, 0.47, 0.42],
      [0.584, 0.32, 0.27],
      [0.628, 0.04, 0.05],
      [0.63, 0, 0],
    ],
    28,
  )
  part.rings(
    kit,
    [
      [0.143, 0.56, 0.54, 0, -0.013],
      [0.151, 0.595, 0.565, 0, -0.018],
      [0.236, 0.61, 0.57, 0, -0.014],
      [0.315, 0.608, 0.551, 0, -0.009],
      [0.323, 0.581, 0.514, 0, -0.006],
    ],
    32,
  )
  part.rings(
    cream,
    [
      [0.178, 0.606, 0.574, 0, -0.017],
      [0.206, 0.611, 0.576, 0, -0.016],
    ],
    32,
  )
  for (const s of [-1, 1]) {
    part.stroke(
      hair,
      [
        [0.506 * s, 0.22, 0.209, 0.072],
        [0.537 * s, 0.097, 0.192, 0.058],
        [0.519 * s, -0.067, 0.191, 0.031],
        [0.49 * s, -0.124, 0.198, 0.001],
      ],
      1.35,
    )
  }
  if (look.style !== 3) {
    // The ends of the terry tie break up the silhouette in the chase camera.
    part.oval(kit, -0.265, 0.23, -0.52, 0.11, 0.105, 0.081)
    part.stroke(
      kit,
      [
        [-0.27, 0.237, -0.532, 0.049],
        [-0.398, 0.192, -0.569, 0.078],
        [-0.52, 0.11, -0.535, 0.069],
        [-0.629, 0.061, -0.502, 0.014],
      ],
      0.28,
    )
    part.stroke(
      kit,
      [
        [-0.267, 0.192, -0.534, 0.038],
        [-0.302, 0.086, -0.596, 0.058],
        [-0.375, -0.046, -0.566, 0.071],
        [-0.388, -0.141, -0.498, 0.021],
      ],
      0.35,
    )
    part.oval(cream, -0.282, 0.227, -0.593, 0.023, 0.082, 0.021, 0.34)
  }
  if (look.style === 0) {
    part.stroke(
      hair,
      [
        [0.48, 0.21, 0.23, 0.023],
        [0.35, 0.365, 0.316, 0.172],
        [0.19, 0.469, 0.36, 0.175],
        [-0.03, 0.451, 0.4, 0.192],
        [-0.25, 0.354, 0.416, 0.146],
        [-0.43, 0.323, 0.414, 0.085],
        [-0.587, 0.386, 0.36, 0.002],
      ],
      1.13,
      14,
    )
    part.stroke(
      hair,
      [
        [0.135, 0.495, 0.349, 0.105],
        [0.341, 0.396, 0.311, 0.143],
        [0.496, 0.29, 0.26, 0.115],
        [0.649, 0.263, 0.2, 0.001],
      ],
      1.4,
      12,
    )
    part.stroke(
      hair,
      [
        [0.19, 0.507, 0.055, 0.14],
        [0.133, 0.613, 0.062, 0.127],
        [0.028, 0.718, 0.09, 0.083],
        [-0.067, 0.751, 0.105, 0.047],
        [-0.168, 0.797, 0.117, 0.001],
      ],
      1.2,
      12,
    )
    part.stroke(
      hair,
      [
        [0.108, 0.515, -0.12, 0.084],
        [0.203, 0.659, -0.12, 0.069],
        [0.336, 0.732, -0.127, 0.001],
      ],
      1.2,
      12,
    )
    part.stroke(
      shine,
      [
        [-0.339, 0.342, 0.567, 0.001],
        [-0.216, 0.384, 0.599, 0.031],
        [-0.089, 0.451, 0.62, 0.028],
        [0.078, 0.489, 0.602, 0.001],
      ],
      0.4,
    )
  } else if (look.style === 1) {
    for (const s of [-1, 1]) {
      const x = 0.464 * s
      part.oval(kit, x, 0.413, -0.172, 0.193, 0.168, 0.184)
      for (let j = 0; j < 7; j++) {
        const a = (j * PI * 2) / 7
        part.oval(
          hair,
          x + s * (0.1 + 0.138 * cos(a)),
          0.52 + 0.134 * sin(a),
          -0.19,
          0.158,
          0.157,
          0.21,
          0,
          0,
          9,
        )
      }
      part.oval(hair, x + s * 0.098, 0.52, -0.092, 0.194, 0.189, 0.205)
      for (let i = 0; i < 3; i++)
        part.oval(hair, s * (0.092 + 0.18 * i), 0.424 - 0.022 * i, 0.396 - 0.042 * i, 0.156, 0.143, 0.137)
      part.stroke(hair, [
        [0.54 * s, 0.28, 0.238, 0.054],
        [0.59 * s, 0.09, 0.19, 0.039],
        [0.565 * s, 0.034, 0.189, 0.027],
        [0.586 * s, -0.045, 0.174, 0.001],
      ])
    }
  } else if (look.style === 2) {
    for (let j = 0; j < 5; j++) {
      const x = (j - 2) * 0.201
      const y = 0.7 - 0.159 * (x / 0.404) ** 2
      part.stroke(
        hair,
        [
          [x, 0.34, 0.292, 0.14],
          [x + 0.034, 0.429, 0.327, 0.137],
          [x + 0.07, (0.47 + y) * 0.5, 0.316, 0.095],
          [x + 0.205, y, 0.229, 0.001],
        ],
        1.63,
        12,
      )
    }
  } else {
    part.oval(kit, 0, 0.419, -0.464, 0.196, 0.168, 0.135)
    part.stroke(
      hair,
      [
        [0, 0.423, -0.47, 0.159],
        [0.182, 0.475, -0.593, 0.219],
        [0.394, 0.379, -0.662, 0.225],
        [0.524, 0.13, -0.7, 0.167],
        [0.544, -0.122, -0.693, 0.105],
        [0.693, -0.228, -0.632, 0.001],
      ],
      1,
      14,
    )
    part.stroke(
      hair,
      [
        [-0.416, 0.292, 0.218, 0.019],
        [-0.241, 0.442, 0.305, 0.127],
        [-0.084, 0.483, 0.368, 0.143],
        [0.164, 0.42, 0.421, 0.156],
        [0.416, 0.289, 0.38, 0.115],
        [0.538, 0.016, 0.287, 0.001],
      ],
      1.16,
      14,
    )
    part.stroke(
      hair,
      [
        [0.084, 0.467, 0.379, 0.078],
        [-0.16, 0.411, 0.409, 0.116],
        [-0.397, 0.326, 0.343, 0.104],
        [-0.543, 0.176, 0.269, 0.001],
      ],
      1.3,
      12,
    )
  }
  part.shadeByHeight((y) => 0.82 + 0.18 * smoothstep(y, -0.17, 0.54))
  return part
}

function uniform(skin: string, kit: string) {
  const u = new Part()
  u.rings(navy, [
    [-0.111, 0, 0],
    [-0.097, 0.31, 0.183],
    [-0.045, 0.313, 0.205],
    [0.081, 0.249, 0.172],
    [0.09, 0, 0],
  ])
  for (const s of [-1, 1]) {
    u.oval(navy, s * 0.158, -0.104, 0, 0.162, 0.083, 0.194)
    u.oval(cream, s * 0.295, -0.048, 0, 0.022, 0.062, 0.047, -s * 0.2)
  }
  u.rings(kit, [
    [0.02, 0.246, 0.186],
    [0.035, 0.311, 0.219],
    [0.067, 0.316, 0.224],
    [0.15, 0.297, 0.202],
    [0.33, 0.267, 0.192],
    [0.421, 0.288, 0.19],
    [0.488, 0.231, 0.166],
    [0.531, 0.142, 0.138],
  ])
  u.rings(cream, [
    [0.055, 0.318, 0.227],
    [0.077, 0.316, 0.224],
  ])
  u.rings(skin, [
    [0.429, 0.108, 0.096],
    [0.621, 0.111, 0.098],
  ])
  u.rings(cream, [
    [0.485, 0.227, 0.169],
    [0.542, 0.161, 0.156],
    [0.541, 0.121, 0.121],
  ])
  for (const s of [-1, 1]) {
    u.stroke(cream, [
      [0.23 * s, 0.128, 0.133, 0.003],
      [0.268 * s, 0.292, 0.011, 0.033],
      [0.286 * s, 0.411, 0.02, 0.02],
    ])
  }
  // Sunrise embroidery, matched by two racing stripes across the back.
  u.oval(gold, -0.111, 0.341, 0.178, 0.043, 0.045, 0.009, 0, -0.249)
  for (const d of [0, 0.054])
    u.stroke(cream, [
      [-0.162, 0.317 + d * 0.54, 0.161, 0.001],
      [-0.123, 0.322 + d * 0.54, 0.186, 0.011],
      [-0.068, 0.314 + d * 0.54, 0.201, 0.01],
      [-0.043, 0.327 + d * 0.54, 0.207, 0.001],
    ])
  for (const d of [0, 0.072]) {
    u.stroke(d ? cream : gold, [
      [-0.264, 0.131 + d, -0.091, 0.02],
      [-0.175, 0.166 + d, -0.17, 0.029],
      [0, 0.205 + d, -0.203, 0.031],
      [0.168, 0.257 + d, -0.164, 0.029],
      [0.264, 0.297 + d, -0.068, 0.02],
    ])
  }
  u.shadeByHeight(
    (y) => 1 - 0.46 * smoothstep(y, 0.31, 0.521) - 0.31 * (1 - smoothstep(Math.abs(y - 0.012), 0, 0.041)),
  )
  return u
}

function leg(skin: string, kit: string) {
  const p = new Part()
  p.rings(
    skin,
    [
      [0, 0.079, 0.077],
      [0.38, 0.096, 0.091],
    ],
    10,
  )
  p.rings(
    cream,
    [
      [-0.032, 0.087, 0.085],
      [0.15, 0.096, 0.095],
      [0.163, 0.094, 0.093],
      [0.165, 0.086, 0.084],
    ],
    10,
  )
  p.rings(
    kit,
    [
      [0.103, 0.096, 0.095],
      [0.127, 0.097, 0.097],
    ],
    10,
  )
  return p
}

function shoe(kit: string) {
  const p = new Part()
  p.rings(
    navy,
    [
      [0.005, 0, 0],
      [0.008, 0.111, 0.197, 0, 0.056],
      [0.029, 0.13, 0.215, 0, 0.06],
    ],
    16,
  )
  p.rings(
    cream,
    [
      [0.025, 0.132, 0.217, 0, 0.06],
      [0.071, 0.137, 0.214, 0, 0.06],
      [0.083, 0.124, 0.209, 0, 0.06],
    ],
    16,
  )
  p.rings(
    kit,
    [
      [0.073, 0.134, 0.209, 0, 0.058],
      [0.139, 0.128, 0.203, 0, 0.055],
      [0.17, 0.111, 0.154, 0, 0.019],
      [0.201, 0.108, 0.115],
      [0.201, 0.074, 0.071],
    ],
    16,
  )
  p.oval(cream, 0, 0.109, 0.183, 0.124, 0.061, 0.092)
  for (const z of [0.111, 0.146]) p.oval(cream, 0, 0.21 - z * 0.245, z, 0.073, 0.011, 0.015, 0, 0, 8)
  for (const s of [-1, 1]) p.oval(gold, 0.127 * s, 0.125, 0.043, 0.009, 0.034, 0.028, 0, 0, 8)
  return p
}

function arm(skin: string, kit: string) {
  // Local +Y along the forearm. The cuff stays at the hand through extension.
  const a = new Part()
  a.rings(
    kit,
    [
      [-0.103, 0, 0],
      [-0.067, 0.113, 0.108],
      [0.023, 0.133, 0.121],
      [0.16, 0.114, 0.103],
    ],
    12,
  )
  a.rings(
    cream,
    [
      [0.129, 0.12, 0.112],
      [0.168, 0.116, 0.107],
      [0.173, 0.083, 0.081],
    ],
    12,
  )
  a.rings(
    skin,
    [
      [0.143, 0.092, 0.084],
      [0.27, 0.079, 0.075],
      [0.421, 0.082, 0.08],
    ],
    12,
  )
  a.rings(
    cream,
    [
      [0.307, 0.073, 0.073],
      [0.314, 0.096, 0.091],
      [0.403, 0.101, 0.097],
      [0.41, 0.076, 0.073],
    ],
    12,
  )
  a.rings(
    kit,
    [
      [0.339, 0.099, 0.096],
      [0.364, 0.101, 0.097],
    ],
    12,
  )
  return a
}

function fist(skin: string, s: number) {
  const f = new Part()
  f.oval(skin, 0, 0, 0, 0.127, 0.132, 0.117)
  f.oval(skin, -0.076 * s, 0.046, 0.069, 0.061, 0.074, 0.055, -0.67 * s)
  return f
}

function racket(kit: string) {
  const r = new Part()
  r.rings(
    navy,
    [
      [-0.165, 0, 0],
      [-0.163, 0.05, 0.05],
      [0.16, 0.038, 0.038],
      [0.182, 0.041, 0.041],
      [0.238, 0.034, 0.034],
    ],
    10,
  )
  r.rings(
    cream,
    [
      [-0.15, 0.051, 0.051],
      [0.131, 0.044, 0.044],
    ],
    10,
  )
  for (const s of [-1, 1]) {
    r.stroke(navy, [
      [0, 0.2, 0, 0.034],
      [0.053 * s, 0.309, 0, 0.027],
      [0.158 * s, 0.419, 0, 0.022],
    ])
    r.stroke(cream, [
      [0.023 * s, 0.246, 0, 0.031],
      [0.051 * s, 0.305, 0, 0.029],
    ])
  }
  function hoop(color: string, offset: number, radius: number, min: number, max: number) {
    const path: Knot[] = []
    for (let i = min; i <= max; i++) {
      const a = (i * PI) / 18
      path.push([(0.278 + offset) * sin(a), 0.699 + (0.341 + offset) * cos(a), 0, radius])
    }
    r.stroke(color, path, 1, 8)
  }
  hoop(navy, 0, 0.039, 0, 36)
  hoop(cream, -0.027, 0.017, 0, 36)
  hoop(kit, 0.016, 0.036, -12, 12)
  hoop(gold, 0.016, 0.039, -11, -10)
  hoop(gold, 0.016, 0.039, 10, 11)
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.046,
      y = i * 0.055
    const h = 0.337 * Math.sqrt(1 - (i / 6) ** 2)
    const w = 0.275 * Math.sqrt(1 - (i / 6) ** 2)
    r.stroke(
      cream,
      [
        [x, 0.699 - h, 0, 0.005],
        [x, 0.699 + h, 0, 0.005],
      ],
      1,
      4,
    )
    r.stroke(
      cream,
      [
        [-w, 0.699 + y, 0.002, 0.005],
        [w, 0.699 + y, 0.002, 0.005],
      ],
      1,
      4,
    )
  }
  return r
}

const up = new Vector3(0, 1, 0)

/** Animation consumes local velocities and contact offsets. No pose can change the simulation. */
export class Athlete {
  readonly root = new Group()
  private body = new Group()
  private head = new Group()
  private hair: Mesh
  private shoes: Mesh[] = []
  private legs: Mesh[] = []
  private hands: Mesh[] = []
  private arms: Mesh[] = []
  private bat: Mesh
  private eyes: Mesh[]
  private mouths: Mesh[]
  private material = new MeshLambertMaterial({ vertexColors: true })
  private offset = new Vector3()
  private elapsed = 0
  private blinkOffset: number
  private focused: boolean
  private stride = 0
  private dx = 0
  private dz = 0
  private speed = 0

  constructor(look: Look) {
    const skin = skins[look.skin],
      kit = kits[look.kit],
      mat = this.material
    this.blinkOffset = 0.49 * look.style + 0.13 * look.skin
    this.focused = look.face === 1
    this.root.add(this.body)
    this.body.add(this.head)
    uniform(skin, kit).bind(this.body, mat)
    face(skin, look.face).bind(this.head, mat)
    this.hair = haircut(look).bind(this.head, mat)
    this.eyes = (['open', 'joy', 'worry', 'dazed'] as const).map((m) =>
      eyes(m, look.face).bind(this.head, mat),
    )
    this.mouths = (['grin', 'smile', 'worried', 'gasp'] as const).map((m) =>
      mouth(m, look.face).bind(this.head, mat),
    )
    for (const s of [-1, 1]) {
      this.legs.push(leg(skin, kit).bind(this.root, mat))
      this.shoes.push(shoe(kit).bind(this.root, mat))
      this.arms.push(arm(skin, kit).bind(this.root, mat))
      this.hands.push(fist(skin, s).bind(this.root, mat))
    }
    this.bat = racket(kit).bind(this.root, mat)
    this.pose(0, { vx: 0, vz: 0, action: 'idle', time: 0, side: 1, anticipation: 0 })
  }

  dispose() {
    this.root.removeFromParent()
    this.root.traverse((node) => {
      if (node instanceof Mesh) node.geometry.dispose()
    })
    this.material.dispose()
  }

  pose(dt: number, state: Pose) {
    const { action, time: t, side, contact } = state
    this.elapsed += dt
    const clock = this.elapsed
    const idle = action === 'idle'
    const win = action === 'win',
      loss = action === 'lose',
      oops = action === 'miss',
      close = action === 'close'
    const serve = action === 'serve',
      swing = action === 'swing'
    const breath = sin(clock * 3.48)
    this.dx = damp(this.dx, clamp(state.vx / 5, -1, 1), 13, dt)
    this.dz = damp(this.dz, clamp(state.vz / 5, -1, 1), 13, dt)
    this.speed = damp(this.speed, Math.min(1, Math.hypot(state.vx, state.vz) / 5), 16, dt)
    const speed = this.speed
    this.stride += dt * (8 + 9 * speed)
    const jog = cos(this.stride) * speed
    const bounce = Math.abs(sin(this.stride)) * speed
    const phase = Math.min(1, Math.max(0, t)) * PI * 2
    const jump = win ? Math.max(0, sin(phase - 0.65)) : 0
    const slump = loss || oops ? smoothstep(t, 0, 0.29) : 0
    const celebrate = win ? smoothstep(t, 0.036, 0.217) : 0
    const shock = close ? smoothstep(t, 0, 0.09) * (1 - smoothstep(t, 0.39, 0.87)) : 0
    const charge = clamp(state.anticipation, 0, 1)
    // Negative time prepares the serve. A buffered return anticipates the side of play.
    const setup = serve ? 1 - smoothstep(t, -0.5, -0.24) : 0
    const toss = serve ? smoothstep(t, -0.54, -0.437) * (1 - smoothstep(t, -0.437, -0.24)) : 0
    const windup = serve ? 1 - smoothstep(t, -0.25, 0) : swing ? 1 - smoothstep(t, -0.16, 0) : charge
    const strike =
      serve || swing ? smoothstep(t, serve ? -0.29 : -0.16, 0) * (1 - smoothstep(t, 0.08, 0.23)) : 0
    const follow = serve || swing ? smoothstep(t, 0, 0.155) * (1 - smoothstep(t, 0.155, 0.48)) : 0
    const reach = serve ? strike : 0
    const hop = jump * 0.32 + reach * 0.17
    const backhand = side < 0
    const stretch = swing ? clamp(Math.abs(contact?.x ?? 0.95) - 0.91, 0, 0.49) * strike : 0
    const weight = windup * 0.083 - follow * 0.075 + stretch * 0.53
    const turn =
      (backhand ? -1.018 : 0.571) * windup -
      0.64 * side * follow +
      0.4 * this.dx +
      0.15 * jog +
      (idle ? -0.125 : 0) +
      0.243 * setup -
      (swing && backhand ? 0.782 * strike : 0)
    const sway = idle ? 0.054 * sin(clock * 1.74) - 0.048 : 0.018 * breath
    const bob =
      0.025 * breath +
      0.048 * bounce -
      0.045 * speed -
      0.096 * windup +
      0.06 * setup +
      0.085 * shock -
      0.071 * slump
    const squat = win ? 0.064 * cos(phase * 2) : 0
    this.body.position.set(sway + weight * side, 0.61 + bob + hop - squat, 0.035 * follow)
    this.body.rotation.set(
      (idle ? -0.044 : 0.09) + this.dz * 0.148 + 0.23 * slump - 0.14 * reach,
      turn,
      -0.135 * this.dx + sway - 0.078 * jump + 0.1 * weight + (idle ? 0.183 : 0) - side * stretch * 0.24,
      'YXZ',
    )
    this.head.position.set(0, 1.016 + 0.015 * breath, 0)
    this.head.rotation.set(
      -this.body.rotation.x * 0.7 +
        slump * 0.241 -
        0.27 * reach -
        0.17 * (serve ? 1 - setup : 0) * windup +
        (idle ? -0.047 : 0),
      -0.65 * this.body.rotation.y + 0.027 * breath,
      (idle ? -0.228 : 0.006) + 0.067 * jog + 0.174 * slump - 0.14 * shock - 0.152 * jump,
    )
    this.hair.rotation.z = 0.043 * jog + 0.038 * jump + 0.012 * breath
    this.hair.position.y = 0.015 * bounce + 0.029 * jump + 0.004 * breath
    const blink = (clock + this.blinkOffset) % 3.296
    const eye = oops ? 3 : win || blink > 3.169 ? 1 : loss ? 2 : 0
    const mouth = close || oops ? 3 : loss ? 2 : win || (idle && !this.focused) ? 0 : 1
    for (let i = 0; i < 4; i++) {
      this.eyes[i].visible = i === eye
      this.mouths[i].visible = i === mouth
    }
    this.body.updateMatrix()
    for (let i = 0; i < 2; i++) {
      const s = i * 2 - 1
      const step = -s * sin(this.stride)
      const foot = this.shoes[i]
      const lift = 0.168 * speed * Math.max(step, 0)
      foot.position.set(
        (idle ? 0.247 : 0.215) * s + 0.134 * cos(this.stride) * this.dx * s + weight * 0.196,
        hop + lift + jump * i * 0.096,
        (idle ? 0.119 : 0.076) * s + 0.19 * cos(this.stride) * s * this.dz - jump * 0.107 * i,
      )
      foot.rotation.set(
        lift * 1.2 + jump * i * 0.58,
        (idle ? 0.391 : 0.245) * s + 0.421 * this.dx,
        -0.087 * s * jump,
      )
      const calf = this.legs[i]
      calf.position.set(0, 0.15, 0).applyQuaternion(foot.quaternion).add(foot.position)
      const shin = this.offset
        .set(0.15 * s, -0.067, 0)
        .applyMatrix4(this.body.matrix)
        .sub(calf.position)
      calf.scale.y = shin.length() / 0.38
      calf.quaternion.setFromUnitVectors(up, shin.normalize())
      const hand = this.hands[i]
      const x = 0.481 * s + 0.096 * jog
      const y = 0.806 + bob + hop + 0.137 * speed
      const z = 0.224 - 0.199 * jog * s
      hand.position.set(x, y, z)
      if (idle) {
        hand.position.set(
          (i ? 0.569 : -0.45) + sway,
          (i ? 0.935 : 0.731) + bob + (i ? 0.032 : 0) * breath,
          i ? 0.179 : 0.195,
        )
      } else if (win) {
        hand.position.set(0.595 * s, y + celebrate * (0.52 + 0.17 * i) + 0.092 * jump, 0.149)
      } else if (slump || shock) {
        hand.position.set(x + s * shock * 0.099, y - 0.184 * slump + 0.391 * shock, 0.074 + shock * 0.212)
      } else if (!i) {
        hand.position.set(
          x - 0.077 * follow,
          y + 0.258 * strike + 0.261 * windup,
          z + 0.229 * windup - 0.21 * strike,
        )
        if (serve) {
          const p = hand.position
          p.x = lerp(p.x, 0.421, setup)
          p.y = lerp(p.y, 0.954, setup) + toss * 0.321
          p.z = lerp(p.z, 0.451, setup) + toss * 0.119
        }
      } else {
        const p = hand.position
        p.x = lerp(p.x, serve ? 0.607 : backhand ? -0.353 : 0.592, windup)
        p.y = lerp(p.y, serve ? 1.066 : 0.767, windup)
        p.z = lerp(p.z, serve ? -0.2 : backhand ? 0.499 : -0.146, windup)
        if (serve) {
          p.x = lerp(p.x, 0.586, strike)
          p.y = lerp(p.y, 1.705, strike) - setup * 0.273
          p.z = lerp(p.z, 0.446, strike) + setup * 0.382
        } else if (swing) {
          // The simulated hit position drives the grip, preserving racquet length.
          const cx = contact?.x ?? 0.95 * side,
            cy = contact?.y ?? 1.07,
            cz = contact?.z ?? 0.4
          const shaft = this.offset.set(0.61 * side, 0.61 * (cy - 0.965), cz - 0.442).setLength(0.699)
          p.x = lerp(p.x, cx - shaft.x, strike)
          p.y = lerp(p.y, cy - shaft.y, strike)
          p.z = lerp(p.z, cz - shaft.z, strike)
        }
        p.x = lerp(p.x, side > 0 ? -0.134 : 0.406, follow)
        p.y = lerp(p.y, serve ? 0.714 : 1.04, follow)
        p.z = lerp(p.z, 0.574, follow)
      }
      const arm = this.arms[i]
      arm.position.set(0.272 * s, 0.389, 0).applyMatrix4(this.body.matrix)
      const line = this.offset.copy(hand.position).sub(arm.position)
      arm.scale.y = line.length() / 0.466
      arm.quaternion.setFromUnitVectors(up, line.normalize())
    }
    const grip = this.hands[1].position
    this.bat.position.copy(grip)
    const angle = (idle ? -0.481 : win ? -0.604 : -0.653) - 0.051 * breath + 0.25 * jog - 1.433 * slump
    const line = this.offset.set(-sin(angle), cos(angle), 0.096)
    line.x = lerp(line.x, serve ? 0.396 + 0.433 * setup : side * 0.897, windup)
    line.y = lerp(line.y, serve ? 0.821 : 0.321, windup)
    line.z = lerp(line.z, serve ? -0.621 + 0.64 * setup : backhand ? 0.313 : -0.613, windup)
    if (strike > 0) {
      line.normalize().multiplyScalar(0.699)
      line.x = lerp(line.x, (serve ? 0.55 : (contact?.x ?? 0.95 * side)) - grip.x, strike)
      line.y = lerp(line.y, (serve ? 2.4 : (contact?.y ?? 1.07)) - grip.y, strike)
      line.z = lerp(line.z, (serve ? 0.45 : (contact?.z ?? 0.4)) - grip.z, strike)
    }
    line.x = lerp(line.x, -0.74 * side, follow)
    line.y = lerp(line.y, serve ? -0.46 : 0.613, follow)
    line.z = lerp(line.z, 0.212, follow)
    this.bat.quaternion.setFromUnitVectors(up, line.normalize())
    this.bat.rotateY((idle ? 0.032 : -0.245) + 0.49 * windup - 0.742 * follow)
  }
}
