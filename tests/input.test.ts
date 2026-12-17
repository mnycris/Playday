import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decode } from '../src/gesture.ts'
import { sanitize } from '../src/profile.ts'

test('touch slop, swipe bounds, diagonal spin, power and hold work across sizes', () => {
  for (const h of [320, 375, 414, 600]) {
    assert.deepEqual(decode(5, -3, h, 200, false), { aim: 0, power: 0.48, spin: 'flat' })
    const wide = decode(-h * 0.4, -h * 0.2, h, 130, false)
    assert.deepEqual(wide, { aim: -1, power: 1, spin: 'top' })
    const cut = decode(h * 0.12, h * 0.1, h, 160, false)
    assert.equal(cut.spin, 'slice')
    assert.ok(cut.power < wide.power && Math.abs(cut.aim - 0.5) < 0.001)
    assert.equal(decode(0, -45, h, 380, false).spin, 'lob')
    assert.equal(decode(0, -45, h, 380, true).spin, 'flat')
  }
})

test('old or invalid saves retain compatible preferences and records only', () => {
  const data = sanitize({
    cpu: -1,
    sound: false,
    games: 10,
    graphics: NaN,
    look: { face: 200, skin: 3, hair: 1, kit: -8, style: 1.5 },
    history: { sol: { won: 2, played: 1 }, kai: { won: 2, played: 3 } },
  })
  assert.deepEqual(data.look, { face: 0, skin: 3, hair: 1, kit: 0, style: 0 })
  assert.deepEqual(data.history, { kai: { won: 2, played: 3 } })
  assert.equal(data.sound, false)
  assert.equal(data.cpu, 0)
  assert.equal(data.games, 1)
  assert.equal(data.graphics, 0)
})
