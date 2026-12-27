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

export function segments(counts, copies, mix = false) {
  const base = counts.flatMap((count, index) => Array(count).fill(index))
  const result = Array.from({ length: base.length * copies }, (_, i) => base[i % base.length])
  if (mix) {
    for (let i = result.length - 1; i > 0; i--) {
      const j = randomIndex(i + 1)
      ;[result[i], result[j]] = [result[j], result[i]]
    }
  }
  return result
}

// Pick the stop only after choosing the slice. Each outer tenth gets one
// of five equally likely bands. Leave 1% clearance from the dividers.
export function landingOffset() {
  const band = randomIndex(5)
  if (band === 0 || band === 4) {
    const distance = (401 + randomIndex(90)) / 1000
    return band === 0 ? -distance : distance
  }
  return (randomIndex(799) - 399) / 1000
}

// Field zero starts at twelve o'clock.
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
export const maxCount = 99
export const maxExtra = 200

export function parseCount(text, maximum) {
  if (!/^[1-9]\d*$/.test(text)) return null
  const count = Number(text)
  return count <= maximum ? count : null
}

export function chance(count, total) {
  const percent = 100 * count / total
  return Number(percent.toFixed(percent < 1 ? 2 : 1)) + '%'
}

// The complement of missing on every independent spin of an unchanged wheel.
export function chanceAtLeastOnce(count, total, spins) {
  if (![count, total, spins].every(n => Number.isSafeInteger(n) && n > 0) || count > total) {
    throw new RangeError('Expected positive whole counts and at least as many slices as matches.')
  }
  if (spins === 1) return count / total
  return -Math.expm1(spins * Math.log1p(-count / total))
}

export function optionLines(text) {
  if (text.length > maxRows * (maxLength + 2)) return null
  const lines = text.split(/\r\n?|\n/).filter(line => line.trim())
  if (lines.length > maxRows || lines.some(line => line.length > maxLength)) return null
  return lines
}

// Match existing lines first so a reorder keeps counts, including repeated names.
// A rename preserves the row object shared with Undo. Insertions start at one.
export function editLines(rows, lines, create) {
  if (!lines.length) return [create('')]
  let start = 0
  let tail = 0
  const common = Math.min(rows.length, lines.length)
  while (start < common && rows[start].text === lines[start]) start++
  while (tail < common - start && rows.at(-tail - 1).text === lines.at(-tail - 1)) tail++

  const available = rows.slice(start, rows.length - tail)
  const changes = lines.slice(start, lines.length - tail)
  const matched = changes.map(line => {
    const key = optionKey(line)
    const index = available.findIndex(row => optionKey(row.text) === key)
    if (index !== -1) return available.splice(index, 1)[0]
  })
  const edited = changes.map((line, i) => {
    const renamed = rows.length === lines.length && !matched[i] ? available.shift() : undefined
    const row = matched[i] ?? renamed ?? create(line)
    row.text = line
    return row
  })
  return [...rows.slice(0, start), ...edited, ...rows.slice(rows.length - tail)]
}

function optionKey(value) {
  return value.trim().normalize().toLowerCase()
}

export function removeName(rows, name) {
  return rows.filter(row => optionKey(row.text) !== optionKey(name))
}

const maxGroups = 10
const maxGroupEntries = 300

// Preserve repeated entries, which change the odds. Copies and order do not.
function groupKey({ rows, counts }) {
  return JSON.stringify(rows.map((name, i) => [optionKey(name), counts?.[i] ?? 1]).sort())
}

export function rememberGroup(groups, current) {
  const key = groupKey(current)
  const result = [current]
  let count = current.rows.length
  for (const group of groups) {
    if (groupKey(group) === key) continue
    if (result.length === maxGroups || count + group.rows.length > maxGroupEntries) break
    result.push(group)
    count += group.rows.length
  }
  return result
}

// Prefer entries that distinguish similar groups, including extra occurrences.
export function groupPreviews(groups) {
  const frequency = new Map()
  const indexed = groups.map(group => {
    const counts = new Map()
    return group.rows.map((text, index) => {
      const weight = group.counts?.[index] ?? 1
      const name = weight === 1 ? text : text + ' ×' + weight
      const key = weight + ':' + optionKey(text)
      const occurrence = (counts.get(key) ?? 0) + 1
      counts.set(key, occurrence)
      const id = occurrence + ':' + key
      frequency.set(id, (frequency.get(id) ?? 0) + 1)
      return { name, index, id }
    })
  })
  const memberships = indexed.map(entries => new Set(entries.map(entry => entry.id)))
  return indexed.map(entries => {
    // A single changed name matters even if it appears in unrelated groups.
    const differences = new Set()
    for (const other of memberships) {
      const missing = entries.filter(entry => !other.has(entry.id))
      if (missing.length === 1) differences.add(missing[0].id)
    }
    return entries
      .sort((a, b) => Number(differences.has(b.id)) - Number(differences.has(a.id))
        || frequency.get(a.id) - frequency.get(b.id))
      .slice(0, 2)
      .sort((a, b) => a.index - b.index)
      .map(entry => entry.name)
  })
}

export const storageKey = 'wheel-of-misery:v1'

// Unlike group deduplication, a saved draft distinguishes order and spelling.
export function sameList(a, b) {
  return a.shortened === b.shortened && a.rows.length === b.rows.length &&
    a.rows.every((row, i) => row === b.rows[i] && (a.counts?.[i] ?? 1) === (b.counts?.[i] ?? 1))
}

function validList(list) {
  if (!Array.isArray(list?.rows) || list.rows.length > maxRows) return false
  const { rows, counts } = list
  if (!rows.every(value => typeof value === 'string' && value.trim() &&
    value.length <= maxLength && !/[\r\n]/.test(value))) return false
  if (counts === undefined) return true
  return Array.isArray(counts) && counts.length === rows.length &&
    counts.every(n => Number.isInteger(n) && n >= 1 && n <= maxCount) &&
    counts.reduce((sum, n) => sum + n - 1, 0) <= maxExtra
}

function validGroups(groups) {
  if (!Array.isArray(groups) || groups.length > maxGroups) return false
  let count = 0
  const seen = new Set()
  for (const group of groups) {
    if (!validList(group) || group.rows.length < 2 || Object.keys(group).some(k => k !== 'rows' && k !== 'counts')) return false
    count += group.rows.length
    const key = groupKey(group)
    if (count > maxGroupEntries || seen.has(key)) return false
    seen.add(key)
  }
  return true
}

export function validSession(data) {
  return data?.agreed === true && validList(data)
    && (data.groups === undefined || validGroups(data.groups))
    && (data.muted === undefined || typeof data.muted === 'boolean')
    && (data.shortened === undefined || typeof data.shortened === 'boolean')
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
  const data = { agreed, rows }
  if (session.counts !== undefined) data.counts = session.counts
  data.seconds = seconds
  data.copies = copies
  if (session.appearance !== undefined) data.appearance = session.appearance
  if (session.editor !== undefined) data.editor = session.editor
  if (session.muted !== undefined) data.muted = session.muted
  if (session.groups !== undefined) data.groups = session.groups
  if (session.shortened !== undefined) data.shortened = session.shortened
  return data
}
