import { durations, repetitions, segments, stopAngle, angleAt, randomIndex,
  removeName, sessionFrom, maxLength, maxRows } from './wheel.js'
import { impacts, deflection } from './mechanics.js'
import { toggleSound, startSound, playImpacts } from './sound.js'
import { draw, color } from './disc.js'

const byId = id => document.getElementById(id)
const rows = byId('rows')
const disc = byId('disc')
const go = byId('go')
const copies = byId('copies')
const seconds = byId('seconds')
const remember = byId('remember')
const warning = byId('warning')
const selection = byId('selection')
const chosen = byId('chosen')
const sound = byId('sound')
const pawl = byId('pawl')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const records = byId('records')
const storageKey = 'wheel-of-misery:v1'
const purge = byId('purge')
const limit = byId('limit')
const done = byId('done')
const preferences = byId('preferences')
let nextColor = 0
let values = [makeOption('')]
let recent = []
let angle = 0
let order = []
let spinning = false
let selected
let settleTimer

for (const n of durations) seconds.add(new Option(n + ' s', n))
for (const n of repetitions) copies.add(new Option(n + '×', n))
seconds.value = '5'
copies.value = '1'
remember.checked = false

function makeOption(text) {
  return { text, color: color(nextColor++) }
}

function options() {
  return values.filter(row => row.text.trim())
}

function restore() {
  try {
    const data = sessionFrom(localStorage.getItem(storageKey))
    if (data === null) return
    remember.checked = true

    nextColor = 0
    values = (data.rows.length ? data.rows : ['']).map(makeOption)
    recent = data.recent
    seconds.value = data.seconds
    copies.value = data.copies
  } catch {
    purge.hidden = false
    warning.textContent = 'Saved data is unavailable. You can still spin without saving.'
  }
}

function eraseStorage() {
  remember.checked = false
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
      agreed: true, rows: options().map(row => row.text.trim()), recent, seconds: Number(seconds.value), copies: Number(copies.value)
    }))
    purge.hidden = true
    warning.textContent = ''
  } catch {
    remember.checked = false
    purge.hidden = false
    warning.textContent = 'Could not save changes. You can delete any previously saved data below.'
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
purge.onclick = eraseStorage
remember.onchange = () => chooseStorage(remember.checked)
window.addEventListener('storage', event => {
  if (event.key !== storageKey && event.key !== null) return
  if (!event.newValue) remember.checked = false
  else if (remember.checked) {
    remember.checked = false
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
    showSoundState(await toggleSound())
    byId('status').textContent = ''
  } catch {
    audioBlocked()
  }
}

function controls() {
  const size = options().length
  go.classList.toggle('incomplete', size < 2)
  go.disabled = spinning || size < 2
  byId('shuffle').disabled = spinning || size < 2
  byId('clear').disabled = spinning || !size
  byId('add').disabled = copies.disabled = seconds.disabled = byId('history').disabled = spinning
  rows.inert = spinning
  byId('settings').disabled = spinning
  go.setAttribute('aria-label', spinning ? 'Spinning' : 'Spin the wheel')
  byId('count').textContent = '(' + size + ')'
}

function update(mix = false) {
  clearSelection()
  const entries = options()
  if (mix || order.length !== entries.length * Number(copies.value)) {
    order = segments(entries.length, Number(copies.value), mix || Number(copies.value) > 1)
  }
  for (const [i, row] of Array.from(rows.children).entries()) {
    const name = values[i].text.trim()
    row.querySelector('textarea').setAttribute('aria-label', 'Option ' + (i + 1))
    row.querySelector('i').style.background = name ? values[i].color : 'transparent'
    row.querySelector('button').hidden = !name && values.length === 1
    row.querySelector('button').setAttribute('aria-label', 'Remove ' + (name || 'row ' + (i + 1)))
  }
  angle = 0
  disc.style.transform = 'rotate(0deg)'
  draw(disc, entries, order)
  controls()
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
  if (document.activeElement.closest('#rows, #done')) document.activeElement.blur()
  if (values.length > 1 && values.some(row => !row.text.trim())) {
    values = options()
    if (!values.length) values.push(makeOption(''))
    showRows()
  }
}

done.onclick = stopEditing
rows.addEventListener('focusin', event => {
  if (event.target.matches('textarea')) done.hidden = false
})
rows.addEventListener('focusout', () => {
  requestAnimationFrame(() => {
    if (!document.activeElement.closest('#rows textarea, #done')) stopEditing()
  })
})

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
    value.text = input.value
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
    if (text.length > maxRows * (maxLength + 2)) {
      limit.textContent = 'Paste up to 200 rows of 120 characters each.'
      return
    }
    const lines = text.split(/[\r\n]+/).map(line => line.trim()).filter(Boolean)
    if (!lines.length) return
    if (values.length - 1 + lines.length > maxRows || lines.some(line => line.length > maxLength)) {
      limit.textContent = 'List unchanged. Use up to 200 rows of 120 characters each.'
      return
    }
    if (!options().length) nextColor = 0
    values.splice(i, 1, ...lines.map(makeOption))
    showRows(i + lines.length - 1)
    save()
  }
  row.querySelector('button').onclick = () => {
    if (selected === value) {
      removeChoice()
      return
    }

    const i = values.indexOf(value)
    values.splice(i, 1)
    if (!values.length) values.push(makeOption(''))
    const keyboard = row.querySelector('button').matches(':focus-visible')
    showRows()
    if (keyboard) rows.children[Math.min(i, values.length - 1)].querySelector('button').focus()
    save()
  }
  return row
}

function showRows(focusIndex) {
  limit.textContent = ''
  const scroll = rows.scrollTop
  rows.replaceChildren(...values.map(makeRow))
  update()
  rows.scrollTop = scroll
  if (focusIndex !== undefined) rows.children[focusIndex].querySelector('textarea').focus()
}

byId('add').onclick = () => {
  insertEmpty(values.at(-1).text.trim() ? values.length : values.length - 1)
}
byId('clear').onclick = () => byId('confirm').showModal()
byId('erase').onclick = () => {
  byId('confirm').close()
  nextColor = 0
  values = [makeOption('')]

  showRows(0)
  save()
}
byId('shuffle').onclick = () => update(true)
copies.onchange = () => {
  update()
  save()
}
seconds.onchange = save

function clearSelection() {
  clearTimeout(settleTimer)
  for (const animation of selection.getAnimations()) animation.cancel()
  selection.hidden = true
  selected = undefined
  rows.querySelector('.selected')?.classList.remove('selected')
  byId('announcement').textContent = ''
}

function settle(row) {
  const target = row.getBoundingClientRect()
  const list = rows.getBoundingClientRect()
  const from = selection.getBoundingClientRect()
  const visible = target.top >= Math.max(0, list.top) && target.bottom <= Math.min(innerHeight, list.bottom)
  row.classList.add('selected')
  if (!visible || selection.contains(document.activeElement)) {
    selection.classList.add('docked')
    const to = selection.getBoundingClientRect()
    if (!motion.matches) selection.animate([
      { transform: 'translateY(' + (from.top - to.top) + 'px) scale(' + from.width / to.width + ')' },
      { transform: 'none' }
    ], { duration: 330, easing: 'ease-out' })
    return
  }
  if (motion.matches) {
    selection.hidden = true
    return
  }
  const dx = target.left + target.width / 2 - from.left - from.width / 2
  const dy = target.top + target.height / 2 - from.top - from.height / 2
  const travel = selection.animate([
    { transform: 'none', opacity: 1 },
    { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + target.height / from.height + ')', opacity: 0 }
  ], { duration: 440, easing: 'cubic-bezier(.45,0,.2,1)' })
  travel.onfinish = () => { selection.hidden = true }
}

function finish(entry) {
  selected = entry
  const name = entry.text.trim()
  recent = [name, ...recent].slice(0, 5)
  save()
  spinning = false
  controls()
  const row = rows.children[values.indexOf(entry)]
  row.style.setProperty('--choice', entry.color)
  selection.style.setProperty('--choice', entry.color)
  chosen.textContent = name
  byId('announcement').textContent = 'Selected · ' + name
  selection.classList.remove('docked')
  selection.classList.toggle('long', name.length > 10)
  selection.hidden = false
  if (!motion.matches) {
    selection.animate([
      { transform: 'translateY(-' + disc.offsetHeight * 0.29 + 'px) scale(.35)', opacity: 0 },
      { transform: 'none', opacity: 1 }
    ], { duration: 420, easing: 'cubic-bezier(.18,.76,.22,1)' })
  }
  settleTimer = setTimeout(() => settle(row), 1750)
}

function spin() {
  if (spinning || options().length < 2) return
  stopEditing()
  clearSelection()
  const startTime = performance.now()
  spinning = true
  controls()
  const index = randomIndex(order.length)
  const entries = options()
  const entry = entries[order[index]]
  const duration = Number(seconds.value)
  const offset = (randomIndex(701) - 350) / 1000
  const end = stopAngle(angle, index, order.length, duration, offset)
  const reduced = motion.matches
  const contacts = impacts(angle, end, duration)
  if (!reduced) startSound().catch(audioBlocked)
  const start = angle
  // At peak velocity, even a stalled frame must advance less than a half turn.
  const maxStep = 90 / (2 * (end - start))
  let progress = 0
  function frame() {
    const elapsedFraction = (performance.now() - startTime) / (duration * 1000)
    progress = reduced ? 1 : Math.min(1, elapsedFraction, progress + maxStep)
    angle = angleAt(start, end, progress)
    disc.style.transform = 'rotate(' + angle + 'deg)'
    if (!reduced) {
      const elapsed = progress * duration
      pawl.style.transform = 'rotate(' + deflection(contacts, elapsed, duration - elapsed) + 'deg)'
      playImpacts(contacts, elapsed)
    }
    if (progress < 1) requestAnimationFrame(frame)
    else finish(entry)
  }
  requestAnimationFrame(frame)
}

go.onclick = spin
byId('remove').onclick = removeChoice
function removeChoice() {
  if (!selected) return

  values = removeName(values, selected.text.trim())
  if (options().length < 2) {
    values = options()
    values.push(makeOption(''))
    showRows(values.length - 1)
  } else {
    showRows()
    go.focus({ preventScroll: true })
  }
  save()
}
for (const button of document.querySelectorAll('.close')) {
  button.onclick = () => button.closest('dialog').close()
}
byId('history').onclick = () => {
  byId('recent').replaceChildren(...recent.map(name => {
    const item = document.createElement('li')
    item.textContent = name
    return item
  }))
  byId('empty').hidden = Boolean(recent.length)
  byId('forget').hidden = !recent.length
  records.showModal()
}
byId('forget').onclick = () => {
  recent = []
  save()
  records.close()
}
restore()
showRows()
go.classList.add('ready')
