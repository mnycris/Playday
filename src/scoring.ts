import type { Score, Side } from './contract.ts'

export function blankScore(): Score {
  return { points: [0, 0], games: [0, 0], total: [0, 0], labels: ['0', '0'] }
}

const names = ['0', '15', '30', '40']

export function award(score: Score, winner: Side): boolean {
  const p = score.points
  score.total[winner]++
  p[winner]++
  const game = p[winner] >= 4 && p[winner] - p[1 - winner] >= 2
  if (game) {
    score.games[winner]++
    p.fill(0)
  }
  score.labels = [names[p[0]] ?? 'AD', names[p[1]] ?? 'AD']
  if (Math.min(...p) >= 3) {
    score.labels = [p[0] > p[1] ? 'AD' : '40', p[1] > p[0] ? 'AD' : '40']
  }
  return game
}
