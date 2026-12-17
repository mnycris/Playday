import type { Ball, Position, Spin } from './contract.ts'

export const SINGLE = 4.115
export const BASE = 11.885
export const BOX = 6.4
export const RADIUS = 0.05

// Flight and bounce are separate. A cut floats, then skids. A looping drive
// dips faster, retains more pace and kicks up. Units are metres and seconds.
export const flight = {
  flat: { g: 12.5, pace: 0.73, lift: 0.73, speed: 14, boost: 11, minTime: 0.78, maxTime: 1.49 },
  top: { g: 16.8, pace: 0.78, lift: 0.79, speed: 16, boost: 11, minTime: 0.72, maxTime: 1.49 },
  slice: { g: 10.4, pace: 0.8, lift: 0.63, speed: 13, boost: 5, minTime: 0.78, maxTime: 1.49 },
  lob: { g: 10.8, pace: 0.61, lift: 0.69, speed: 8, boost: 3, minTime: 1.65, maxTime: 1.82 },
}

export function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(n, max))
}

export function launch(ball: Ball, x: number, z: number, power: number, spin: Spin, serve: boolean) {
  const d = Math.hypot(x - ball.x, z - ball.z)
  const params = flight[spin]
  const speed = serve ? 17 + 10 * power : params.speed + params.boost * power
  // Keep short replies playable without checking whether the shot will clear.
  const t = clamp(d / speed, serve ? 0.65 : params.minTime, params.maxTime)
  ball.vx = (x - ball.x) / t
  ball.vz = (z - ball.z) / t
  ball.vy = (RADIUS - ball.y) / t + flight[spin].g * t * 0.5
  ball.spin = spin
  ball.bounces = 0
}

export function gravity(ball: Ball) {
  return ball.bounces ? 12.5 : flight[ball.spin].g
}

export function timeToFloor(ball: Ball) {
  const g = gravity(ball)
  return (ball.vy + Math.sqrt(ball.vy ** 2 + 2 * g * Math.max(0, ball.y - RADIUS))) / g
}

export function travel(ball: Ball, dt: number) {
  ball.x += ball.vx * dt
  ball.z += ball.vz * dt
  const g = gravity(ball)
  ball.y += (ball.vy - g * 0.5 * dt) * dt
  ball.vy -= g * dt
}

export function rebound(ball: Ball) {
  const { pace, lift } = flight[ball.spin]
  ball.bounces++
  ball.y = RADIUS
  ball.vx *= pace
  ball.vz *= pace
  ball.vy *= -lift
}

// Net is a little higher at the posts. The centre of the ball may just
// graze the tape without falling back. Serves that do this can be lets.
export function netHeight(x: number) {
  return 0.92 + 0.14 * (x / 5.485) ** 2
}

// Signed distance to the nearest line. A ball touching the line is good.
// Service direction depends on the player's end and the point parity.
export function margin(at: Position, serviceDirection: -1 | 0 | 1, end: number) {
  return (
    Math.min(
      SINGLE - Math.abs(at.x),
      at.z * end,
      (serviceDirection ? BOX : BASE) - Math.abs(at.z),
      serviceDirection ? serviceDirection * at.x : Infinity,
    ) + RADIUS
  )
}
