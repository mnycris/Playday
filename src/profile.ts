import { faces, hairs, kits, skins, styles, type Look } from './appearance.ts'
import { opponents } from './competitors.ts'

export const graphics = ['Auto', 'Crisp', 'Eco']
export const appearances: Look[] = [
  { face: 3, skin: 1, hair: 2, style: 1, kit: 1 },
  { face: 1, skin: 2, hair: 1, style: 2, kit: 2 },
  { face: 2, skin: 3, hair: 3, style: 3, kit: 4 },
]
export const choices = { skin: skins, face: faces, style: styles, hair: hairs, kit: kits }

export interface Profile {
  look: Look
  graphics: number
  sound: boolean
  tips: boolean
  cpu: number
  games: number
  history: Record<string, { won: number; played: number }>
}

function defaults(): Profile {
  return {
    look: { face: 0, skin: 0, style: 0, hair: 0, kit: 0 },
    graphics: 0,
    sound: true,
    tips: true,
    cpu: 0,
    games: 1,
    history: {},
  }
}
function valid(value: number, max: number) {
  return Number.isInteger(value) && value >= 0 && value < max ? value : 0
}

export function sanitize(value?: Partial<Profile>): Profile {
  const clean = defaults()
  if (!value) return clean
  if (value.look)
    for (const key of Object.keys(choices) as (keyof Look)[]) {
      clean.look[key] = valid(value.look[key], choices[key].length)
    }
  clean.cpu = valid(value.cpu!, opponents.length)
  clean.games = [1, 2, 3].includes(value.games!) ? value.games! : 1
  clean.graphics = valid(value.graphics!, graphics.length)
  clean.sound = value.sound !== false
  clean.tips = value.tips !== false
  for (const { id } of opponents) {
    const row = value.history?.[id]
    if (
      row &&
      Number.isSafeInteger(row.played) &&
      Number.isSafeInteger(row.won) &&
      row.won >= 0 &&
      row.won <= row.played
    )
      clean.history[id] = { played: row.played, won: row.won }
  }
  return clean
}

let db: IDBDatabase | undefined
function local() {
  try {
    return sanitize(JSON.parse(localStorage.getItem('playday.v1') || 'null'))
  } catch {
    return defaults()
  }
}
export async function restore(): Promise<Profile> {
  return new Promise((resolve) => {
    let finished = false
    const finish = (p: Profile) => {
      finished = true
      clearTimeout(timer)
      resolve(p)
    }
    const timer = setTimeout(() => finish(local()), 1600)
    try {
      const req = indexedDB.open('playday.v1', 1)
      req.onupgradeneeded = () => req.result.createObjectStore('save')
      req.onerror = () => finish(local())
      req.onsuccess = () => {
        if (finished) {
          req.result.close()
          return
        }
        db = req.result
        const read = db.transaction('save').objectStore('save').get('profile')
        read.onsuccess = () => finish(read.result ? sanitize(read.result) : local())
        read.onerror = () => finish(local())
      }
    } catch {
      finish(local())
    }
  })
}
export function save(profile: Profile) {
  function fallback() {
    try {
      localStorage.setItem('playday.v1', JSON.stringify(profile))
    } catch {
      /* Ephemeral session */
    }
  }
  if (!db) return fallback()
  try {
    const tx = db.transaction('save', 'readwrite')
    tx.onabort = fallback
    tx.objectStore('save').put(profile, 'profile')
  } catch {
    fallback()
  }
}
