import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Match, STEP } from '../src/tennis.ts'
import { BASE, BOX, SINGLE, RADIUS, launch, margin, rebound, timeToFloor, travel } from '../src/ballistics.ts'
import { award, blankScore } from '../src/scoring.ts'
import type { Ball, Side, Spin } from '../src/contract.ts'

function until(m: Match, condition: () => boolean) {
  const expiry = m.clock + 10
  while (!condition()) {
    assert.ok(m.clock < expiry, 'expected game event within 10 seconds')
    m.step(STEP)
  }
}

test('deuce, advantage, repeated cancellation and two clear points to win', () => {
  const score = blankScore()
  for (const [i, label] of ['15', '30', '40'].entries()) {
    assert.equal(award(score, 0), false)
    assert.equal(score.labels[0], label)
    award(score, 1)
    assert.deepEqual(score.points, [i + 1, i + 1])
  }
  for (const side of [0, 1, 1, 0] as const) {
    award(score, side)
    assert.equal(score.labels[side], 'AD')
    assert.equal(award(score, (1 - side) as Side), false)
    assert.deepEqual(score.labels, ['40', '40'])
  }
  award(score, 1)
  assert.equal(award(score, 1), true)
  assert.deepEqual(score.games, [0, 1])
  assert.deepEqual(score.total, [7, 9])
  assert.deepEqual(score.points, [0, 0])
  assert.deepEqual(score.labels, ['0', '0'])
})

test('lines are in, singles alleys and wrong service boxes are out', () => {
  const at = { x: SINGLE + 0.02, y: RADIUS, z: -BASE }
  assert.ok(margin(at, 0, -1) > 0)
  assert.ok(margin({ ...at, x: SINGLE + 0.1 }, 0, -1) < 0)
  assert.ok(margin(at, 1, -1) < 0)
  at.z = -BOX
  assert.ok(margin(at, 1, -1) > 0)
  assert.ok(margin(at, -1, -1) < 0)
  assert.ok(margin(at, 0, 1) < 0)
})

test('ballistic targets, spin separation and energy loss on rebound', () => {
  function sample(spin: Spin) {
    const ball: Ball = { x: 1, z: 11, y: 1.04, vx: 0, vy: 0, vz: 0, bounces: 0, spin }
    launch(ball, -3, -9, 0.76, spin, false)
    const duration = timeToFloor(ball)
    travel(ball, duration)
    assert.ok(Math.abs(ball.y - RADIUS) < 1e-8)
    assert.ok(Math.abs(ball.x + 3) < 1e-8)
    assert.ok(Math.abs(ball.z + 9) < 1e-8)
    const before = -ball.vy
    rebound(ball)
    assert.ok(ball.vy > 0 && ball.vy < before)
    assert.equal(ball.bounces, 1)
    return { duration, lift: ball.vy }
  }
  const top = sample('top')
  const cut = sample('slice')
  const flat = sample('flat')
  const lob = sample('lob')
  assert.ok(top.lift > cut.lift)
  assert.ok(top.duration < flat.duration && flat.duration < cut.duration && cut.duration < lob.duration)
})

test('fixed steps give identical trajectories, decisions and scores at 30 and 60 Hz', () => {
  function run(fps: number) {
    const m = new Match(1, 3, 378, true)
    for (let i = 0; i < fps * 65; i++) m.step(1 / fps)
    return { players: m.players, ball: m.ball, events: m.events, score: m.score, phase: m.phase }
  }
  assert.deepEqual(run(30), run(60))
})

test('assisted movement alone cannot strike and the CPU must react first', () => {
  const m = new Match(1, 1, 1)
  m.step(5)
  assert.equal(m.phase, 'serve')
  const x = m.players[1].x
  assert.equal(m.swing(), true)
  assert.equal(m.swing(), false)
  m.step(0.65)
  assert.equal(m.players[1].x, x)
  assert.equal(m.swing(), false)
  until(m, () => m.phase === 'point')
  assert.equal(m.pointWinner, 1)
  assert.equal(m.rally, 2)
  assert.equal(m.swing(), false)
  until(m, () => m.phase === 'serve')
  assert.equal(m.server, 0)
  assert.ok(m.players[0].x < 0)
})

test('buffered returns can be revised, bounce timing tightens execution and direction matters', () => {
  function play(late: boolean, aim: number) {
    const m = new Match(1, 1, 1)
    m.swing()
    until(m, () => m.rally === 2)
    assert.equal(m.swing(0, 0.5, 'top'), true)
    if (late) until(m, () => m.ball.bounces === 1)
    assert.equal(m.queued, true)
    m.swing(aim, 0.62, 'slice')
    until(m, () => m.rally === 3)
    const impact = m.events.at(-1)
    assert.ok(impact?.type === 'hit' && impact.side === 0)
    assert.equal(impact.spin, 'slice')
    assert.equal(m.queued, false)
    return { quality: impact.quality, target: m.ball.x + timeToFloor(m.ball) * m.ball.vx }
  }
  const early = play(false, 1)
  const late = play(true, 1)
  assert.ok(early.quality < late.quality)
  assert.ok(late.target > 3.5 && play(true, -1).target < -3.5)
})

test('a net fault repeats the same service side, a let preserves the attempt, a double fault scores', () => {
  const m = new Match()
  function clipNet(y: number) {
    m.swing()
    until(m, () => m.phase === 'rally')
    // Expose an exact net edge case while the real rules and AI keep running.
    Object.assign(m.ball, { x: -1, z: 0.08, y, vx: 0, vy: 1, vz: -15 })
    until(m, () => m.phase === 'point')
    assert.ok(m.events.splice(0).some((e) => e.type === 'net'))
  }
  clipNet(0.72)
  assert.equal(m.reason, 'Fault')
  assert.equal(m.secondServe, true)
  assert.deepEqual(m.score.total, [0, 0])
  until(m, () => m.phase === 'serve')
  assert.equal(m.players[0].x, 1.2)
  clipNet(0.94)
  assert.equal(m.reason, 'Let')
  assert.equal(m.secondServe, true)
  until(m, () => m.phase === 'serve')
  clipNet(0.6)
  assert.equal(m.reason, 'Double fault')
  assert.equal(m.secondServe, false)
  assert.deepEqual(m.score.total, [0, 1])
})
