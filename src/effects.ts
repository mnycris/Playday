import * as T from 'three'
import { shadow, paint } from './court.ts'
import type { Ball, Position } from './contract.ts'
import { timeToFloor } from './ballistics.ts'

const glow = paint(128, 128, (g) => {
  const color = g.createRadialGradient(52, 42, 1, 64, 64, 64)
  color.addColorStop(0, '#ffffe8')
  color.addColorStop(0.45, '#fbff34')
  color.addColorStop(0.8, '#ceff04')
  color.addColorStop(0.82, '#40542f')
  color.addColorStop(0.9, '#35442b')
  color.addColorStop(0.92, '#ffffff')
  g.fillStyle = color
  g.beginPath()
  g.arc(64, 64, 64, 0, Math.PI * 2)
  g.fill()
})
const v = new T.Vector3(),
  forward = new T.Vector3(0, 0, 1)

export class Effects {
  root = new T.Group()
  private ball = new T.Sprite(new T.SpriteMaterial({ map: glow, depthTest: false, depthWrite: false }))
  private shadow = shadow(0.51, 0.43, 0.54)
  private trail = new T.Mesh(
    new T.ConeGeometry(1, 1, 8).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffff7b, transparent: true, opacity: 0.58, depthWrite: false }),
  )
  private bounce = new T.Mesh(
    new T.RingGeometry(0.87, 1, 32),
    new T.MeshBasicMaterial({ color: 0xffffca, transparent: true, depthWrite: false }),
  )
  private target = new T.Mesh(
    new T.RingGeometry(0.88, 1, 36),
    new T.MeshBasicMaterial({ color: 0xfffa93, transparent: true, opacity: 0.8, depthWrite: false }),
  )
  private flash = new T.Mesh(
    new T.RingGeometry(0.82, 1, 10),
    new T.MeshBasicMaterial({ color: 0xfff9a4, transparent: true, depthWrite: false }),
  )
  private sparks = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), 48)
  private pieces = Array.from({ length: 48 }, () => ({
    pos: new T.Vector3(),
    vel: new T.Vector3(),
    life: 0,
    duration: 1,
  }))
  private dummy = new T.Object3D()
  private next = 0
  private contactAge = 1
  private bounceAge = 1
  private impactAge = 1
  constructor() {
    this.ball.renderOrder = 10
    this.bounce.rotation.x = this.target.rotation.x = -Math.PI / 2
    this.sparks.frustumCulled = false
    this.sparks.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.root.add(this.ball, this.trail, this.shadow, this.bounce, this.target, this.flash, this.sparks)
  }
  reset() {
    for (const p of this.pieces) p.life = 0
    this.bounceAge = this.impactAge = this.contactAge = 1
  }
  hit(at: Position, perfect: boolean) {
    this.flash.position.copy(at)
    this.flash.material.color.set(perfect ? 0xffde30 : 0xfffdf1)
    this.impactAge = this.contactAge = 0
    this.burst(at, perfect ? 11 : 6, false)
  }
  skip(at: Position) {
    this.bounceAge = this.contactAge = 0
    this.bounce.position.set(at.x, 0.028, at.z)
    this.burst(at, 4, true)
  }
  burst(at: Position, count: number, dust: boolean) {
    for (let i = 0; i < count; i++) {
      const index = this.next++ % this.pieces.length,
        p = this.pieces[index]
      const angle = (Math.PI * 2 * i) / count
      p.pos.copy(at)
      p.vel.set(Math.sin(angle) * 3, 0.7 + Math.random() * 2, Math.cos(angle) * 3)
      p.duration = p.life = dust ? 0.24 : 0.31
      this.sparks.setColorAt(index, new T.Color(dust ? 0xcaefff : i % 2 ? 0xffe738 : 0xffffe0))
    }
    this.sparks.instanceColor!.needsUpdate = true
  }
  update(dt: number, camera: T.Camera, b: Ball, live: boolean, incoming: boolean) {
    const age = (this.contactAge += dt)
    const size = Math.max(0.31, camera.position.distanceTo(v.copy(b)) * 0.016)
    this.ball.position.set(b.x, Math.max(b.y, size * 0.31), b.z)
    this.ball.scale.setScalar(size)
    this.ball.visible = this.shadow.visible = live
    this.shadow.position.set(b.x, 0.023, b.z)
    this.shadow.material.opacity = 0.58 / (1 + b.y * 0.32)
    this.trail.visible = live && Math.abs(b.vz) > 2
    if (this.trail.visible) {
      v.set(b.vx, b.vy, b.vz)
      const length = Math.min(age, 0.095) * v.length()
      this.trail.position.copy(this.ball.position).addScaledVector(v.normalize(), -length * 0.5)
      this.trail.quaternion.setFromUnitVectors(forward, v)
      this.trail.scale.set(size * 0.35, size * 0.35, length)
      this.trail.material.color.set(b.spin === 'top' ? 0xffa43f : b.spin === 'slice' ? 0x71ffff : 0xffff91)
    }
    const t = timeToFloor(b)
    this.target.visible = live && incoming && b.bounces === 0 && t < 0.75
    if (this.target.visible) {
      this.target.scale.setScalar(0.44 + t * 0.46)
      this.target.position.set(b.x + t * b.vx, 0.025, b.z + t * b.vz)
    }
    const bounce = (this.bounceAge += dt) / 0.34
    this.bounce.visible = bounce < 1
    this.bounce.scale.setScalar(0.18 + bounce * 0.6)
    this.bounce.material.opacity = 1 - bounce
    const f = (this.impactAge += dt) / 0.19
    this.flash.visible = f < 1
    this.flash.scale.setScalar(0.12 + f * 0.65)
    this.flash.quaternion.copy(camera.quaternion)
    this.flash.material.opacity = 1 - f
    let j = 0
    for (const p of this.pieces) {
      p.life = Math.max(0, p.life - dt)
      p.vel.y -= 11 * dt
      this.dummy.position.copy(p.pos.addScaledVector(p.vel, dt))
      this.dummy.rotation.set(j, p.life * 10, j * 9)
      this.dummy.scale.set(0.08, 0.15, 0.06).multiplyScalar(p.life / p.duration)
      this.dummy.updateMatrix()
      this.sparks.setMatrixAt(j++, this.dummy.matrix)
    }
    this.sparks.instanceMatrix.needsUpdate = true
  }
}
