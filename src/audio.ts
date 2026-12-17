/** A small mono sample bank. Generate each instrument once and let Web Audio
 * pitch and schedule it, even when frames are running at 30 Hz. */
export type Cue =
  | 'tap' | 'back' | 'start' | 'serve' | 'hit' | 'perfect' | 'bounce'
  | 'net' | 'point' | 'loss' | 'victory' | 'defeat' | 'swish'

const durations = {
  strings: .22, rubber: .17, net: .25, air: .19, mallet: .55,
  applause: 1.48, gasp: .69,
}
type Instrument = keyof typeof durations
const rate = 24000

function render(ctx: AudioContext, name: Instrument) {
  const sample = ctx.createBuffer(1, Math.ceil(durations[name] * rate), rate)
  const pcm = sample.getChannelData(0)
  const tau = 2 * Math.PI / rate

  // Exponentially damped mode with an initial pitch drop for soft impacts.
  function ring(hz: number, strength: number, decay: number, drop = 0) {
    const fade = Math.exp(-1 / (decay * rate))
    let phase = 0
    for (let i = 0; i < pcm.length; i++) {
      phase += (hz + drop) * tau
      drop *= .994
      pcm[i] += strength * Math.sin(phase) * Math.min(1, i / 21)
      strength *= fade
    }
  }

  // Subtract two low passes to isolate a band of noise.
  function burst(start: number, attack: number, decay: number, strength: number, low: number, high: number) {
    const fade = Math.exp(-1 / (decay * rate))
    const offset = Math.floor(start * rate)
    let bass = 0, treble = 0
    for (let i = offset; i < pcm.length && strength > .0002; i++) {
      const n = Math.random() * 2 - 1
      bass += (n - bass) * low
      treble += (n - treble) * high
      pcm[i] += strength * (treble - bass) * Math.min(1, (i - offset) / (attack * rate))
      strength *= fade
    }
  }

  switch (name) {
    case 'strings':
      ring(205, .39, .027, 195)
      ring(545, .18, .032, 45)
      ring(907, .09, .022)
      burst(0, .0006, .011, .8, .14, .92)
      burst(.029, .001, .023, .26, .03, .44)
      break
    case 'rubber':
      ring(294, .36, .019, 196)
      ring(870, .11, .012)
      burst(0, .0004, .009, .56, .09, .68)
      break
    case 'net':
      ring(134, .27, .036, 68)
      for (let i = 0; i < 4; i++) burst(.016 * i, .001, .025, .48 / (1 + i), .06, .63)
      break
    case 'air':
      burst(0, .086, .048, .91, .017, .24)
      burst(.051, .027, .031, .37, .1, .52)
      break
    case 'mallet':
      // Slightly inharmonic attack above C5.
      ring(523.25, .48, .091)
      ring(1054, .14, .042)
      ring(1738, .092, .021)
      burst(0, .001, .008, .09, .09, .67)
      break
    case 'applause':
    case 'gasp': {
      const happy = name === 'applause'
      // A diffuse band of voices with a shared rising or falling contour.
      let s1 = 0, s2 = 0
      for (let i = 0; i < pcm.length; i++) {
        const t = i / pcm.length
        const hz = happy ? 535 + 285 * Math.sin(t * Math.PI) : 541 - 245 * t
        const s = .025 * (Math.random() * 2 - 1) + 1.94 * Math.cos(hz * tau) * s1 - .941 * s2
        s2 = s1
        s1 = s
        pcm[i] = s * Math.min(1, 10 * t) * (1 - t) ** 2
      }
      burst(.03, .11, happy ? .48 : .19, .45, .05, .51)
      if (happy) {
        for (let i = 0; i < 105; i++) {
          const t = .09 + Math.random() * 1.23
          burst(t, .0005, .012, .35 * (1.45 - t), .19, .77)
        }
      }
      break
    }
  }
  for (let i = pcm.length - 100; i < pcm.length; i++) pcm[i] *= (pcm.length - i) / 100
  // Random transients can stack up. Keep headroom without raising quiet cues.
  let peak = 1
  for (let i = 0; i < pcm.length; i++) peak = Math.max(peak, Math.abs(pcm[i]))
  if (peak > 1) for (let i = 0; i < pcm.length; i++) pcm[i] /= peak
  return sample
}

export class Sound {
  private context?: AudioContext
  private samples = new Map<Instrument, AudioBuffer>()
  private voices = new Set<AudioBufferSourceNode>()
  private active = true
  private unlocked = false

  get enabled() { return this.active }

  set enabled(value: boolean) {
    this.active = value
    if (!value) this.suspend()
  }

  /** Call synchronously from a gesture, including after returning from background. */
  unlock() {
    if (!this.enabled) return
    try {
      const ctx = this.context ??= new AudioContext({ latencyHint: 'interactive' })
      if (this.unlocked && ctx.state === 'running') return
      this.unlocked = true
      void ctx.resume().catch(() => { this.unlocked = false })
      // Older iOS versions require a source to be started in the gesture.
      const primer = ctx.createBufferSource()
      primer.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
      primer.connect(ctx.destination)
      primer.start()
    } catch { this.unlocked = false }
  }

  suspend() {
    this.unlocked = false
    for (const voice of this.voices) voice.stop()
    this.voices.clear()
    void this.context?.suspend().catch(() => {})
  }

  play(cue: Cue) {
    const ctx = this.context
    if (!ctx || !this.unlocked || !this.active) return
    const now = ctx.currentTime
    const sample = (name: Instrument, volume: number, pitch = 1, delay = 0) => {
      let clip = this.samples.get(name)
      if (!clip) {
        clip = render(ctx, name)
        this.samples.set(name, clip)
      }
      const voice = ctx.createBufferSource()
      const gain = ctx.createGain()
      voice.buffer = clip
      voice.playbackRate.value = pitch
      gain.gain.value = volume
      voice.connect(gain).connect(ctx.destination)
      this.voices.add(voice)
      voice.onended = () => {
        this.voices.delete(voice)
        voice.disconnect()
        gain.disconnect()
      }
      voice.start(now + delay)
    }

    const note = (semitones: number, delay = 0, volume = .27) =>
      sample('mallet', volume, 2 ** (semitones / 12), delay)
    const variation = .957 + .086 * Math.random()
    switch (cue) {
      case 'tap': note(7, 0, .22); break
      case 'back': note(-3, 0, .19); break
      case 'start':
        note(-5)
        note(0, .09)
        note(4, .18)
        note(7, .19)
        break
      case 'swish': sample('air', .57, variation); break
      case 'hit': sample('strings', .62, variation); break
      case 'serve': sample('strings', .78, variation * .90); break
      case 'perfect':
        sample('strings', .73, variation)
        note(12, .035, .21)
        note(19, .072, .13)
        break
      case 'bounce': sample('rubber', .52, variation); break
      case 'net': sample('net', .63, variation); break
      case 'point':
        sample('applause', .33, variation * 1.14)
        note(4, .09)
        note(9, .18)
        break
      case 'loss': sample('gasp', .37, variation); break
      case 'victory':
        sample('applause', .45, variation)
        note(-12)
        note(0)
        note(4, .117)
        note(7, .235)
        note(14, .35)
        note(-5, .35)
        note(12, .59)
        note(4, .60)
        note(-12, .61)
        break
      case 'defeat':
        sample('applause', .23, .93)
        note(2, .07)
        note(-3, .25)
        note(-5, .50)
        note(-12, .52)
        break
    }
  }
}
