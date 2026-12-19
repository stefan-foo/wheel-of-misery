export const defaultDuration = 8
export const durations = [1, 3, 5, 6, defaultDuration, 10]
export const repetitions = [1, 2, 3, 4, 5, 10]

export function randomIndex(count) {
  if (!Number.isInteger(count) || count < 1 || count > 2 ** 32) throw new RangeError()
  const sample = new Uint32Array(1)
  const limit = 2 ** 32 - (2 ** 32 % count)
  do crypto.getRandomValues(sample)
  while (sample[0] >= limit)
  return sample[0] % count
}

export function segments(size, copies, mix = false) {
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
export function landingArc(start, index, count, offset, direction) {
  const target = -(index + 0.5 + offset) * 360 / count
  return ((direction * (target - start)) % 360 + 360) % 360
}

export function stopAngle(start, index, count, seconds, offset) {
  const travel = landingArc(start, index, count, offset, 1)
  // Eleven full turns at eight seconds, plus the arc to the chosen field.
  const turns = Math.round(seconds * 11 / 8)
  return start + turns * 360 + travel
}

export function fieldAt(angle, count) {
  return Math.floor(((-angle % 360 + 360) % 360) * count / 360)
}

export const maxRows = 200
export const maxLength = 120

export function optionLines(text) {
  if (text.length > maxRows * (maxLength + 2)) return null
  const lines = text.split(/\r\n?|\n/).filter(line => line.trim())
  if (lines.length > maxRows || lines.some(line => line.length > maxLength)) return null
  return lines
}

// Keep unchanged rows and their colors when inserting or deleting whole lines.
// Editing an existing row in place also preserves edits made during Undo.
export function editLines(rows, lines, create) {
  if (!lines.length) return [create('')]
  if (rows.length === lines.length) {
    rows.forEach((row, i) => { row.text = lines[i] })
    return rows
  }
  let start = 0
  let tail = 0
  const common = Math.min(rows.length, lines.length)
  while (start < common && rows[start].text === lines[start]) start++
  while (tail < common - start && rows.at(-tail - 1).text === lines.at(-tail - 1)) tail++
  return [
    ...rows.slice(0, start),
    ...lines.slice(start, lines.length - tail).map(create),
    ...rows.slice(rows.length - tail)
  ]
}

export function removeName(rows, name) {
  const key = value => value.trim().normalize().toLowerCase()
  return rows.filter(row => key(row.text) !== key(name))
}

export const storageKey = 'wheel-of-misery:v1'

export function validSession(data) {
  const isText = value => typeof value === 'string' && Boolean(value.trim()) && value.length <= maxLength
  return data?.agreed === true && Array.isArray(data.rows) && data.rows.length <= maxRows && data.rows.every(isText)
    && durations.includes(data.seconds) && repetitions.includes(data.copies)
    && (data.editor === undefined || data.editor === 'text')
    && (data.appearance === undefined || data.appearance === 'light' || data.appearance === 'dark')
}

export function sessionFrom(raw) {
  if (raw === null) return null
  const session = JSON.parse(raw)
  if (!validSession(session)) throw new TypeError('Invalid saved session')
  // Only these fields survive a reload, including for older records with draw history.
  const { agreed, rows, seconds, copies } = session
  const data = { agreed, rows, seconds, copies }
  if (session.appearance !== undefined) data.appearance = session.appearance
  if (session.editor !== undefined) data.editor = session.editor
  return data
}
