// A fixed ring lets the pawl keep working even with hundreds of fields.
export const pegCount = 12

// Invert the wheel's quadratic easing at each peg crossing, in seconds.
// Peg zero is half a pitch away from the pointer when the wheel is reset.
export function impacts(start, end, seconds) {
  const pitch = 360 / pegCount
  const first = (Math.floor(start / pitch + 0.5) + 0.5) * pitch
  const times = []
  for (let angle = first; angle <= end; angle += pitch) {
    times.push(seconds * (1 - Math.sqrt((end - angle) / (end - start))))
  }
  return times
}

// A clockwise peg pushes the tip right. Each strike excites a damped spring.
export function deflection(times, elapsed, remaining) {
  let displacement = 0
  for (const time of times) {
    const age = elapsed - time
    if (age < 0) break
    if (age < 0.35) displacement += Math.exp(-18 * age) * Math.sin(69 * age)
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
