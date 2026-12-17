import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { styles } from '../src/appearance.ts'

test('Blender library has every rig part, valid normals, palette slots and indices', () => {
  const data = readFileSync('public/players.bin')
  const base = 4 + data.readUInt32LE(0)
  const table: Record<string, [number, number, number, string[]]> = JSON.parse(data.toString('utf8', 4, base))
  const parts = [
    'head',
    'ears',
    'arm',
    'fistL',
    'fistR',
    'uniform',
    'shoe',
    'leg',
    'racket',
    ...styles.map((_, i) => 'style' + i),
  ]
  for (const name of parts) {
    const [offset, vertices, indices, slots] = table[name]
    assert.ok(vertices > 0 && indices > 0 && indices % 3 === 0)
    assert.ok(slots.every((s) => /^(skin|ear|kit|hair|deep|light|glint|#[a-fA-F0-9]{6})$/.test(s)))
    let cursor = base + offset
    for (let i = 0; i < vertices; i++, cursor += 10) {
      assert.ok(data.readUInt8(cursor + 9) < slots.length, name)
      const length = Math.hypot(
        data.readInt8(cursor + 6),
        data.readInt8(cursor + 7),
        data.readInt8(cursor + 8),
      )
      assert.ok(length > 125 && length < 129, name)
    }
    for (let j = 0; j < indices; j++, cursor += 2) assert.ok(data.readUInt16LE(cursor) < vertices, name)
  }
})
