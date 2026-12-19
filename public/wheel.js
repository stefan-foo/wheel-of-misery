export const durations = [1, 3, 5, 8, 10]
export const repetitions = [1, 2, 3, 4, 5, 10]

export function randomIndex(count) {
  if (!Number.isInteger(count) || count < 1 || count > 2 ** 32) throw new RangeError()
  const sample = new Uint32Array(1)
  const limit = 2 ** 32 - (2 ** 32 % count)
  do crypto.getRandomValues(sample)
  while (sample[0] >= limit)
  return sample[0] % count
}

export function segments(size, copies, mix = copies > 1) {
  const result = Array.from({ length: size * copies }, (_, i) => i % size)
  if (mix) {
    for (let i = result.length - 1; i > 0; i--) {
      const j = randomIndex(i + 1)
      ;[result[i], result[j]] = [result[j], result[i]]
    }
  }
  return result
}

// Field zero starts at twelve o'clock. Land in the central 70% of a field.
export function stopAngle(start, index, count, seconds, offset) {
  const target = -(index + 0.5 + offset) * 360 / count
  const travel = ((target - start) % 360 + 360) % 360
  return start + Math.ceil(seconds * 1.2) * 360 + travel
}

export function angleAt(start, end, progress) {
  if (progress >= 1) return end
  return start + (end - start) * (1 - (1 - progress) ** 2)
}

export function fieldAt(angle, count) {
  return Math.floor(((-angle % 360 + 360) % 360) * count / 360)
}

export const maxRows = 200
export const maxLength = 120

export function removeName(rows, name) {
  const key = value => value.trim().normalize().toLowerCase()
  return rows.filter(row => key(row.text) !== key(name))
}

export function validSession(data) {
  const isText = value => typeof value === 'string' && Boolean(value.trim()) && value.length <= maxLength
  return data?.agreed === true && Array.isArray(data.rows) && data.rows.length <= maxRows && data.rows.every(isText)
    && Array.isArray(data.recent) && data.recent.length <= 5 && data.recent.every(isText)
    && durations.includes(data.seconds) && repetitions.includes(data.copies)
}

export function sessionFrom(raw) {
  if (raw === null) return null
  const session = JSON.parse(raw)
  if (!validSession(session)) throw new TypeError('Invalid saved session')
  return session
}
