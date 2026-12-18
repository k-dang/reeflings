const chords = [
  [50, 57, 64, 66, 69],
  [47, 54, 61, 62, 66],
  [43, 50, 57, 59, 62],
  [45, 52, 57, 62, 64],
]
const melody = [0, 2, 4, 3, 1, 2, 3, 1, 2, 4, 3, 2, 1, 3, 2, 1]
let audio: AudioContext | undefined
let musicBus: GainNode
let fxBus: GainNode
let nextBeat = 0,
  beat = 0
export const options = {
  music: true,
  effects: true,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
}

export function unlockAudio() {
  if (!window.AudioContext) return
  if (!audio) {
    audio = new AudioContext()
    musicBus = audio.createGain()
    fxBus = audio.createGain()
    musicBus.connect(audio.destination)
    fxBus.connect(audio.destination)
    mix(false)
  }
  if (audio.state === 'suspended') void audio.resume()
}

export function mix(paused: boolean) {
  if (!audio) return
  const muted = paused || document.hidden
  musicBus.gain.setTargetAtTime(
    !muted && options.music ? 1 : 0,
    audio.currentTime,
    0.08,
  )
  fxBus.gain.setTargetAtTime(
    !muted && options.effects ? 1 : 0,
    audio.currentTime,
    0.03,
  )
}

function note(
  bus: GainNode,
  hz: number,
  at: number,
  volume: number,
  attack: number,
  length: number,
  end = hz,
) {
  if (!audio) return
  const osc = audio.createOscillator(),
    gain = audio.createGain()
  osc.frequency.setValueAtTime(hz, at)
  osc.frequency.exponentialRampToValueAtTime(end, at + length * 0.4)
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(volume, at + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  osc.connect(gain).connect(bus)
  osc.start(at)
  osc.stop(at + length)
}

export function score(grotto: boolean, challenge: boolean) {
  if (
    !audio ||
    !options.music ||
    document.hidden ||
    audio.currentTime + 0.12 < nextBeat
  )
    return
  const start = Math.max(nextBeat, audio.currentTime + 0.015)
  const chord = chords[Math.floor(beat / 4) % 4]
  const pitch = (n: number) => 440 * 2 ** ((n - 69 - (grotto ? 5 : 0)) / 12)
  if (beat % 4 === 0) {
    for (const n of chord.slice(0, 3))
      note(musicBus, pitch(n), start, 0.018, 0.6, 5.6)
  }
  if (beat % 4 !== 3 || challenge) {
    const hz = pitch(chord[melody[beat % 16]] + 12)
    note(musicBus, hz, start, 0.02, 0.025, 2.5)
    note(musicBus, hz * 2, start + 0.02, 0.004, 0.03, 0.85)
    note(musicBus, hz, start + 0.34, 0.005, 0.06, 1.7)
  }
  beat++
  nextBeat = start + (challenge ? 0.42 : grotto ? 0.94 : 0.8)
}

export function laserSound(pitch: number) {
  if (!audio || !options.effects) return
  note(fxBus, pitch, audio.currentTime, 0.055, 0.004, 0.2, pitch * 0.28)
}

export function tone(hz: number) {
  if (!audio || !options.effects) return
  const at = audio.currentTime
  if (hz <= 425) {
    note(fxBus, hz, at, 0.047, 0.008, 0.29, hz * 1.55)
    note(fxBus, hz * 1.35, at + 0.065, 0.019, 0.007, 0.2, hz * 2)
  } else {
    note(fxBus, hz, at, 0.038, 0.006, 0.46)
    note(fxBus, hz * 1.5, at + 0.065, 0.014, 0.007, 0.54)
    if (hz === 920 || hz === 720)
      note(fxBus, hz * 2, at + 0.18, 0.013, 0.015, 1.2)
  }
}
