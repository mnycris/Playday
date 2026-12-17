import { choices, graphics, type Profile } from './profile.ts'
import { opponents, type Match } from './tennis.ts'
import type { Look } from './appearance.ts'

export type Screen =
  'home' | 'locker' | 'settings' | 'setup' | 'guide' | 'intro' | 'playing' | 'pause' | 'results'
const symbols = {
  play: '<path fill="currentColor" stroke="none" d="M5 4Q5 1 8 2L22 10Q25 12 22 14L8 22Q5 23 5 20Z"/>',
  shirt:
    '<path fill="currentColor" stroke="none" d="M8 1Q12 6 16 1L23 5Q24 6 23 8L21 11L18.5 10V21Q18.5 23 16 23H8Q5.5 23 5.5 21V10L3 11L1 8Q0 6 1 5Z"/><path d="M8 2Q12 9 16 2M8 19H16" stroke="#fff9e7" stroke-width="1.6"/>',
  gear: '<path fill="currentColor" fill-rule="evenodd" stroke="none" d="M9.8.8H14.2L15.2 3.8 17.2 4.7 20 3.5 22 7 20 9.5V14.5L22 17 20 20.5 17 19.3 15 20.1 14.2 23H9.8L9 20.1 7 19.3 4 20.5 2 17 4 14.5V9.5L2 7 4 3.5 7 4.7 9 3.8ZM8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"/>',
  left: '<path d="M15.5 5 8.5 12 15.5 19"/>',
  right: '<path d="m8 5 7 7-7 7"/>',
  back: '<path d="M11 5 4 12 11 19M5 12H21"/>',
  help: '<path d="M6 7C6 1 18 1 18 7S12 11 12 15M12 20v.2"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="5"/>',
  check: '<path d="m4 12 5 5 11-11"/>',
  replay: '<path d="M5 11a8 8 0 1 1 2 7M4 5v7h7"/>',
  pin: '<path fill="currentColor" fill-rule="evenodd" stroke="none" d="M12 23Q3 16 3 10a9 9 0 0 1 18 0Q21 16 12 23M8 10a4 4 0 1 0 8 0a4 4 0 1 0-8 0"/>',
  ball: '<circle cx="12" cy="12" r="10" fill="#edff4c" stroke="none"/><path stroke-width="1.6" d="M5 5Q13 11 5 19 M19 5Q11 11 19 19"/>',
  tap: '<path stroke-width="2" d="M6 10A6 6 0 1 1 17 8M9 14V7a1.8 1.8 0 1 1 3.6 0v5q9-2 8 4l-2 6H9l-5-7q-2-4 5-1Z"/>',
}
function icon(name: keyof typeof symbols) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">' +
    symbols[name] +
    '</svg>'
  )
}

function button(action: string, label: string, kind = '', symbol?: keyof typeof symbols) {
  return (
    '<button data-action="' +
    action +
    '" class="' +
    kind +
    '" aria-label="' +
    label +
    '">' +
    (symbol ? icon(symbol) : '') +
    (kind.includes('round') ? '' : '<span>' + label + '</span>') +
    '</button>'
  )
}
function options(key: string, items: (number | string)[], index: number) {
  return (
    '<div class="options">' +
    items.map((label, i) => button(key + '-' + i, String(label), index === i ? 'on' : '')).join('') +
    '</div>'
  )
}
function row(name: string, children: string) {
  return '<div class="row"><b>' + name + '</b>' + children + '</div>'
}
const back = button('back', 'Back', 'round back', 'back')
const help = button('help', 'How to play', 'round help', 'help')
const home = button('home', 'Main menu')
const main = (action: string, label: string) => button(action, label, 'primary', 'play')
const lineup = ['Easy · Patient', 'Normal · Attacker', 'Hard · Tactician']
const lockerLabels = { face: 'Face', skin: 'Skin', hair: 'Hair color', kit: 'Outfit', style: 'Hair' }
const heading = (label: string) => '<h1>' + label + '</h1>'
const panel = (label: string, body: string) =>
  '<section class="panel">' + heading(label) + body + '</section>'
const arrow = (action: string, dir: 'left' | 'right') =>
  button(
    action + '-' + (dir === 'left' ? 'prev' : 'next'),
    dir === 'left' ? 'Previous' : 'Next',
    'round arrow',
    dir,
  )

export function layout(screen: Screen, p: Profile, m: Match | null) {
  const cpu = opponents[p.cpu],
    rowData = p.history[cpu.id]
  const games = 'First to ' + p.games + (p.games === 1 ? ' game' : ' games')
  switch (screen) {
    case 'home':
      return (
        '<section class="title"><img class="logo" src="./playday.svg" alt="PLAYDAY!">' +
        '<div class="actions">' +
        main('setup', 'Play Tennis') +
        '<div class="pair">' +
        button('locker', 'Player', '', 'shirt') +
        button('settings', 'Settings', '', 'gear') +
        '</div></div></section>'
      )
    case 'setup':
      return (
        back +
        help +
        panel(
          'Play Tennis',
          row(
            'Opponent',
            '<div class="cycle">' +
              arrow('cpu', 'left') +
              '<div><strong>' +
              cpu.name +
              '</strong><small>' +
              lineup[p.cpu] +
              '</small></div>' +
              arrow('cpu', 'right') +
              '</div>',
          ) +
            row('First to', options('games', ['1 game', '2 games', '3 games'], p.games - 1)) +
            (rowData
              ? '<small class="record">vs ' +
                cpu.name +
                ' · ' +
                rowData.won +
                ' wins in ' +
                rowData.played +
                ' matches</small>'
              : '') +
            main('start', 'Start Match'),
        )
      )
    case 'locker':
      return (
        back +
        panel(
          'My Player',
          (Object.keys(choices) as (keyof Look)[])
            .map((key) => {
              const i = p.look[key]
              return row(
                lockerLabels[key],
                key === 'style' || key === 'face'
                  ? '<div class="cycle">' +
                      arrow(key, 'left') +
                      '<strong>' +
                      choices[key][i] +
                      '</strong>' +
                      arrow(key, 'right') +
                      '</div>'
                  : '<div class="colors">' +
                      choices[key]
                        .map(
                          (c, j) =>
                            '<button aria-label="' +
                            lockerLabels[key] +
                            ' ' +
                            (j + 1) +
                            '" style="--swatch:' +
                            c +
                            '" aria-pressed="' +
                            (i === j) +
                            '" data-action="' +
                            key +
                            '-' +
                            j +
                            '">' +
                            (i === j ? icon('check') : '') +
                            '</button>',
                        )
                        .join('') +
                      '</div>',
              )
            })
            .join('') + button('back', 'Done', 'primary', 'check'),
        )
      )
    case 'settings':
      return (
        back +
        panel(
          'Settings',
          row('Sound', options('sound', ['Off', 'On'], +p.sound)) +
            row('Shot tips', options('tips', ['Off', 'On'], +p.tips)) +
            row('Graphics', options('graphics', graphics, p.graphics)) +
            '<small>' +
            [
              'Adjusts resolution and frame rate during play.',
              'Higher resolution, targets 60 fps.',
              'Reduced resolution, capped at 30 fps.',
            ][p.graphics] +
            '</small>' +
            button('back', 'Done', 'primary', 'check'),
        )
      )
    case 'guide':
      return (
        '<div class="dim"></div>' +
        panel(
          'How to play',
          [
            ['Tap', 'Serve or return. Your player runs for you.'],
            ['Swipe', 'Aim left or right. Longer swipes add power.'],
            ['Up / down', 'Add topspin or slice to a return.'],
            ['Hold', 'Release after a short hold to lob.'],
            ['Timing', 'Release as the ball bounces for best accuracy.'],
          ]
            .map(([label, txt]) => row(label, '<span>' + txt + '</span>'))
            .join('') + button('back', 'Got it', 'primary', 'check'),
        )
      )
    case 'intro':
      return (
        '<section class="intro"><small>' +
        icon('pin') +
        'Sunbeam Court</small><h1>You <em>vs</em> ' +
        cpu.name +
        '</h1><b>' +
        games +
        '</b></section>'
      )
    case 'playing':
      return (
        '<section class="score"></section>' +
        button('pause', 'Pause', 'round help', 'pause') +
        '<div class="hint"></div><div class="call"></div><div class="feedback"></div><div class="drag"></div>'
      )
    case 'pause':
      return (
        '<div class="dim"></div>' +
        panel(
          'Paused',
          main('resume', 'Resume') +
            button('help', 'How to play') +
            button('mute', p.sound ? 'Sound on' : 'Sound off') +
            button('quit', 'Leave match'),
        )
      )
    case 'results': {
      const you = m!.winner === 0
      return (
        (you
          ? '<div class="confetti">' +
            Array.from(
              { length: 42 },
              (_, i) => '<i style="--i:' + i + ';left:' + ((i * 37) % 100) + '%"></i>',
            ).join('') +
            '</div>'
          : '') +
        panel(
          you ? 'You win!' : cpu.name + ' wins!',
          '<div class="resultScore">You <strong>' +
            m!.score.games.join(' – ') +
            '</strong> ' +
            cpu.name +
            '</div>' +
            '<small>Points ' +
            m!.score.total.join(' – ') +
            '　·　Best rally ' +
            m!.longest +
            '</small>' +
            button('start', 'Rematch', 'primary', 'replay') +
            home,
        )
      )
    }
  }
}

export function scoreboard(m: Match, cpu: string) {
  const { games, labels } = m.score
  return ['You', cpu]
    .map(
      (name, i) =>
        '<div>' +
        (m.server === i ? icon('ball') : '<i></i>') +
        '<span>' +
        name +
        '</span><b>' +
        games[i] +
        '</b><strong>' +
        labels[i] +
        '</strong></div>',
    )
    .join('')
}
export function hint(m: Match, cpu: string, tips: boolean, queued: string) {
  if (m.phase === 'serve') {
    const second = m.secondServe ? 'Second serve · ' : ''
    return m.server === 0
      ? icon('tap') + second + 'Tap to serve' + (tips ? '<small>Swipe to aim</small>' : '')
      : second + cpu + ' serves'
  }
  if (m.phase === 'rally' && m.receiver === 0) {
    if (m.queued) return icon('check') + queued
    if (tips) return icon('tap') + 'Tap to return<small>Time the bounce</small>'
  }
  return ''
}
