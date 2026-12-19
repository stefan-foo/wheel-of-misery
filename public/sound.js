import { strike } from './mechanics.js'

let audio
let buffer
let output
let enabled = true
let next = 0
let lastHit = -Infinity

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
  lastHit = -Infinity
  if (!enabled) return
  try {
    await prepareAudio()
  } catch (error) {
    enabled = false
    throw error
  }
}

// Schedule just ahead of the animation. Ignore missed hits after a background pause.
export function playImpacts(contacts, elapsed) {
  while (next < contacts.length && contacts[next].time <= elapsed + 0.04) {
    const { time, strength } = contacts[next++]
    const delay = time - elapsed
    if (!enabled || audio?.state !== 'running' || delay < -0.025) continue
    const when = audio.currentTime + Math.max(0, delay)
    // Even the fastest spin spaces pegs by 14 ms or more. When the audio
    // clock stalls, skip piled-up strikes instead of summing them at full volume.
    if (when - lastHit < 0.008) continue
    lastHit = when
    const source = audio.createBufferSource()
    source.buffer = buffer
    const volume = audio.createGain()
    volume.gain.value = strength
    volume.connect(output)
    source.connect(volume)
    source.start(when)
  }
}
