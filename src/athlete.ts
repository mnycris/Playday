import { attach } from './model.ts'
import { Portrait } from './portrait.ts'
import { Group, Mesh, MeshLambertMaterial, Vector3, MathUtils } from 'three'

import type { Look } from './appearance.ts'
export type Pose = {
  vx: number
  vz: number
  action: 'idle' | 'ready' | 'serve' | 'swing' | 'win' | 'lose' | 'close' | 'miss'
  time: number
  side: number
  anticipation: number
  contact?: { x: number; y: number; z: number }
}

const { cos, sin, PI } = Math
const { lerp, smoothstep, clamp, damp } = MathUtils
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
  private portrait: Portrait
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
    const mat = this.material
    this.blinkOffset = 0.49 * look.style + 0.13 * look.skin
    this.focused = look.face === 1
    this.root.add(this.body)
    this.body.add(this.head)
    this.portrait = new Portrait(look)
    attach('uniform', this.body, mat, look)
    attach('head', this.head, this.portrait.material, look)
    attach('ears', this.head, mat, look)
    this.hair = attach('style' + look.style, this.head, mat, look)
    for (const s of [-1, 1]) {
      this.legs.push(attach('leg', this.root, mat, look))
      this.shoes.push(attach('shoe', this.root, mat, look))
      this.arms.push(attach('arm', this.root, mat, look))
      this.hands.push(attach(s < 0 ? 'fistL' : 'fistR', this.root, mat, look))
    }
    this.bat = attach('racket', this.root, mat, look)
    this.pose(0, { vx: 0, vz: 0, action: 'idle', time: 0, side: 1, anticipation: 0 })
  }

  dispose() {
    this.root.removeFromParent()
    this.root.traverse((node) => {
      if (node instanceof Mesh) node.geometry.dispose()
    })
    this.portrait.dispose()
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
    this.portrait.express(eye, mouth)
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
