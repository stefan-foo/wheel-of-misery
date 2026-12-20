import { defaultDuration, durations, repetitions, segments, landingArc, stopAngle, randomIndex,
  chance, parseCount, maxCount, maxExtra, removeName, optionLines, editLines, rememberGroup, groupPreviews, storageKey, sessionFrom, maxLength, maxRows } from './wheel.js'
import { bindWheel } from './gestures.js'
import { advance, angleAt, impacts, deflection, handSpin, pegCount, impactStrength } from './mechanics.js'
import { setSound, toggleSound, startSound, playImpact, playImpacts } from './sound.js'
import { setAppearance } from './appearance.js'
import { draw, color } from './disc.js'

const byId = id => document.getElementById(id)
const rows = byId('rows')
const advanced = byId('advanced')
const editorMode = byId('editor-mode')
const textField = byId('text-editor').content.firstElementChild.cloneNode(true)
const disc = byId('disc')
const go = byId('go')
const copies = byId('copies')
const shuffle = byId('shuffle')
const resetOrder = byId('reset-order')
const orderTools = byId('order-tools')
const seconds = byId('seconds')
const remember = byId('remember')
const warning = byId('warning')
const selection = byId('selection')
const chosen = byId('chosen')
const sound = byId('sound')
const pawl = byId('pawl')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const records = byId('records')
const appearance = byId('appearance')
const purge = byId('purge')
const limit = byId('limit')
const done = byId('done')
const preferences = byId('preferences')
const consent = byId('consent')
const snackbar = byId('snackbar')
const undo = byId('undo')
let textMode = false
let showCounts = false
let layout = []
let nextColor = 0
let values = [makeOption('')]
let recent = []
let groups = []
let shortened = false
let muted = false
let angle = 0
let order = []
let shuffled = false
let spinning = false
let hand
let selected
let removal
let undoTimer

for (const n of durations) seconds.add(new Option(n + ' s', n))
for (const n of repetitions) copies.add(new Option(n + '×', n))
seconds.value = defaultDuration
copies.value = '1'
remember.checked = false

function makeOption(text) {
  return { text, count: 1, color: color(nextColor++) }
}

function options() {
  return values.filter(row => row.text.trim())
}

function currentList() {
  const entries = options()
  const list = { rows: entries.map(row => row.text.trim()) }
  if (entries.some(row => row.count > 1)) list.counts = entries.map(row => row.count)
  return list
}

function loadList({ rows, counts }) {
  nextColor = 0
  values = rows.length ? rows.map(makeOption) : [makeOption('')]
  if (counts) values.forEach((value, i) => { value.count = counts[i] })
}

function restore() {
  try {
    const raw = localStorage.getItem(storageKey)
    const data = sessionFrom(raw)
    if (data === null) {
      consent.showModal()
      return
    }
    remember.checked = true

    loadList(data)
    textMode = data.editor === 'text'
    groups = data.groups ?? []
    shortened = data.shortened ?? false
    muted = data.muted ?? false
    showSoundState(setSound(!muted))
    appearance.value = data.appearance ?? 'system'
    setAppearance(appearance.value)
    seconds.value = data.seconds
    copies.value = data.copies
    if (raw !== JSON.stringify(data)) save()
  } catch {
    purge.hidden = false
    warning.textContent = 'Saved data is unavailable. You can still spin without saving.'
  }
}

function stopSaving() {
  remember.checked = false
  groups = []
  byId('groups').replaceChildren()
  if (records.open) records.close()
}

function eraseStorage() {
  stopSaving()
  try {
    localStorage.removeItem(storageKey)
    purge.hidden = true
    warning.textContent = ''
  } catch {
    purge.hidden = false
    warning.textContent = 'Could not delete the saved data. Clear this site’s data in your browser.'
  }
}

function save() {
  if (!remember.checked) return
  try {
    localStorage.setItem(storageKey, JSON.stringify({
      agreed: true, ...currentList(), seconds: Number(seconds.value), copies: Number(copies.value),
      appearance: appearance.value === 'system' ? undefined : appearance.value,
      editor: textMode ? 'text' : undefined,
      muted: muted || undefined,
      groups: groups.length ? groups : undefined,
      shortened: shortened || undefined
    }))
    purge.hidden = true
    warning.textContent = ''
  } catch {
    stopSaving()
    purge.hidden = false
    warning.textContent = 'Could not save changes. Older data may remain on this device.'
  }
}

function chooseStorage(enabled) {
  remember.checked = enabled
  if (enabled) save()
  else eraseStorage()
  byId('storage-status').textContent = warning.textContent
}

byId('settings').onclick = () => {
  byId('storage-status').textContent = warning.textContent
  preferences.showModal()
}
byId('allow').onclick = () => {
  chooseStorage(true)
  consent.close()
}
purge.onclick = eraseStorage
remember.onchange = () => chooseStorage(remember.checked)
window.addEventListener('storage', event => {
  if (event.key !== storageKey && event.key !== null) return
  if (!event.newValue) stopSaving()
  else if (remember.checked || consent.open) {
    consent.close()
    stopSaving()
    purge.hidden = false
    warning.textContent = 'Your list changed in another tab. Reload to see the saved version.'
  }
})

function showSoundState(audible) {
  sound.setAttribute('aria-pressed', String(audible))
  sound.title = audible ? 'Turn sound off' : 'Turn sound on'
}

function audioBlocked() {
  showSoundState(false)
  byId('status').textContent = 'Your browser blocked audio.'
}

sound.onclick = async () => {
  try {
    const audible = await toggleSound()
    muted = !audible
    showSoundState(audible)
    save()
    byId('status').textContent = ''
  } catch {
    audioBlocked()
  }
}

function controls() {
  const size = options().length
  go.classList.toggle('incomplete', size < 2)
  go.disabled = spinning || size === 1
  const busy = spinning || Boolean(hand)
  shuffle.disabled = busy || size < 2
  shuffle.classList.toggle('shuffled', shuffled)
  byId('clear').disabled = busy || !size
  byId('add').disabled = copies.disabled = seconds.disabled = byId('history').disabled = busy
  editorMode.disabled = advanced.disabled = busy
  rows.inert = busy
  byId('settings').disabled = busy
  go.title = size === 0 ? 'Enter the first option' : 'Spin the wheel'
  go.setAttribute('aria-label', spinning ? 'Spinning' : go.title)
  byId('count').textContent = '(' + size + ')'
}

function update() {
  clearSelection()
  const entries = options()
  if (removal && (removal.remaining.length !== entries.length ||
    entries.some((entry, i) => entry !== removal.remaining[i]))) dismissUndo()
  if (!entries.length) shuffled = false
  const counts = entries.map(entry => entry.count)
  if (!order.length || counts.length !== layout.length || counts.some((count, i) => count !== layout[i])) {
    layout = counts
    order = segments(counts, Number(copies.value), shuffled)
  }
  advanced.classList.toggle('weighted', counts.some(n => n > 1))
  if (!textMode) refreshRows()
  angle = 0
  rotate(0)
  draw(disc, entries, order)
  controls()
}

function countLimit(count) {
  const remaining = maxExtra - (order.length / Number(copies.value) - layout.length)
  return Math.min(maxCount, count + remaining)
}

function refreshRows() {
  const total = order.length / Number(copies.value)
  for (const [i, row] of Array.from(rows.children).entries()) {
    const name = values[i].text.trim()
    row.querySelector('textarea').setAttribute('aria-label', 'Option ' + (i + 1))
    row.querySelector('i').style.background = name ? values[i].color : 'transparent'
    const count = values[i].count
    const less = row.querySelector('.less')
    const more = row.querySelector('.more')
    less.disabled = !name || count === 1
    const maximum = countLimit(count)
    more.disabled = !name || count === maximum
    less.setAttribute('aria-label', 'Decrease count for ' + (name || 'option'))
    more.setAttribute('aria-label', 'Increase count for ' + (name || 'option'))
    const field = row.querySelector('.quantity')
    field.disabled = !name
    field.setAttribute('aria-label', 'Count for ' + (name || 'option'))
    field.setAttribute('aria-valuenow', count)
    field.setAttribute('aria-valuemax', maximum)
    if (field.value !== String(count)) field.value = count
    row.querySelector('.chance').textContent = name ? chance(count, total) : '—'
    row.querySelector('.remove-row').hidden = !name && values.length === 1
    row.querySelector('.remove-row').setAttribute('aria-label', 'Remove ' + (name || 'row ' + (i + 1)))
  }
}

function insertEmpty(i) {
  if (values[i]?.text !== '') {
    if (values.length >= maxRows) {
      limit.textContent = 'Maximum of ' + maxRows + ' rows. Remove one to add another.'
      return
    }
    const value = makeOption('')
    values.splice(i, 0, value)
    rows.insertBefore(makeRow(value), rows.children[i] || null)
    update()
  }
  rows.children[i].querySelector('textarea').focus()
}

function stopEditing() {
  done.hidden = true
  if (document.activeElement.matches('#rows textarea, #rows input, #done')) document.activeElement.blur()
  if (!textMode && values.length > 1 && values.some(row => !row.text.trim())) {
    values = options()
    if (!values.length) values.push(makeOption(''))
    showRows()
  }
}

done.onclick = stopEditing
rows.addEventListener('focusin', event => {
  if (event.target.matches('textarea, .quantity')) done.hidden = false
})
rows.addEventListener('focusout', () => {
  requestAnimationFrame(() => {
    if (document.activeElement.closest('#rows button')) done.hidden = true
    else if (!document.activeElement.closest('#rows textarea, #rows input, #done')) stopEditing()
  })
})

// An explicit edit starts a new group. Removing a winner only continues the round.
function editedGroup() {
  shortened = false
  if (removal) removal.shortened = false
}

function makeRow(value) {
  const row = byId('row').content.firstElementChild.cloneNode(true)
  const input = row.querySelector('textarea')
  input.value = value.text
  function advance() {
    if (!input.value.trim()) stopEditing()
    else insertEmpty(values.indexOf(value) + 1)
  }
  function backspace(event) {
    if (input.value !== '' || !event.cancelable) return
    event.preventDefault()
    const index = values.indexOf(value)
    if (index <= 0) return
    const previous = rows.children[index - 1].querySelector('textarea')
    previous.focus({ preventScroll: true })
    previous.setSelectionRange(previous.value.length, previous.value.length)
    values.splice(index, 1)
    row.remove()
    previous.scrollIntoView({ block: 'nearest' })
    update()
  }
  input.oninput = () => {
    if (input.value.includes('\n')) {
      input.value = value.text
      advance()
      return
    }
    if (input.value.length > maxLength) {
      input.value = value.text
      limit.textContent = 'Shorten the option to ' + maxLength + ' characters.'
      return
    }

    limit.textContent = ''
    if (value.text.trim() !== input.value.trim()) editedGroup()
    value.text = input.value
    if (!value.text.trim()) value.count = 1
    update()
    save()
  }
  input.onkeydown = event => {
    if (event.isComposing) return
    if (event.key === 'Backspace') return backspace(event)
    if (event.key === 'Escape') stopEditing()
    if (event.key !== 'Enter') return
    event.preventDefault()
    advance()
  }
  input.onbeforeinput = event => {
    if (!event.cancelable || event.isComposing) return
    if (event.inputType === 'deleteContentBackward') return backspace(event)
    if (event.inputType === 'insertLineBreak' || event.inputType === 'insertParagraph') {
      event.preventDefault()
      advance()
    }
  }
  input.onpaste = event => {
    const i = values.indexOf(value)
    const text = event.clipboardData?.getData('text')
    if (!text || !/[\r\n]/.test(text)) return
    event.preventDefault()
    const lines = optionLines(text)?.map(line => line.trim())
    if (!lines || values.length - 1 + lines.length > maxRows) {
      limit.textContent = 'List unchanged. Use up to 200 rows of 120 characters each.'
      return
    }
    if (!lines.length) return
    if (!options().length) nextColor = 0
    editedGroup()
    values.splice(i, 1, ...lines.map(makeOption))
    showRows(i + lines.length - 1)
    save()
  }
  const field = row.querySelector('.quantity')
  function setCount(count) {
    if (value.count === count) return
    dismissUndo()
    editedGroup()
    value.count = count
    update()
    save()
    byId('announcement').textContent = value.text + ', count ' + value.count + ', ' + row.querySelector('.chance').textContent
  }
  row.querySelector('.less').onclick = () => setCount(value.count - 1)
  row.querySelector('.more').onclick = () => setCount(value.count + 1)
  field.onfocus = field.onclick = () => field.select()
  field.oninput = () => {
    const maximum = countLimit(value.count)
    const count = parseCount(field.value, maximum)
    field.setAttribute('aria-invalid', String(count === null))
    limit.textContent = count === null && field.value ? 'Enter a whole number from 1 to ' + maximum + '.' : ''
    if (count !== null) setCount(count)
  }
  field.onblur = () => {
    field.value = value.count
    field.removeAttribute('aria-invalid')
    limit.textContent = ''
  }
  field.onkeydown = event => {
    if (event.isComposing) return
    if (event.key === 'Enter' || event.key === 'Escape') {
      event.preventDefault()
      stopEditing()
      return
    }
    const maximum = countLimit(value.count)
    const next = { ArrowUp: value.count + 1, ArrowDown: value.count - 1, Home: 1, End: maximum }[event.key]
    if (next === undefined) return
    event.preventDefault()
    field.removeAttribute('aria-invalid')
    limit.textContent = ''
    setCount(Math.max(1, Math.min(maximum, next)))
    field.value = value.count
    field.select()
  }
  row.querySelector('.remove-row').onclick = event => {
    if (selected === value) {
      removeChoice(event.currentTarget)
      return
    }

    const i = values.indexOf(value)
    if (value.text.trim()) editedGroup()
    values.splice(i, 1)
    if (!values.length) values.push(makeOption(''))
    const keyboard = row.querySelector('.remove-row').matches(':focus-visible')
    showRows()
    if (keyboard) rows.children[Math.min(i, values.length - 1)].querySelector('.remove-row').focus()
    save()
  }
  return row
}

let previousText = ''
let previousStart = 0
let previousEnd = 0
textField.onbeforeinput = () => {
  previousStart = textField.selectionStart
  previousEnd = textField.selectionEnd
}
textField.oninput = () => {
  // A multiline edit can dispatch more input events after a rejected change.
  if (textField.value === previousText) return
  const lines = optionLines(textField.value)
  if (!lines) {
    textField.value = previousText
    textField.setSelectionRange(previousStart, previousEnd)
    limit.textContent = 'List unchanged. Use up to 200 lines of 120 characters each.'
    return
  }
  previousText = textField.value
  limit.textContent = ''
  const current = options()
  if (!current.length) nextColor = 0
  if (lines.length !== current.length || lines.some((line, i) => line.trim() !== current[i].text.trim())) editedGroup()
  values = editLines(current, lines, makeOption)
  update()
  save()
}
textField.onkeydown = event => {
  if (!event.isComposing && event.key === 'Escape') stopEditing()
}

function renderEditor() {
  limit.textContent = ''
  byId('add').hidden = textMode
  rows.classList.toggle('advanced', !textMode && showCounts)
  advanced.setAttribute('aria-pressed', String(!textMode && showCounts))
  editorMode.title = textMode ? 'Switch to individual rows' : 'Switch to text editor'
  editorMode.setAttribute('aria-label', editorMode.title)
  editorMode.querySelector('use').setAttribute('href', textMode ? '#list-rows' : '#text-lines')
  if (textMode) {
    previousText = options().map(row => row.text).join('\n')
    textField.value = previousText
    rows.replaceChildren(textField)
  } else {
    rows.replaceChildren(...values.map(makeRow))
  }
}

function showRows(focusIndex) {
  const scroll = rows.scrollTop
  renderEditor()
  update()
  rows.scrollTop = scroll
  if (focusIndex !== undefined) {
    const input = textMode ? textField : rows.children[focusIndex].querySelector('textarea')
    input.focus()
  }
}

function switchEditor(text, counts) {
  stopEditing()
  textMode = text
  showCounts = counts
  renderEditor()
  if (!textMode) {
    refreshRows()
    if (selected) highlightRow(selected)
  }
  save()
}

editorMode.onclick = () => switchEditor(!textMode, showCounts)
advanced.onclick = () => switchEditor(false, textMode || !showCounts)

byId('add').onclick = () => {
  insertEmpty(values.at(-1).text.trim() ? values.length : values.length - 1)
}
byId('clear').onclick = () => byId('confirm').showModal()
byId('erase').onclick = () => {
  byId('confirm').close()
  replaceOptions({ rows: [] }, 0)
}

function replaceOptions(list, focusIndex) {
  dismissUndo()
  shortened = false
  shuffled = false
  order = []
  loadList(list)
  showRows(focusIndex)
  rows.scrollTop = textField.scrollTop = 0
  save()
}
function setOrderMode(mix) {
  dismissUndo()
  hideReset()
  shuffled = mix
  order = []
  update()
  byId('announcement').textContent = mix ? 'Segments shuffled' : 'Order reset'
}

let press
let suppressClick = false

function endPress() {
  clearTimeout(press?.timer)
  press = undefined
}

function hideReset() {
  if (!press && resetOrder.hidden) return
  if (press) suppressClick = true
  endPress()
  resetOrder.hidden = true
  shuffle.setAttribute('aria-expanded', 'false')
}

function revealReset() {
  endPress()
  suppressClick = true
  resetOrder.hidden = false
  shuffle.setAttribute('aria-expanded', 'true')
}

shuffle.onpointerdown = event => {
  if (shuffle.disabled || !event.isPrimary || event.button !== 0) return
  hideReset()
  suppressClick = false
  shuffle.setPointerCapture(event.pointerId)
  press = {
    id: event.pointerId, x: event.clientX, y: event.clientY,
    timer: setTimeout(revealReset, 500)
  }
}
shuffle.onpointermove = event => {
  if (press?.id !== event.pointerId) return
  if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 12) hideReset()
}
shuffle.onpointerup = event => {
  if (press?.id === event.pointerId) endPress()
}
shuffle.onpointercancel = hideReset
shuffle.onlostpointercapture = event => {
  if (press?.id === event.pointerId) hideReset()
}
shuffle.oncontextmenu = event => {
  event.preventDefault()
  if (!shuffle.disabled && event.pointerType !== 'touch') revealReset()
}
shuffle.onclick = event => {
  if (suppressClick && event.detail > 0) return
  setOrderMode(true)
}
shuffle.onkeydown = event => {
  if (event.key === 'ArrowDown' || event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
    event.preventDefault()
    revealReset()
    resetOrder.focus()
  }
}
resetOrder.onclick = () => {
  setOrderMode(false)
  shuffle.focus({ preventScroll: true })
}
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || (resetOrder.hidden && !press)) return
  hideReset()
  shuffle.focus({ preventScroll: true })
})
function dismissOutside(event) {
  if (!orderTools.contains(event.target)) hideReset()
}
document.addEventListener('pointerdown', dismissOutside)
document.addEventListener('focusin', dismissOutside)
window.addEventListener('blur', hideReset)

copies.onchange = () => {
  dismissUndo()
  order = []
  update()
  save()
}
seconds.onchange = save
appearance.onchange = () => {
  setAppearance(appearance.value)
  save()
  byId('storage-status').textContent = warning.textContent
}

function clearSelection() {
  for (const animation of selection.getAnimations()) animation.cancel()
  selection.hidden = true
  selected = undefined
  rows.querySelector('.selected')?.classList.remove('selected')
  byId('announcement').textContent = ''
}

function highlightRow(entry) {
  const row = rows.children[values.indexOf(entry)]
  row.style.setProperty('--choice', entry.color)
  row.classList.add('selected')
}

function finish(entry) {
  selected = entry
  const name = entry.text.trim()
  recent = [name, ...recent].slice(0, 50)
  if (remember.checked && !shortened) {
    groups = rememberGroup(groups, currentList())
    save()
  }
  spinning = false
  controls()
  if (!textMode) highlightRow(entry)
  selection.style.setProperty('--choice', entry.color)
  chosen.textContent = name
  byId('announcement').textContent = 'Selected · ' + name
  const long = name.length > 10
  selection.classList.toggle('long', long)
  selection.hidden = false
  chosen.classList.toggle('scrollable', long && chosen.scrollHeight > chosen.clientHeight + 1)
  if (!motion.matches) {
    selection.animate([
      { transform: 'scale(.82)', opacity: 0 },
      { transform: 'none', opacity: 1 }
    ], { duration: 420, easing: 'cubic-bezier(.18,.76,.22,1)' })
  }
}

function rotate(degrees) {
  disc.style.transform = 'rotate(' + degrees + 'deg)'
}

function stopReturn() {
  for (const animation of disc.getAnimations()) animation.cancel()
}

function turn(rotation, time) {
  if (!order.length) return
  if (!hand) {
    stopReturn()
    stopEditing()
    hand = { rotation: 0, time, hits: [] }
    go.classList.add('turning')
    controls()
    if (!motion.matches) startSound().catch(audioBlocked)
  }
  const pitch = 360 / pegCount
  const peg = degrees => Math.floor((angle + degrees) / pitch + 0.5)
  if (!motion.matches && peg(rotation) !== peg(hand.rotation)) {
    const speed = (rotation - hand.rotation) * 1000 / Math.max(12, time - hand.time)
    const strength = impactStrength(speed)
    playImpact(strength)
    hand.hits.push({ time: performance.now() / 1000, strength: Math.sign(speed) * strength })
    if (!hand.frame) flexPawl()
  }
  hand.time = time
  hand.rotation = rotation
  rotate(angle + rotation)
}

function flexPawl() {
  const now = performance.now() / 1000
  hand.hits = hand.hits.filter(hit => now - hit.time < 0.35)
  pawl.style.transform = 'rotate(' + deflection(hand.hits, now, 1) + 'deg)'
  hand.frame = hand.hits.length ? requestAnimationFrame(flexPawl) : undefined
}

function releaseHand() {
  cancelAnimationFrame(hand.frame)
  go.classList.remove('turning')
  hand = undefined
}

function cancelTurn() {
  if (!hand) return
  const rotation = hand.rotation
  releaseHand()
  pawl.style.transform = ''
  rotate(angle)
  if (!motion.matches) {
    const remainder = (rotation % 360 + 540) % 360 - 180
    disc.animate([{ transform: 'rotate(' + (angle + remainder) + 'deg)' },
      { transform: disc.style.transform }], { duration: 180, easing: 'ease-out' })
  }
  controls()
}

function spin(velocity) {
  if (go.disabled) return
  if (!order.length) {
    rows.querySelector('textarea').focus()
    return
  }
  stopReturn()
  dismissUndo()
  stopEditing()
  clearSelection()
  const startTime = performance.now()
  const previousHits = hand ? hand.hits.map(hit => ({ ...hit, time: hit.time - startTime / 1000 })) : []
  if (hand) {
    angle += hand.rotation
    releaseHand()
  }
  spinning = true
  controls()
  const index = randomIndex(order.length)
  const entry = options()[order[index]]
  const offset = (randomIndex(701) - 350) / 1000
  const direction = velocity === undefined ? 1 : Math.sign(velocity)
  const start = angle
  let duration = Number(seconds.value)
  let end, decay
  if (velocity === undefined) {
    end = stopAngle(start, index, order.length, duration, offset)
  } else {
    const arc = landingArc(start, index, order.length, offset, direction)
    const plan = handSpin(start, arc, velocity)
    end = plan.end
    duration = plan.seconds
    decay = plan.decay
  }
  const reduced = motion.matches
  const contacts = reduced ? [] : impacts(start, end, duration, decay)
  if (!reduced) startSound().catch(audioBlocked)
  let progress = 0
  function frame() {
    const elapsedFraction = (performance.now() - startTime) / (duration * 1000)
    progress = reduced ? 1 : advance(start, end, progress, elapsedFraction, decay)
    angle = angleAt(start, end, progress, decay)
    rotate(angle)
    if (!reduced) {
      const elapsed = progress * duration
      const remaining = duration - elapsed
      const swing = direction * deflection(contacts, elapsed, remaining)
        + deflection(previousHits, elapsed, remaining)
      pawl.style.transform = 'rotate(' + swing + 'deg)'
      playImpacts(contacts, elapsed)
    }
    if (progress < 1) requestAnimationFrame(frame)
    else finish(entry)
  }
  requestAnimationFrame(frame)
}

bindWheel(go, { spin, turn, cancel: cancelTurn })
// A touch tap can send a compatibility mousedown after pointerup focused the input.
go.onmousedown = event => {
  if (!order.length && event.button === 0) event.preventDefault()
}
document.addEventListener('click', event => {
  if (event.target.matches('body, header, main, .stage, .editor, .sheet, footer')) selection.hidden = true
})
byId('remove').onclick = event => removeChoice(event.currentTarget)

function positionUndo() {
  const view = window.visualViewport
  const inset = view ? Math.max(0, innerHeight - view.height - view.offsetTop) : 0
  snackbar.style.setProperty('--keyboard', inset + 'px')
}

function dismissUndo() {
  clearTimeout(undoTimer)
  removal = undefined
  snackbar.hidden = true
  byId('removed-name').textContent = ''
  window.visualViewport?.removeEventListener('resize', positionUndo)
  window.visualViewport?.removeEventListener('scroll', positionUndo)
}

function scheduleDismissal() {
  clearTimeout(undoTimer)
  if (removal && document.activeElement !== undo) undoTimer = setTimeout(dismissUndo, 10000)
}

undo.onfocus = () => clearTimeout(undoTimer)
undo.onblur = scheduleDismissal
snackbar.onpointerenter = event => {
  if (event.pointerType === 'mouse') clearTimeout(undoTimer)
}
snackbar.onpointerleave = scheduleDismissal

function removeChoice(button) {
  if (!selected) return
  const keyboard = button.matches(':focus-visible')
  // Keep surviving row objects so edits to them also survive Undo.
  const before = options()
  const name = selected.text.trim()
  const remaining = removeName(before, name)
  removal = { before, remaining, order, layout, angle, shuffled, shortened }
  shortened = true
  values = remaining.slice()
  if (values.length < 2) values.push(makeOption(''))
  showRows()
  save()
  byId('removed-name').textContent = name
  snackbar.hidden = false
  positionUndo()
  window.visualViewport?.addEventListener('resize', positionUndo)
  window.visualViewport?.addEventListener('scroll', positionUndo)
  byId('announcement').textContent = byId('removed').textContent
  if (keyboard) undo.focus({ preventScroll: true })
  scheduleDismissal()
}

undo.onclick = () => {
  if (!removal) return
  const keyboard = undo.matches(':focus-visible')
  const previous = removal
  dismissUndo()
  values = previous.before
  layout = previous.layout
  order = previous.order
  shuffled = previous.shuffled
  shortened = previous.shortened
  showRows()
  angle = previous.angle
  rotate(angle)
  save()
  byId('announcement').textContent = 'Removal undone'
  if (keyboard) go.focus({ preventScroll: true })
}

for (const button of document.querySelectorAll('.close')) {
  button.onclick = () => button.closest('dialog').close()
}
function showHistory(showGroups) {
  byId('show-spins').setAttribute('aria-pressed', String(!showGroups))
  byId('show-groups').setAttribute('aria-pressed', String(showGroups))
  byId('spins-panel').hidden = showGroups
  byId('groups-panel').hidden = !showGroups
}

function renderGroups() {
  const previews = groupPreviews(groups)
  const list = byId('groups')
  list.replaceChildren(...groups.map((group, i) => {
    const names = group.rows
    const row = byId('group-row').content.firstElementChild.cloneNode(true)
    const label = previews[i].join(', ') + (names.length > 2 ? '…' : '')
    const open = row.querySelector('.load-group')
    open.querySelector('bdi').textContent = label
    open.querySelector('span').textContent = names.length
    open.setAttribute('aria-label', 'Load group ' + (i + 1) + ': ' + label + ', ' + names.length + ' options')
    open.onclick = () => {
      records.close()
      replaceOptions(group)
      byId('announcement').textContent = 'Loaded ' + names.length + ' options'
    }
    const remove = row.querySelector('.delete-group')
    remove.setAttribute('aria-label', 'Delete group ' + (i + 1) + ': ' + label)
    remove.onclick = () => {
      groups.splice(i, 1)
      save()
      renderGroups()
      const next = list.children[Math.min(i, groups.length - 1)]
      const target = next ? next.querySelector('.delete-group') : byId('show-groups')
      target.focus()
    }
    return row
  }))
  byId('no-groups').hidden = Boolean(groups.length)
  byId('no-groups').textContent = remember.checked ? 'No recent groups.' : 'Saving is off.'
  byId('clear-groups').hidden = !groups.length
}

byId('show-spins').onclick = () => showHistory(false)
byId('show-groups').onclick = () => showHistory(true)
byId('history').onclick = () => {
  byId('recent').replaceChildren(...recent.map(name => {
    const item = document.createElement('li')
    item.textContent = name
    return item
  }))
  byId('empty').hidden = Boolean(recent.length)
  byId('forget').hidden = !recent.length
  renderGroups()
  showHistory(!recent.length && groups.length > 0)
  records.showModal()
  byId('recent').scrollTop = byId('groups').scrollTop = 0
}
byId('forget').onclick = () => {
  recent = []
  byId('recent').replaceChildren()
  records.close()
}
byId('clear-groups').onclick = () => {
  groups = []
  save()
  renderGroups()
  byId('show-groups').focus()
}
restore()
showRows()
go.classList.add('ready')
