import { clamp, launch, margin, netHeight, RADIUS, rebound, timeToFloor, travel } from './ballistics.ts'
import { Controller, localPlayer, opponents, run, type Competitor, type Shot } from './competitors.ts'
import { award, blankScore } from './scoring.ts'
import type { Athlete, Ball, Call, MatchEvent, MatchState, Pair, Position, Side, Spin } from './contract.ts'

export { opponents }
export const STEP = 1 / 120
export const TOSS = 0.54

function opponent(side: Side): Side {
  return side === 0 ? 1 : 0
}
function end(side: Side) {
  return side === 0 ? 1 : -1
}
function position({ x, y, z }: Position): Position {
  return { x, y, z }
}
function athlete(): Athlete {
  return { x: 0, z: 0, vx: 0, vz: 0, stamina: 1 }
}

export class Match implements MatchState {
  clock = 0
  phase: MatchState['phase'] = 'serve'
  phaseTime = 0
  players: Pair<Athlete> = [athlete(), athlete()]
  ball: Ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, bounces: 0, spin: 'flat' }
  server: Side = 0
  receiver: Side = 1
  secondServe = false
  queued = false
  rally = 0
  longest = 0
  score = blankScore()
  winner: Side | null = null
  pointWinner: Side | null = null
  reason: Call | null = null
  events: MatchEvent[] = []
  readonly gamesToWin: number
  private controllers: Pair<Controller>
  private seed: number
  private remainder = 0
  private changeServer = false
  private serviceDirection: -1 | 1 = -1
  private graze = false
  private shot: Shot = { aim: 0, power: 0.5, spin: 'flat' }
  private inputTime = 0
  private bounceTime = 0
  private serveDelay = 0

  // Passing a near-side CPU enables headless play. true uses Kai as the baseline.
  constructor(cpuIndex = 0, gamesToWin = 1, seed = 1, autoHuman: boolean | Competitor = false) {
    const near = autoHuman === true ? opponents[1] : autoHuman || localPlayer
    this.controllers = [
      new Controller(near, !autoHuman),
      new Controller(opponents[cpuIndex] ?? opponents[0], false),
    ]
    this.seed = seed >>> 0
    this.gamesToWin = Number.isFinite(gamesToWin) ? Math.max(1, Math.floor(gamesToWin)) : 1
    this.prepare()
  }

  private random = (): number => {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  private enter(phase: MatchState['phase']) {
    this.phase = phase
    this.phaseTime = 0
  }

  private prepare() {
    this.enter('serve')
    this.rally = 0
    this.queued = false
    this.graze = false
    this.reason = null
    if (this.changeServer) this.server = opponent(this.server)
    this.changeServer = false
    this.receiver = opponent(this.server)
    const right = (this.score.points[0] + this.score.points[1]) % 2 === 0
    this.serviceDirection = right === (this.server === 0) ? -1 : 1
    for (const side of [0, 1] as const) {
      const player = this.players[side]
      const driver = this.controllers[side]
      const serving = side === this.server
      player.x = driver.targetX = this.serviceDirection * (serving ? -1.2 : 1.65)
      player.z = driver.targetZ = end(side) * (serving ? 12.28 : 10.85)
      player.vx = player.vz = 0
      if (this.pointWinner !== null) player.stamina = Math.min(1, player.stamina + 0.31)
    }
    this.pointWinner = null
    const server = this.players[this.server]
    Object.assign(this.ball, {
      x: server.x - 0.55 * end(this.server),
      y: 1.07,
      z: server.z - 0.45 * end(this.server),
      vx: 0,
      vy: 0,
      vz: 0,
      bounces: 0,
      spin: 'flat',
    })
    this.serveDelay = 0.88 + this.random() * 0.52
  }

  swing(aim = 0, power = 0.5, spin: Spin = 'flat') {
    if (!this.controllers[0].human || !Number.isFinite(aim + power)) return false
    const service = this.phase === 'serve' && this.server === 0
    const returning = this.receiver === 0 && (this.phase === 'toss' || this.phase === 'rally')
    if (!service && !returning) return false
    this.shot = { aim: clamp(aim, -1, 1), power: clamp(power, 0, 1), spin }
    this.inputTime = this.clock
    if (service) this.toss()
    else this.queued = true
    return true
  }

  private toss() {
    this.enter('toss')
    this.events.push({ type: 'toss', side: this.server })
  }

  step(dt: number) {
    if (!Number.isFinite(dt) || dt <= 0 || this.phase === 'over') return
    this.remainder += dt
    while (this.remainder + 1e-10 >= STEP) {
      this.remainder -= STEP
      this.clock += STEP
      this.phaseTime += STEP
      switch (this.phase) {
        case 'serve':
          if (!this.controllers[this.server].human && this.phaseTime >= this.serveDelay) this.toss()
          break
        case 'toss': {
          const t = Math.min(1, this.phaseTime / TOSS)
          this.ball.y = 1.07 + 1.33 * t + 3 * t * (1 - t)
          this.ball.vy = (4.33 - 6 * t) / TOSS
          if (t >= 1) {
            this.enter('rally')
            this.hit(this.server, true)
          }
          break
        }
        case 'rally':
          this.play()
          break
        case 'point':
          this.runOut()
          if (this.phaseTime >= (this.pointWinner === null ? 1.2 : 1.7)) {
            if (this.winner === null) this.prepare()
            else {
              this.enter('over')
              this.remainder = 0
              return
            }
          }
          break
      }
    }
  }

  private hit(side: Side, serve: boolean) {
    const driver = this.controllers[side]
    const player = this.players[side]
    const other = opponent(side)
    const { precision, composure } = driver.profile
    const shot = driver.human
      ? this.shot
      : driver.decide(this.random, player, this.players[other], serve, this.secondServe)
    const { aim, power } = shot
    const spin = serve ? 'flat' : shot.spin
    const ball = this.ball
    const reach = Math.hypot(player.x - ball.x, player.z - ball.z)
    const pressure = clamp((reach - 0.94) * 0.85 + (1 - player.stamina) * 0.65, 0, 1)
    // Inputs can be buffered for the full flight. A deliberate beat near the
    // bounce produces the most precise shot. Stretched returns lose accuracy.
    const timing = 1 - clamp((Math.abs(this.inputTime - this.bounceTime) - 0.15) / 0.62, 0, 1)
    const quality =
      serve && driver.human
        ? 0.91
        : driver.human
          ? clamp(0.52 + timing * 0.48 - 0.21 * pressure, 0.2, 1)
          : clamp(precision + (this.random() - 0.5) * 0.49 - pressure * (1 - composure * 0.65), 0.13, 1)
    const deviation = (1 - quality) * (0.75 + power) + 0.09
    const noiseX = this.random() + this.random() - 1
    const noiseZ = this.random() + this.random() - 1
    const pace = power * (0.76 + 0.24 * quality)
    // Do not clamp landing positions. Wide, ambitious drives carry real risk.
    const x = serve
      ? this.serviceDirection * 2.08 + aim * 1.78 + noiseX * deviation
      : aim * 3.87 + noiseX * deviation
    const depth = serve
      ? 4.65 + power * 1.68 + noiseZ * deviation
      : (spin === 'slice' ? 5.2 : spin === 'lob' ? 8 : 7.3) +
        (spin === 'lob' ? 3.35 : 4.1) * power +
        noiseZ * deviation * 1.42
    launch(ball, x, depth * end(other), pace, spin, serve)
    // Timing also controls racket face pitch. Small deviations can be
    // expensive at low contact heights, especially on a full swing.
    if (!serve) {
      const offset = this.random() - 0.5
      const pitch = Math.sign(offset) * -Math.log(1 - Math.abs(offset) * 2)
      const delta = clamp(pitch, -4, 4) * deviation * (driver.human ? 0.28 : 0.29 + (1 - precision) * 1.6)
      if (spin === 'lob') ball.vz += end(other) * delta
      else ball.vy += delta
    }
    this.rally++
    this.longest = Math.max(this.longest, this.rally)
    this.receiver = other
    if (driver.human) this.queued = false
    this.events.push({ type: 'hit', side, spin, serve, quality, at: position(ball) })
    this.controllers[other].incoming(this.clock, this.random, this.players[other])
    driver.recoverAt = this.clock + 0.47
    driver.targetX = player.x
    driver.targetZ = player.z
  }

  private play() {
    const ball = this.ball
    const side = this.receiver
    const player = this.players[side]
    const driver = this.controllers[side]
    const other = opponent(side)
    driver.observe(this.clock, ball, player, end(side))
    this.controllers[other].recover(this.clock, end(other))
    run(player, driver, STEP)
    run(this.players[other], this.controllers[other], STEP)

    // Intersect at the exact crossing time, even at full serve speed.
    let dt = STEP
    if (ball.z * end(side) < 0 && (ball.z + ball.vz * dt) * end(side) >= 0 && !ball.bounces) {
      const crossing = -ball.z / ball.vz
      travel(ball, crossing)
      ball.z = 0
      dt -= crossing
      const clearance = ball.y - netHeight(ball.x)
      if (Math.abs(ball.x) <= 5.485 && clearance < RADIUS) {
        this.events.push({ type: 'net', at: position(ball) })
        if (clearance < 0) {
          ball.vz *= -0.09
          ball.vx *= 0.32
          ball.vy *= 0.32
          this.miss('Net')
          return
        }
        this.graze = true
        ball.vz *= 0.86
        ball.vy *= 0.55
      }
    }

    const floor = timeToFloor(ball)
    if (floor <= dt) {
      travel(ball, floor)
      dt -= floor
      rebound(ball)
      const valid = margin(ball, this.rally === 1 ? this.serviceDirection : 0, end(side))
      this.events.push({
        type: 'bounce',
        at: position(ball),
        close: ball.bounces === 1 && Math.abs(valid) < 0.2,
      })
      if (ball.bounces > 1) {
        this.finish(other, this.rally === 1 ? 'Ace' : 'Winner')
        return
      }
      if (valid < 0) {
        this.miss('Out')
        return
      }
      if (this.graze && this.rally === 1) {
        this.miss('Let')
        return
      }
      this.bounceTime = this.clock
      if (this.rally > 1) driver.bias = driver.bias * 0.66 + 0.34 * clamp(ball.x / 3.94, -1, 1)
    }
    travel(ball, dt)
    // A rebound into the perimeter ends the point before a theoretical
    // second bounce outside the venue. A direct sail over it was out.
    if (Math.abs(ball.z) >= 15.69 || Math.abs(ball.x) >= 8.2) {
      if (ball.bounces) this.finish(other, this.rally === 1 ? 'Ace' : 'Winner')
      else this.miss('Out')
      return
    }
    if (!ball.bounces || !driver.aware || (driver.human && !this.queued)) return
    const ahead = (player.z - ball.z) * end(side)
    const dx = Math.abs(player.x - ball.x)
    const height = ball.y
    if (height < 0.43 || height > 1.85 || ahead < -0.28 || ahead > 0.81) return
    if (Math.hypot(dx, ahead * 0.86, (height - 1) * 0.52) > 1.4) return
    if (ahead > 0.51 && dx < 1.08) return
    this.hit(side, false)
  }

  private miss(reason: 'Out' | 'Net' | 'Let') {
    if (this.rally !== 1) this.finish(this.receiver, reason)
    else if (this.secondServe && reason !== 'Let') this.finish(this.receiver, 'Double fault')
    else {
      this.reason = reason === 'Let' ? 'Let' : 'Fault'
      if (reason !== 'Let') this.secondServe = true
      this.events.push({ type: 'fault', side: this.server, reason: this.reason })
      this.stop()
    }
  }

  private finish(side: Side, reason: Call) {
    this.reason = reason
    this.pointWinner = side
    this.secondServe = false
    this.changeServer = award(this.score, side)
    if (this.score.games[side] >= this.gamesToWin) this.winner = side
    this.events.push({ type: 'point', side, reason, game: this.changeServer })
    this.stop()
  }

  private stop() {
    this.enter('point')
    this.queued = false
    for (const player of this.players) player.vx = player.vz = 0
  }

  private runOut() {
    const b = this.ball
    if (Math.abs(b.z) >= 15.69 && b.vz * b.z > 0) {
      b.vz *= -0.18
      b.vx *= 0.65
    }
    if (Math.abs(b.x) >= 8.2 && b.vx * b.x > 0) {
      b.vx *= -0.18
      b.vz *= 0.65
    }
    if (b.y <= RADIUS && Math.abs(b.vy) < 0.35) {
      b.vy = 0
      b.vz *= 0.96
      b.vx *= 0.96
      b.x += b.vx * STEP
      b.z += b.vz * STEP
      return
    }
    travel(b, STEP)
    if (b.y < RADIUS) rebound(b)
  }
}
