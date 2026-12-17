import { clamp, flight, timeToFloor } from './ballistics.ts'
import type { Athlete, Ball, Spin } from './contract.ts'

export interface Competitor {
  id: string
  name: string
  reaction: number // seconds
  speed: number // m/s
  precision: number
  composure: number
  stamina: number
  tennis: {
    style: 'patient' | 'attacker' | 'tactician'
    power: number
    tactics: number
    risk: number
  }
}

// IDs are stable save keys. Ratings do not change with the score.
export const opponents: Competitor[] = [
  {
    id: 'pippa',
    name: 'Pippa',
    reaction: 0.27,
    speed: 4.63,
    precision: 0.61,
    composure: 0.7,
    stamina: 0.69,
    tennis: { style: 'patient', power: 0.7, tactics: 0.4, risk: 0.79 },
  },
  {
    id: 'kai',
    name: 'Kai',
    reaction: 0.21,
    speed: 4.8,
    precision: 0.8,
    composure: 0.73,
    stamina: 0.82,
    tennis: { style: 'attacker', power: 0.87, tactics: 0.68, risk: 0.88 },
  },
  {
    id: 'sol',
    name: 'Sol',
    reaction: 0.17,
    speed: 5.02,
    precision: 0.865,
    composure: 0.91,
    stamina: 0.91,
    tennis: { style: 'tactician', power: 0.9, tactics: 0.91, risk: 0.98 },
  },
]

// The assist reads these movement ratings. Human direction and timing
// replace the CPU decision and execution ratings.
export const localPlayer: Competitor = {
  id: 'local',
  name: 'You',
  reaction: 0.225,
  speed: 4.84,
  precision: 1,
  composure: 1,
  stamina: 0.91,
  tennis: { style: 'patient', power: 1, tactics: 0, risk: 0 },
}

export interface Shot {
  aim: number
  power: number
  spin: Spin
}

type Random = () => number

export class Controller {
  profile: Competitor
  human: boolean
  nextLook = 0
  aware = false
  targetX = 0
  targetZ = 0
  bias = 0
  recoverAt = 0
  private error = 0
  private depthError = 0

  constructor(profile: Competitor, human: boolean) {
    this.profile = profile
    this.human = human
  }

  // A competitor gets a new observation after reacting, not the hitter's
  // intended target. Errors are correlated across looks and shrink over time.
  incoming(clock: number, random: Random, athlete: Athlete) {
    const { reaction, precision } = this.profile
    this.aware = false
    this.nextLook =
      clock + (this.human ? reaction : reaction * (0.78 + random() * 0.48) + (1 - athlete.stamina) * 0.14)
    const noise = this.human ? 0.28 : (1.1 - precision) * 3.2
    this.error = (random() * 2 - 1) * noise
    this.depthError = (random() * 2 - 1) * noise
  }

  observe(clock: number, ball: Ball, athlete: Athlete, end: number) {
    if (clock < this.nextLook) return
    this.nextLook = clock + (this.human ? 0.085 : this.profile.reaction * 0.68)
    this.aware = true
    const airborne = !ball.bounces
    const time = airborne ? timeToFloor(ball) : 0
    const pace = airborne ? flight[ball.spin].pace : 1
    const z = ball.z + ball.vz * time + this.depthError
    // Aim to intercept on the rise, leaving room to step into the shot.
    const extra = clamp((10.7 - z * end) / Math.max(1, Math.abs(ball.vz * pace)), 0.13, 0.29)
    if (airborne) {
      this.targetZ = end * clamp(z * end + extra * Math.abs(ball.vz * pace) + 0.43, 7.5, 13.35)
    }
    const toContact = (this.targetZ - end * 0.43 - z) / (ball.vz * pace)
    const x = ball.x + ball.vx * (time + Math.max(0, toContact) * pace) + this.error
    const separation = x - athlete.x
    // Approach from the nearer side unless the shot is coming at the body.
    const hand = Math.abs(separation) < 0.24 ? -end : Math.sign(separation)
    this.targetX = clamp(x - hand * 0.91, -5.8, 5.8)
    this.error *= 0.62
    this.depthError *= 0.62
  }

  recover(clock: number, end: number) {
    if (clock < this.recoverAt) return
    this.targetX = this.human ? 0 : this.bias * 1.45 * this.profile.tennis.tactics
    this.targetZ = end * 11.15
  }

  decide(random: Random, player: Athlete, rival: Athlete, serve: boolean, second: boolean): Shot {
    const { style, tactics, risk, power } = this.profile.tennis
    // Read the opponent's current lean. Cutting behind a sprint can be
    // better than aiming for the bigger gap.
    const gap = rival.x + 0.21 * rival.vx
    const punish = Math.abs(gap) > 0.72 && random() < tactics
    const direction = punish ? -Math.sign(gap) : random() < 0.5 ? 1 : -1
    const underPressure = Math.hypot(player.vx, player.vz) > 4 || player.stamina < 0.45
    const pace = clamp(power + (random() - 0.5) * 0.28, 0.32, 1)
    if (serve) {
      return { spin: 'flat', aim: direction * (second ? 0.35 : risk), power: second ? 0.34 : pace }
    }
    const roll = random()
    let spin: Spin
    if (underPressure && roll < tactics * 0.6) spin = 'lob'
    else if (style === 'patient') spin = roll < 0.25 ? 'lob' : roll < 0.62 ? 'top' : 'flat'
    else if (style === 'attacker') spin = roll < 0.68 ? 'top' : 'flat'
    else if (Math.abs(rival.z) > 11.25 && roll < 0.72) spin = 'slice'
    else spin = roll < 0.32 ? 'slice' : roll < 0.72 ? 'top' : 'flat'
    const angle = risk * (0.64 + random() * 0.45) + (punish ? 0.11 : 0)
    return {
      aim: direction * Math.min(0.99, angle),
      power: spin === 'slice' ? pace * 0.72 : pace,
      spin,
    }
  }
}

// Shared acceleration and fatigue rules for both controllers. Steering
// brakes before reaching the target to prevent jitter on micro-corrections.
export function run(athlete: Athlete, driver: Controller, dt: number) {
  const dx = driver.targetX - athlete.x
  const dz = driver.targetZ - athlete.z
  const distance = Math.hypot(dx, dz)
  const speed = driver.profile.speed * (0.69 + 0.31 * athlete.stamina)
  const accel = speed * 5.8
  const gain = Math.min(
    14,
    speed / Math.max(0.001, distance),
    Math.sqrt((accel * 1.5) / Math.max(0.001, distance)),
  )
  const dvx = dx * gain - athlete.vx
  const dvz = dz * gain - athlete.vz
  const scale = Math.min(1, (accel * dt) / Math.max(0.001, Math.hypot(dvx, dvz)))
  athlete.vx += dvx * scale
  athlete.vz += dvz * scale
  athlete.x += athlete.vx * dt
  athlete.z += athlete.vz * dt
  const exertion = Math.hypot(athlete.vx, athlete.vz) / speed
  athlete.stamina = clamp(
    athlete.stamina + dt * (0.023 - (0.14 - driver.profile.stamina * 0.064) * exertion),
    0.2,
    1,
  )
}
