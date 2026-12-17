import {
  DoubleSide,
  Group,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type Mesh,
  type BufferGeometry,
} from 'three'
import { Batch } from './island/mesh.ts'
import { SunPrint, resort } from './island/resort.ts'
import { clouds, coastline, dinghy, gulls, shore, wake } from './island/coast.ts'

/** One shared set, built once. Animation only changes rigid group transforms. */
export class Island {
  readonly root = new Group()
  private crowd: Mesh[] = []
  private hands: Mesh[] = []
  private lastTime = 0
  private cheerTime = -10
  private glints: Mesh<BufferGeometry, MeshBasicMaterial>[] = []
  private boats: Mesh[] = []
  private wakes: Mesh[] = []
  private clouds: Mesh
  private birds: Mesh

  constructor() {
    const matte = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
    const clear = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })
    const white = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, emissive: 0x7cabcf })
    const ocean = new Batch(),
      beach = new Batch(),
      land = new Batch(),
      sky = new Batch()
    const shade = new SunPrint()
    const glints = [new Batch(), new Batch()]
    const spectators = Array.from({ length: 6 }, () => ({ bodies: new Batch(), hands: new Batch() }))

    shore(beach, ocean, glints)
    coastline(land)
    clouds(sky)
    for (const side of [-1, 1]) {
      const stands = new Batch()
      resort(side, stands, spectators, shade)
      this.root.add(stands.bake(matte))
    }

    this.crowd = spectators.map((group) => group.bodies.bake(matte))
    this.hands = spectators.map((group) => group.hands.bake(matte))
    this.glints = glints.map((group) => {
      const sparkle = clear.clone()
      sparkle.transparent = true
      sparkle.depthWrite = false
      return group.bake(sparkle)
    })
    for (const [color, size] of [
      [0xff4a43, 1.26],
      [0xffb51a, 0.86],
      [0x1daedd, 1.29],
    ]) {
      this.boats.push(dinghy(color, size).bake(matte))
      this.wakes.push(wake(size).bake(clear))
    }
    this.clouds = sky.bake(white)
    this.birds = gulls().bake(clear)
    this.root.add(
      beach.bake(matte),
      ocean.bake(clear),
      land.bake(matte),
      shade.bake(),
      this.clouds,
      this.birds,
      ...this.crowd,
      ...this.hands,
      ...this.glints,
      ...this.boats,
      ...this.wakes,
    )
    this.update(0)
  }

  cheer() {
    this.cheerTime = this.lastTime
  }

  update(time: number) {
    this.lastTime = time
    this.clouds.rotation.y = 0.0027 * time
    this.birds.position.set(
      33 * Math.sin(0.066 * time - 0.35),
      7.89 + 1.46 * Math.cos(time * 0.7),
      -24 - 9 * Math.cos(0.066 * time),
    )
    this.birds.rotation.z = 0.19 * Math.sin(time * 0.83)
    for (let i = 0; i < this.crowd.length; i++) {
      const t = time + i * 2.47
      const bounce = Math.max(0, Math.sin(t * 1.46)) ** 6
      const sincePoint = Math.max(0, time - this.cheerTime - 0.054 * i)
      const excited = Math.max(0, Math.min(1, sincePoint * 5, (2.25 - sincePoint) * 1.5))
      const jump = 0.5 - 0.5 * Math.cos(sincePoint * 15)
      this.crowd[i].position.set(
        0,
        0.016 * Math.cos(t * 2.7) + bounce * 0.047 + excited * (0.048 + 0.073 * jump),
        0.052 * Math.sin(t * 2.1),
      )
      this.hands[i].position.copy(this.crowd[i].position)
      this.hands[i].position.y += 0.034 * Math.cos(t * 6.5) + excited * (0.331 + 0.25 * jump)
    }
    for (let i = 0; i < this.glints.length; i++) {
      const spark = this.glints[i]
      spark.position.set(Math.sin(time * 0.82 + i * 3) * 0.51, 0.01, 0.12 * Math.cos(time * 1.08 + i * 2.1))
      spark.material.opacity = 0.52 + 0.46 * Math.sin(time * 1.98 + i * 2.3)
    }
    for (let i = 0; i < this.boats.length; i++) {
      const t = time + i * 2.37
      const boat = this.boats[i]
      boat.position.set(
        (i === 2 ? 21 : i === 1 ? 10 : -10.44) + 1.21 * Math.sin(time * 0.094 + i * 3),
        -0.81 + 0.037 * Math.cos(t * 2),
        -31 - i * 6,
      )
      boat.rotation.z = 0.068 * Math.sin(t * 1.82)
      boat.rotation.y = 0.15 * Math.cos(t * 0.56)
      this.wakes[i].position.set(boat.position.x, -0.789, boat.position.z)
      this.wakes[i].rotation.y = boat.rotation.y
    }
  }
}
