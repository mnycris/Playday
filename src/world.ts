import * as T from 'three'
import type { Look } from './appearance.ts'
import { Athlete, type Pose } from './athlete.ts'
import { court, lights, shadow } from './court.ts'
import { Island } from './island.ts'
import { Effects } from './effects.ts'
import { TOSS, type Match } from './tennis.ts'
import type { MatchEvent, Side } from './contract.ts'
import { appearances, type Profile } from './profile.ts'

const { damp, lerp, clamp, smoothstep } = T.MathUtils
class Player {
  rig: Athlete
  shade = shadow(1.7, 1.05, 0.34)
  contact = shadow(1, 0.51, 0.42)
  last: Look
  hit?: Extract<MatchEvent, { type: 'hit' }>
  at = -100
  close = -100
  scene: T.Scene
  constructor(scene: T.Scene, look: Look) {
    this.scene = scene
    this.rig = new Athlete(look)
    this.last = { ...look }
    scene.add(this.rig.root, this.shade, this.contact)
    this.shade.rotation.order = 'YXZ'
    this.shade.rotation.y = 0.62
  }
  change(look: Look) {
    if ((Object.keys(look) as (keyof Look)[]).every((k) => this.last[k] === look[k])) return
    this.scene.remove(this.rig.root)
    this.rig.dispose()
    this.rig = new Athlete(look)
    this.scene.add(this.rig.root)
    this.last = { ...look }
  }
  show(visible: boolean) {
    this.rig.root.visible = this.shade.visible = this.contact.visible = visible
  }
  locate(x: number, z: number, yaw: number) {
    this.rig.root.position.set(x, 0.023, z)
    this.rig.root.rotation.y = yaw
    this.shade.position.set(x + 0.38, 0.019, z - 0.27)
    this.contact.position.set(x, 0.022, z)
  }
  play(m: Match, i: Side, dt: number) {
    const player = m.players[i],
      dir = i ? 1 : -1
    const age = m.clock - this.at
    const pose: Pose = {
      action: 'ready',
      side: 1,
      time: m.clock,
      vx: dir * player.vx,
      vz: dir * player.vz,
      anticipation: 0,
    }
    let yaw = i ? 0 : Math.PI
    if (m.phase === 'point') {
      pose.time = m.phaseTime
      pose.action =
        m.pointWinner === i
          ? 'win'
          : m.pointWinner === null && m.server !== i
            ? 'close'
            : m.reason === 'Out' || m.reason === 'Net' || m.reason === 'Double fault' || m.reason === 'Fault'
              ? 'miss'
              : 'lose'
      if (!i) yaw *= 1 - smoothstep(m.phaseTime, 0, 0.49)
    } else if ((m.phase === 'toss' || m.phase === 'serve') && m.server === i) {
      pose.action = 'serve'
      pose.time = m.phase === 'serve' ? -TOSS : m.phaseTime - TOSS
    } else if (this.hit && age < 0.52) {
      pose.time = age
      pose.action = this.hit.serve ? 'serve' : 'swing'
      pose.contact = {
        x: dir * (this.hit.at.x - player.x),
        y: this.hit.at.y,
        z: dir * (this.hit.at.z - player.z),
      }
      pose.side = pose.contact.x < 0 ? -1 : 1
    } else if (m.phase === 'rally' && m.receiver === i) {
      const b = m.ball
      pose.side = (b.x - player.x) * dir < 0 ? -1 : 1
      pose.anticipation = clamp(1 - Math.abs(b.z - player.z) / 12, 0, 1) * (i || m.queued ? 1 : 0.42)
      yaw += clamp((b.x - player.x) * dir * 0.05, -0.35, 0.35)
    } else if (m.clock - this.close < 0.82) {
      pose.action = 'close'
      pose.time = m.clock - this.close
    }
    this.locate(player.x, player.z, yaw)
    this.rig.pose(dt, pose)
  }
}

export class World {
  renderer = new T.WebGLRenderer({
    canvas: document.querySelector('canvas')!,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  private scene = new T.Scene()
  private sky = lights(this.scene)
  private camera = new T.PerspectiveCamera(36, 2, 0.08, 210)
  private island = new Island()
  private effects = new Effects()
  private players: [Player, Player]
  private elapsed = 0
  private pan = 0
  private punch = 0
  private target = new T.Vector3()
  private quality = 0
  private level = 0
  private samples = 0
  private sampleTime = 0
  constructor(p: Profile) {
    this.scene.add(this.island.root, this.effects.root)
    court(this.scene)
    this.players = [new Player(this.scene, p.look), new Player(this.scene, appearances[p.cpu])]
    this.configure(p)
    window.addEventListener('resize', () => this.resize())
  }
  configure(p: Profile) {
    this.players[0].change(p.look)
    this.players[1].change(appearances[p.cpu])
    if (this.quality !== p.graphics) {
      this.level = 0
      this.samples = this.sampleTime = 0
      this.quality = p.graphics
    }
    this.resize()
  }
  resize() {
    const w = innerWidth,
      h = innerHeight
    this.camera.aspect = w / h
    const ratio = this.quality === 1 ? 2 : this.eco ? 1 : this.level ? 1.2 : 1.65
    const scale = Math.min(devicePixelRatio, ratio, Math.sqrt(2300000 / (w * h)))
    this.renderer.setSize(Math.round(w * scale), Math.round(h * scale), false)
  }
  get eco() {
    return this.quality === 2 || this.level === 2
  }
  sample(dt: number) {
    if (this.quality || this.eco || dt > 0.15) return
    this.sampleTime += dt
    this.samples++
    if (this.sampleTime > 3) {
      if (this.samples / this.sampleTime < 46) {
        this.level++
        this.resize()
      }
      this.samples = this.sampleTime = 0
    }
  }
  reset() {
    this.pan = this.punch = 0
    this.effects.reset()
    for (const p of this.players) p.close = p.at = -100
  }
  event(e: MatchEvent, m: Match) {
    if (e.type === 'point') this.island.cheer()
    if (e.type === 'hit') {
      const player = this.players[e.side]
      player.at = m.clock
      player.hit = e
      this.effects.hit(e.at, e.quality > 0.85)
      this.punch = e.side === 0 ? 0.12 : 0.04
    } else if (e.type === 'bounce') {
      this.effects.skip(e.at)
      if (e.close) this.players[m.receiver === 0 ? 1 : 0].close = m.clock
    }
  }
  draw(dt: number, m: Match | null, focus: Side = 0, intro = 0, result = false) {
    this.elapsed += dt
    this.island.update(this.elapsed)
    const cam = this.camera,
      aspect = cam.aspect
    this.effects.root.visible = !!m
    if (!m) {
      const player = this.players[focus]
      this.players[1 - focus].show(false)
      player.show(true)
      player.locate(0, 10, -0.23 + 0.065 * Math.sin(this.elapsed * 1.6))
      player.rig.pose(dt, {
        action: result ? 'win' : 'idle',
        time: this.elapsed % 2.1,
        side: 1,
        vx: 0,
        vz: 0,
        anticipation: 0,
      })
      cam.fov = 36
      const dist = Math.max(result ? 5.4 : 4.57, 7.5 / aspect)
      cam.position.set(
        -0.127 * dist * aspect,
        result ? 1.43 : 1.23,
        10 + dist + 0.04 * Math.sin(this.elapsed * 0.9),
      )
      cam.rotation.set(-0.009, 0, 0)
    } else {
      for (const i of [0, 1] as const) {
        this.players[i].show(true)
        this.players[i].play(m, i, dt)
      }
      this.punch = damp(this.punch, 0, 10, dt)
      this.pan = damp(this.pan, clamp(m.players[0].x * 0.51 + m.ball.x * 0.15, -3, 3), 4, dt)
      const sweep = smoothstep(intro, 0, 1)
      const zoom =
        m.phase === 'point'
          ? smoothstep(m.phaseTime, 0, 0.45) *
            (1 - smoothstep(m.phaseTime, 0.97, m.pointWinner === null ? 1.2 : 1.69))
          : 0
      const front = clamp(12.1 - m.players[0].z, 0, 4)
      cam.fov = lerp(40, 47, sweep) - zoom * 2
      cam.position.set(
        this.pan - 5 * sweep,
        lerp(6.95, 2.4, sweep) - zoom * 0.75,
        lerp(23.2, 17, sweep) - 0.37 * front - this.punch + Math.max(0, 1.54 - aspect) * 5,
      )
      cam.lookAt(this.target.set(this.pan * 0.4, 0.65 + zoom * 0.54 + sweep * 0.55, 4.35 - 0.32 * front))
      this.effects.update(
        dt,
        cam,
        m.ball,
        m.phase !== 'point' || m.phaseTime < 0.42,
        m.receiver === 0 && m.phase === 'rally',
      )
    }
    cam.updateProjectionMatrix()
    this.sky.position.copy(cam.position)
    this.renderer.render(this.scene, cam)
  }
}
