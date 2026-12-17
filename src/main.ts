import { loadModels } from './model.ts'
import './style.css'
import { World } from './world.ts'
import { Sound } from './audio.ts'
import { restore, save } from './profile.ts'
import { styles, faces } from './appearance.ts'
import { Match, opponents } from './tennis.ts'
import { layout, hint, scoreboard, type Screen } from './ui.ts'
import { decode, shotName } from './gesture.ts'
import type { MatchEvent } from './contract.ts'

const load = document.querySelector<HTMLElement>('#load')!
const root = document.querySelector('main')!
const find = (selector: string) => root.querySelector<HTMLElement>(selector)!
const portrait = matchMedia('(orientation: portrait)')

async function boot() {
  const [p] = await Promise.all([
    restore(),
    loadModels(),
    document.fonts.load('20px Lilita'),
    document.fonts.load('900 20px Nunito'),
  ])
  const world = new World(p)
  const sound = new Sound()
  sound.enabled = p.sound
  let screen: Screen = 'home'
  let m: Match | null = null
  let intro = 0,
    feedbackUntil = 0
  let queued = '',
    lastHud = ''
  let touch: { id: number; x: number; y: number; at: number; dx: number; dy: number } | undefined

  function show(next: Screen) {
    touch = undefined
    screen = next
    root.className = next
    root.innerHTML = layout(next, p, m)
    lastHud = ''
    if (next === 'playing') hud()
  }
  function hud() {
    if (!m) return
    const state = [m.phase, m.rally, m.queued, queued, m.server, m.score.total[0], m.score.total[1]].join('|')
    if (state !== lastHud) {
      lastHud = state
      const cpu = opponents[p.cpu].name
      find('.score').innerHTML = scoreboard(m, cpu)
      find('.hint').innerHTML = hint(m, cpu, p.tips, queued)
      if (m.phase === 'point') {
        const winner = m.pointWinner === 0 ? 'You' : cpu
        const title =
          m.winner !== null
            ? 'Game &amp; match!'
            : m.pointWinner === null
              ? m.reason
              : m.score.points[0] + m.score.points[1] === 0
                ? 'Game, ' + winner + '!'
                : m.pointWinner === 0
                  ? 'Your point!'
                  : cpu + ' scores!'
        const sub =
          m.pointWinner === null
            ? m.reason === 'Let'
              ? 'Replay serve'
              : 'Second serve'
            : m.reason +
              '　·　' +
              (m.score.points[0] + m.score.points[1] === 0 ? m.score.games : m.score.labels).join(' – ')
        find('.call').innerHTML = '<h1>' + title + '</h1><small>' + sub + '</small>'
      } else find('.call').textContent = ''
    }
    if (m.clock > feedbackUntil && feedbackUntil) {
      find('.feedback').textContent = ''
      feedbackUntil = 0
    }
  }

  function action(key: string) {
    const [cmd, arg] = key.split('-')
    const n = Number(arg),
      delta = arg === 'prev' ? -1 : 1
    sound.unlock()
    sound.play(cmd === 'back' || cmd === 'home' ? 'back' : cmd === 'start' ? 'start' : 'tap')
    switch (cmd) {
      case 'home':
      case 'quit':
        m = null
        show('home')
        return
      case 'back':
        show(screen === 'guide' ? (m ? 'pause' : 'setup') : 'home')
        return
      case 'setup':
      case 'settings':
      case 'locker':
        show(cmd)
        return
      case 'help':
        show('guide')
        return
      case 'start':
        m = new Match(p.cpu, p.games, crypto.getRandomValues(new Uint32Array(1))[0])
        world.reset()
        queued = ''
        feedbackUntil = 0
        intro = 1.65
        show('intro')
        return
      case 'pause':
        show('pause')
        return
      case 'resume':
        show('playing')
        return
      case 'games':
        p.games = n + 1
        break
      case 'cpu':
        p.cpu = (p.cpu + delta + opponents.length) % opponents.length
        break
      case 'style':
        p.look.style = (p.look.style + delta + styles.length) % styles.length
        break
      case 'face':
        p.look.face = (p.look.face + delta + faces.length) % faces.length
        break
      case 'skin':
      case 'hair':
      case 'kit':
        p.look[cmd] = n
        break
      case 'graphics':
        p.graphics = n
        break
      case 'tips':
        p.tips = !!n
        break
      case 'sound':
      case 'mute':
        sound.enabled = p.sound = cmd === 'mute' ? !p.sound : !!n
        sound.unlock()
        if (p.sound) sound.play('tap')
        break
    }
    save(p)
    world.configure(p)
    show(screen)
    find('.panel')
      ?.getAnimations()
      .forEach((a) => a.finish())
  }
  root.addEventListener('click', (e) => {
    const button = (e.target as Element).closest('button')
    if (button?.dataset.action) action(button.dataset.action)
    else if (screen === 'intro') intro = 0
  })
  root.addEventListener('pointerdown', (e) => {
    sound.unlock()
    if (touch || screen !== 'playing' || (e.target as Element).closest('button') || e.button !== 0) return
    root.setPointerCapture(e.pointerId)
    touch = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), dx: 0, dy: 0 }
  })
  root.addEventListener('pointermove', (e) => {
    if (touch?.id !== e.pointerId) return
    touch.dx = e.clientX - touch.x
    touch.dy = e.clientY - touch.y
  })
  function preview() {
    if (!touch || !m) return
    const { x, y, dx, dy, at } = touch
    const duration = performance.now() - at
    const length = Math.hypot(dx, dy)
    const el = find('.drag')
    if (length < 11 && duration < 380) {
      el.textContent = ''
      return
    }
    const angle = Math.atan2(dy, dx)
    const shot = decode(dx, dy, innerHeight, duration, m.phase === 'serve')
    el.style.cssText =
      'left:' + x + 'px;top:' + y + 'px;width:' + length + 'px;transform:rotate(' + angle + 'rad)'
    el.innerHTML =
      '<span style="transform:rotate(' +
      -angle +
      'rad) translate(-50%,-160%)">' +
      (m.phase === 'serve' ? 'Serve' : shotName[shot.spin]) +
      '</span>'
  }
  root.addEventListener('pointercancel', () => {
    touch = undefined
    if (screen === 'playing') find('.drag').textContent = ''
  })
  root.addEventListener('pointerup', (e) => {
    if (!m || screen !== 'playing' || touch?.id !== e.pointerId) return
    const { x, y, at } = touch
    touch = undefined
    find('.drag').textContent = ''
    const shot = decode(
      e.clientX - x,
      e.clientY - y,
      innerHeight,
      performance.now() - at,
      m.phase === 'serve',
    )
    if (m.swing(shot.aim, shot.power, shot.spin)) {
      queued = shotName[shot.spin]
      if (m.queued) sound.play('swish')
      hud()
    }
  })
  function event(e: MatchEvent, match: Match) {
    world.event(e, match)
    switch (e.type) {
      case 'hit': {
        const perfect = e.quality > 0.85 && e.side === 0 && !e.serve
        if (perfect) {
          find('.feedback').textContent = 'Sweet spot!'
          feedbackUntil = match.clock + 0.58
        }
        sound.play(e.serve ? 'serve' : perfect ? 'perfect' : 'hit')
        break
      }
      case 'net':
      case 'bounce':
        sound.play(e.type)
        break
      case 'point':
        sound.play(e.side === 0 ? 'point' : 'loss')
        break
    }
  }
  function results(match: Match) {
    const won = match.winner === 0
    const record = (p.history[opponents[p.cpu].id] ??= { played: 0, won: 0 })
    record.played++
    if (won) record.won++
    save(p)
    sound.play(won ? 'victory' : 'defeat')
    show('results')
  }
  function pause() {
    if (screen === 'intro' || screen === 'playing') {
      intro = 0
      show('pause')
    }
    sound.suspend()
  }
  let last = 0
  let frozen = false
  window.addEventListener('resize', () => {
    frozen = false
  })
  world.renderer.domElement.addEventListener('webglcontextrestored', () => {
    frozen = false
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
    last = 0
  })
  window.addEventListener('pagehide', pause)
  portrait.addEventListener('change', () => {
    if (portrait.matches) pause()
  })
  world.renderer.domElement.addEventListener('webglcontextlost', pause)
  function frame(now: number) {
    requestAnimationFrame(frame)
    if (document.hidden || portrait.matches) return
    const paused = screen === 'pause' || screen === 'guide'
    if (paused && frozen) {
      last = 0
      return
    }
    frozen = paused
    const delta = last ? (now - last) / 1000 : 1 / 60
    if (last && world.eco && delta < 0.031) return
    last = now
    const dt = Math.min(0.08, delta)
    if (screen === 'intro') {
      intro = Math.max(0, intro - dt)
      if (!intro) show('playing')
    }
    if (m && screen === 'playing') {
      world.sample(delta)
      m.step(dt)
      for (const e of m.events) event(e, m)
      m.events.length = 0
      if (m.phase === 'over') results(m)
      else {
        hud()
        preview()
      }
    }
    const result = screen === 'results'
    const focus = result ? m!.winner! : screen === 'setup' || (screen === 'guide' && !m) ? 1 : 0
    world.draw(paused ? 0 : dt, result ? null : m, focus, intro / 1.65, result)
    if (load.isConnected) load.remove()
  }

  show('home')
  requestAnimationFrame(frame)
  if (import.meta.env.PROD && 'serviceWorker' in navigator)
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* Online play still works */
    })
}
boot().catch((error) => {
  console.error(error)
  load.textContent = 'Unable to start. Check WebGL 2 and reload.'
})
