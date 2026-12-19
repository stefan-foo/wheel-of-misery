// A fixed ring lets the pawl keep working even with hundreds of fields.
export const pegCount = 12

// Blend constant friction with stronger braking at high speed. A small
// quadratic term keeps the final approach visible until just before rest.
const friction = 0.18
const drag = 1 - friction

export function angleAt(start, end, progress) {
  if (progress >= 1) return end
  if (progress <= 0) return start
  const left = 1 - progress
  return end - (end - start) * left * left * (friction + drag * left)
}

function speedAt(start, end, progress) {
  const left = 1 - progress
  return (end - start) * left * (2 * friction + 3 * drag * left)
}

// Bound travel on stalled frames using the maximum speed along the curve.
export function advance(start, end, progress, elapsedFraction) {
  return Math.min(1, elapsedFraction, progress + 90 / speedAt(start, end, 0))
}

// Solve for each crossing on the same curve the renderer uses. Both the
// spring and the sound take their timing and strength from this contact.
export function impacts(start, end, seconds) {
  const pitch = 360 / pegCount
  const first = (Math.floor(start / pitch + 0.5) + 0.5) * pitch
  const contacts = []
  for (let angle = first; angle < end; angle += pitch) {
    let low = 0
    let high = 1
    for (let i = 0; i < 46; i++) {
      const mid = (low + high) / 2
      if (angleAt(start, end, mid) < angle) low = mid
      else high = mid
    }
    const speed = speedAt(start, end, high) / seconds
    const strength = Math.min(1, Math.sqrt(speed / 220))
    contacts.push({ time: seconds * high, strength })
  }
  return contacts
}

export function deflection(contacts, elapsed, remaining) {
  let displacement = 0
  for (const { time, strength } of contacts) {
    const age = elapsed - time
    if (age < 0) break
    if (age < 0.35) displacement += strength * Math.exp(-23 * age) * Math.sin(60 * age)
  }
  const settle = Math.max(0, Math.min(1, remaining / 0.09))
  return -37 * Math.tanh(1.6 * displacement) * settle
}

// One short wooden knock, with a bright attack and a lower resonant tail.
export function strike(sampleRate) {
  const samples = new Float32Array(Math.round(0.042 * sampleRate))
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate
    const phase = 2 * Math.PI * t
    samples[i] = 0.38 * Math.sin(phase * 1720) * Math.exp(-510 * t)
      + 0.29 * Math.sin(phase * 730) * Math.exp(-170 * t)
      + 0.18 * Math.sin(phase * 370) * Math.exp(-150 * t)
  }
  return samples
}
