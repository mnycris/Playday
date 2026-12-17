// Coordinate system in metres. Near player 0 stands on +Z, right is +X.
export type Side = 0 | 1
export type Spin = 'flat' | 'top' | 'slice' | 'lob'
export type Pair<T> = [T, T]
export interface Position {
  x: number
  y: number
  z: number
}
export interface Ball extends Position {
  vx: number
  vy: number
  vz: number
  spin: Spin
  bounces: number
}
export interface Athlete {
  x: number
  z: number
  vx: number
  vz: number
  stamina: number // 0..1
}
export type Call = 'Out' | 'Net' | 'Winner' | 'Ace' | 'Double fault' | 'Let' | 'Fault'
export interface Score {
  points: Pair<number> // within current game
  games: Pair<number>
  labels: Pair<string> // e.g. ['AD', '40']
  total: Pair<number> // all points won across games
}
export type MatchEvent =
  | { type: 'toss'; side: Side }
  | { type: 'hit'; side: Side; serve: boolean; spin: Spin; quality: number; at: Position }
  | { type: 'bounce'; at: Position; close: boolean }
  | { type: 'net'; at: Position }
  | { type: 'point'; side: Side; reason: Call; game: boolean }
  | { type: 'fault'; side: Side; reason: Call }

export interface MatchState {
  step(dt: number): void // seconds
  // aim in world x (-1..1), power 0..1. Can revise until contact.
  swing(aim: number, power: number, spin: Spin): boolean
  clock: number
  phase: 'serve' | 'toss' | 'rally' | 'point' | 'over'
  phaseTime: number
  players: Pair<Athlete>
  ball: Ball
  server: Side
  receiver: Side // next to hit during rally
  secondServe: boolean
  queued: boolean // human input buffered
  rally: number // hits including serve
  longest: number // longest rally in match
  score: Score
  winner: Side | null // match winner
  pointWinner: Side | null // null during play or service fault
  reason: Call | null
  events: MatchEvent[] // drain with splice(0) after one or more updates
}
