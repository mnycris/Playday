import type { Spin } from './contract.ts'
import { clamp } from './ballistics.ts'

export const shotName = { flat: 'Drive', slice: 'Slice', top: 'Topspin', lob: 'Lob' }
export function decode(dx: number, dy: number, height: number, ms: number, serve: boolean) {
  const reach = height * 0.24
  const length = Math.hypot(dx, dy)
  const tap = length < reach * 0.14
  const aim = tap ? 0 : clamp(dx / reach, -1, 1)
  const power = tap ? 0.48 : clamp(0.24 + length / (reach * 1.65), 0.28, 1)
  const spin: Spin = serve
    ? 'flat'
    : ms >= 380
      ? 'lob'
      : dy < -reach * 0.32
        ? 'top'
        : dy > reach * 0.32
          ? 'slice'
          : 'flat'
  return { aim, power, spin }
}
