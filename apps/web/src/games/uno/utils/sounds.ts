let audioCtx: AudioContext | null = null

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (Ctx) audioCtx = new Ctx()
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.12,
  delay = 0
) {
  const ctx = getCtx()
  if (!ctx) return
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, ctx.currentTime + delay)
  gain.gain.setValueAtTime(volume, ctx.currentTime + delay)
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(ctx.currentTime + delay)
  osc.stop(ctx.currentTime + delay + duration)
}

export function playCardSound() {
  playTone(320, 0.07, 'triangle', 0.15, 0)
  playTone(480, 0.06, 'sine', 0.1, 0.03)
}

export function drawCardSound() {
  playTone(220, 0.09, 'sine', 0.1, 0)
  playTone(260, 0.08, 'sine', 0.08, 0.04)
}

export function specialCardSound() {
  playTone(440, 0.12, 'triangle', 0.14, 0)
  playTone(587, 0.12, 'triangle', 0.14, 0.07)
  playTone(784, 0.18, 'sine', 0.14, 0.14)
}

export function unoSound() {
  playTone(523.25, 0.12, 'square', 0.08, 0)
  playTone(659.25, 0.12, 'square', 0.08, 0.09)
  playTone(783.99, 0.22, 'square', 0.1, 0.18)
}

export function winSound() {
  const notes = [523.25, 659.25, 783.99, 1046.5]
  notes.forEach((n, i) => playTone(n, 0.22, 'triangle', 0.14, i * 0.1))
}
