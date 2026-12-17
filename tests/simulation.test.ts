import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Match, opponents } from '../src/tennis.ts'
import type { Pair, Spin } from '../src/contract.ts'

// Fixed near-side reference, same code path and court rules for every CPU.
// Always sample at 60 Hz to catch reach/position regressions near contact.
test('seeded CPU matches respect movement, contact, scoring and service constraints', (t) => {
  const skill: number[] = []
  for (const [index, profile] of opponents.entries()) {
    const totals = [0, 0]
    const spins: Record<Spin, number> = { flat: 0, top: 0, slice: 0, lob: 0 }
    const speed = [opponents[1].speed, profile.speed]
    let hits = 0
    let longest = 0
    const trials = 36
    for (let seed = 1; seed <= trials; seed++) {
      const length = (seed % 3) + 1
      const m = new Match(index, length, seed * 74931, true)
      const points: Pair<number> = [0, 0]
      const games: Pair<number> = [0, 0]
      const current: Pair<number> = [0, 0]
      const before = m.players.map((p) => ({ x: p.x, z: p.z }))
      let nextHit = 0
      let server = 0
      while (m.phase !== 'over') {
        m.step(1 / 60)
        assert.ok(m.clock < 900, 'stalled match')
        const { x, y, z } = m.ball
        assert.ok(Math.abs(x) < 8.6 && Math.abs(z) < 16 && y >= 0.0499 && y < 8, 'ball outside venue')
        for (let i = 0; i < 2; i++) {
          const p = m.players[i]
          assert.ok(Math.hypot(p.vx, p.vz) <= speed[i] + 0.00001)
          if (m.phase !== 'serve') {
            const delta = Math.hypot(p.x - before[i].x, p.z - before[i].z)
            assert.ok(delta <= speed[i] / 60 + 0.00001, 'player teleported during play')
          }
          before[i].x = p.x
          before[i].z = p.z
          assert.ok(Math.abs(p.x) < 6.1 && Math.abs(p.z) < 13.7 && p.z * (1 - i * 2) > 7)
          assert.ok(p.stamina >= 0.2 && p.stamina <= 1)
        }
        for (const e of m.events) {
          if (e.type === 'toss') {
            assert.equal(e.side, server)
            nextHit = server
          }
          if (e.type === 'hit') {
            assert.equal(e.side, nextHit)
            assert.ok(e.quality >= 0 && e.quality <= 1)
            const p = m.players[e.side]
            assert.ok(Math.hypot(e.at.x - p.x, e.at.z - p.z) < 1.55, 'contact outside reach')
            if (!e.serve) assert.ok(e.at.y >= 0.43 && e.at.y <= 1.85)
            if (e.side === 1 && !e.serve) spins[e.spin]++
            nextHit = 1 - e.side
            hits++
          }
          if (e.type === 'point') {
            points[e.side]++
            current[e.side]++
            const game = current[e.side] >= 4 && current[e.side] - current[1 - e.side] >= 2
            assert.equal(e.game, game)
            if (game) {
              games[e.side]++
              current.fill(0)
              server = 1 - server
            }
            assert.deepEqual(m.score.games, games)
            assert.deepEqual(m.score.total, points)
            assert.deepEqual(m.score.points, current)
          }
        }
        m.events.length = 0
      }
      assert.ok(m.winner !== null)
      assert.equal(games[m.winner], length)
      assert.ok(games[1 - m.winner] < length)
      const end = m.clock
      m.step(1)
      assert.equal(m.clock, end)
      totals[0] += points[0]
      totals[1] += points[1]
      longest = Math.max(longest, m.longest)
    }
    const rallies = totals[0] + totals[1]
    const returns = Object.values(spins).reduce((a, b) => a + b)
    const share = totals[1] / rallies
    assert.ok(share > 0.1 && share < 0.9, 'one side consistently dominant')
    assert.ok(hits / rallies > 2 && hits / rallies < 14, 'rallies too short or too long')
    if (index === 0) assert.ok(spins.lob > returns * 0.12)
    if (index === 1) assert.ok(spins.top > returns * 0.48)
    if (index === 2) assert.ok(spins.slice > returns * 0.2)
    skill.push(share)
    t.diagnostic(
      `Kai vs ${profile.name} in ${trials} matches, points ${totals.join('–')}, mean hits ${(hits / rallies).toFixed(2)}, longest ${longest}`,
    )
  }
  assert.ok(skill[0] < skill[1] && skill[1] < skill[2])
})
