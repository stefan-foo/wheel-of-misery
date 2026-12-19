import { strike } from './mechanics.js'

let audio
let buffer
let output
let enabled = true
let next = 0

async function prepareAudio() {
  if (!audio) {
    audio = new AudioContext()
    const samples = strike(audio.sampleRate)
    buffer = audio.createBuffer(1, samples.length, audio.sampleRate)
    buffer.copyToChannel(samples, 0)
    output = audio.createGain()
    output.gain.value = 0.45
    output.connect(audio.destination)
  }
  if (audio.state === 'suspended') await audio.resume()
}

export async function toggleSound() {
  if (!enabled) await prepareAudio()
  enabled = !enabled
  if (output) output.gain.value = enabled ? 0.45 : 0
  return enabled
}

export async function startSound() {
  next = 0
  if (!enabled) return
  try {
    await prepareAudio()
  } catch (error) {
    enabled = false
    throw error
  }
}

// Schedule just ahead of the animation. Ignore missed hits after a background pause.
export function playImpacts(times, elapsed) {
  while (next < times.length && times[next] <= elapsed + 0.075) {
    const delay = times[next++] - elapsed
    if (!enabled || audio?.state !== 'running' || delay < -0.025) continue
    const source = audio.createBufferSource()
    source.buffer = buffer
    source.connect(output)
    source.start(audio.currentTime + Math.max(0, delay))
  }
}
