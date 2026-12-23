import { repetitions, segments,
  chance, parseCount, maxCount, maxExtra, removeName, optionLines, editLines, rememberGroup, groupPreviews, storageKey, sessionFrom, sameList, maxLength, maxRows } from './wheel.js'
import { bindResetAction } from './gestures.js'
import { mountTools } from './tools.js'
import { mountSpinner } from './spinner.js'
import { setAppearance } from './appearance.js'
import { color } from './disc.js'

const byId = id => document.getElementById(id)
const rows = byId('rows')
const ideas = byId('ideas')
const advanced = byId('advanced')
const editorMode = byId('editor-mode')
const textField = byId('text-editor').content.firstElementChild.cloneNode(true)
const go = byId('go')
const copies = byId('copies')
const shuffle = byId('shuffle')
const seconds = byId('seconds')
const remember = byId('remember')
const warning = byId('warning')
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
let values = ideas ? Array.from(ideas.children, item => makeOption(item.textContent)) : [makeOption('')]
let pendingLayout
let groups = []
let shortened = false
let muted = false
let order = []
let shuffled = false
let selected
let removal
let undoTimer

for (const n of repetitions) copies.add(new Option(n + '×', n))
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

function applyPreferences(data) {
  muted = data.muted ?? false
  spinner.setMuted(muted)
  appearance.value = data.appearance ?? 'system'
  setAppearance(appearance.value)
  seconds.value = data.seconds
}

function restore() {
  try {
    const raw = localStorage.getItem(storageKey)
    const data = sessionFrom(raw)
    if (data === null) {
      consent.hidden = location.hash === '#wheel'
      return
    }
    remember.checked = true
    if (!ideas) {
      loadList(data)
      shortened = data.shortened ?? false
    }
    textMode = data.editor === 'text'
    copies.value = data.copies
    groups = data.groups ?? []
    applyPreferences(data)
    if (raw !== JSON.stringify(data)) save({})
  } catch {
    purge.hidden = false
    warning.textContent = 'Saved data is unavailable. You can still spin without saving.'
  }
}

function stopSaving() {
  remember.checked = false
  pendingLayout = undefined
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

// Each editor changes only the fields it owns. Re-read before writing so a
// preference change cannot roll back a group or a list saved in another tab.
function save({ updateGroups, ...changes }) {
  if (!remember.checked) return
  try {
    const saved = sessionFrom(localStorage.getItem(storageKey))
    if (!saved && !changes.agreed) {
      stopSaving()
      return
    }
    if (saved && changes.agreed) {
      stopSaving()
      warning.textContent = 'A saved list already exists. Reload before enabling saving.'
      return
    }
    const data = { ...saved, ...changes }
    if (updateGroups) {
      groups = updateGroups(saved.groups ?? [])
      data.groups = groups.length ? groups : undefined
    }
    localStorage.setItem(storageKey, JSON.stringify(data))
    purge.hidden = true
    warning.textContent = ''
  } catch {
    stopSaving()
    purge.hidden = false
    warning.textContent = 'Could not save changes. Older data may remain on this device.'
  }
}

function saveList() {
  if (ideas || !remember.checked) return
  const { rows, counts } = currentList()
  save({ rows, counts, shortened: shortened || undefined })
}

function chooseStorage(enabled) {
  consent.hidden = true
  remember.checked = enabled
  if (enabled) {
    save({
      agreed: true, ...(ideas ? { rows: [] } : currentList()),
      seconds: Number(seconds.value), copies: Number(copies.value),
      appearance: appearance.value === 'system' ? undefined : appearance.value,
      editor: textMode ? 'text' : undefined,
      muted: muted || undefined,
      shortened: !ideas && shortened ? true : undefined
    })
  } else eraseStorage()
  byId('storage-status').textContent = warning.textContent
}

byId('settings').onclick = () => {
  byId('storage-status').textContent = warning.textContent
  preferences.showModal()
}
byId('allow').onclick = () => chooseStorage(true)
byId('decline').onclick = () => { consent.hidden = true }
consent.onkeydown = event => {
  if (event.key === 'Escape') consent.hidden = true
}
purge.onclick = eraseStorage
remember.onchange = () => chooseStorage(remember.checked)
window.addEventListener('storage', event => {
  if (event.key !== storageKey && event.key !== null) return
  if (event.newValue === null) {
    stopSaving()
    return
  }
  try {
    const data = sessionFrom(event.newValue)
    const previous = sessionFrom(event.oldValue)
    // Only competing edits to the main list need a reload. Never replace
    // the activity draft or stop saving just because a new group arrived.
    if (!ideas && previous && !sameList(previous, data)) {
      stopSaving()
      warning.textContent = 'Your list changed in another tab. Reload to see the saved version.'
      return
    }
    if (!remember.checked && previous) return
    consent.hidden = true
    remember.checked = true
    groups = data.groups ?? []
    if (records.open) renderGroups()
    applyPreferences(data)
    if (previous?.editor !== data.editor || previous?.copies !== data.copies) {
      pendingLayout = data
      syncLayout()
    }
  } catch {
    stopSaving()
    purge.hidden = false
    warning.textContent = 'Saved data is unavailable. You can still spin without saving.'
  }
})

// A remote layout change must not interrupt a gesture, a draw or text input.
function syncLayout(startingSpin = false) {
  if (!pendingLayout || rows.inert || !done.hidden) return
  const data = pendingLayout
  const copiesChanged = Number(copies.value) !== data.copies
  // Redrawing for a new copy count would hide the result or invalidate Undo.
  if (copiesChanged && !startingSpin && (removal || !byId('selection').hidden)) return
  pendingLayout = undefined
  if (copiesChanged) {
    copies.value = data.copies
    dismissUndo()
    order = []
    update()
  }
  if (textMode !== (data.editor === 'text')) setEditor(data.editor === 'text')
}

const spinner = mountSpinner({
  tapDuration: () => Number(seconds.value),
  onBusyChange: controls,
  onResult: finish,
  onTurn() {
    stopEditing()
    syncLayout(true)
  },
  onEmpty: () => rows.querySelector('textarea').focus(),
  onStart() {
    dismissUndo()
    stopEditing()
    syncLayout(true)
    clearSelection()
  },
  onSoundChange(audible) {
    muted = !audible
    save({ muted: muted || undefined })
  }
})

function controls(busy) {
  const size = options().length
  shuffle.disabled = busy || size < 2
  shuffle.classList.toggle('shuffled', shuffled)
  byId('clear').disabled = busy || !size
  byId('add').disabled = copies.disabled = seconds.disabled = byId('history').disabled = busy
  editorMode.disabled = advanced.disabled = busy
  rows.inert = busy
  if (!busy && pendingLayout) queueMicrotask(syncLayout)
  byId('settings').disabled = busy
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
  spinner.render(entries, order)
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
  if (pendingLayout) queueMicrotask(syncLayout)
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
    saveList()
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
    saveList()
  }
  const field = row.querySelector('.quantity')
  function setCount(count) {
    if (value.count === count) return
    dismissUndo()
    editedGroup()
    value.count = count
    update()
    saveList()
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
    saveList()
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
  saveList()
}
textField.onkeydown = event => {
  if (!event.isComposing && event.key === 'Escape') stopEditing()
}

function displayCounts() {
  rows.classList.toggle('advanced', !textMode && showCounts)
  advanced.setAttribute('aria-pressed', String(!textMode && showCounts))
}

function renderEditor() {
  limit.textContent = ''
  byId('add').hidden = textMode
  displayCounts()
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
  showCounts = counts
  if (text === textMode) {
    displayCounts()
    return
  }
  setEditor(text)
  if (pendingLayout) pendingLayout.editor = textMode ? 'text' : undefined
  save({ editor: textMode ? 'text' : undefined })
}

function setEditor(text) {
  textMode = text
  renderEditor()
  if (!textMode) {
    refreshRows()
    if (selected) highlightRow(selected)
  }
}

editorMode.onclick = () => switchEditor(!textMode, showCounts)
bindResetAction(advanced, byId('reset-counts'), () => switchEditor(false, textMode || !showCounts), resetCounts)

function resetCounts() {
  if (values.some(row => row.count !== 1)) {
    dismissUndo()
    editedGroup()
    for (const row of values) row.count = 1
    update()
    saveList()
  }
  byId('announcement').textContent = 'All counts reset to 1'
}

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
  saveList()
}
function setOrderMode(mix) {
  dismissUndo()
  shuffled = mix
  order = []
  update()
  byId('announcement').textContent = mix ? 'Segments shuffled' : 'Order reset'
}

bindResetAction(shuffle, byId('reset-order'), () => setOrderMode(true), () => setOrderMode(false))

copies.onchange = () => {
  if (pendingLayout) pendingLayout.copies = Number(copies.value)
  dismissUndo()
  order = []
  update()
  save({ copies: Number(copies.value) })
}
seconds.onchange = () => save({ seconds: Number(seconds.value) })
appearance.onchange = () => {
  setAppearance(appearance.value)
  save({ appearance: appearance.value === 'system' ? undefined : appearance.value })
  byId('storage-status').textContent = warning.textContent
}

function clearSelection() {
  selected = undefined
  rows.querySelector('.selected')?.classList.remove('selected')
}

function highlightRow(entry) {
  const row = rows.children[values.indexOf(entry)]
  row.style.setProperty('--choice', entry.color)
  row.classList.add('selected')
}

function finish(entry) {
  selected = entry
  const name = entry.text.trim()
  recordSpin(name)
  if (remember.checked && !shortened) {
    save({ updateGroups: previous => rememberGroup(previous, currentList()) })
  }
  if (!textMode) highlightRow(entry)
}

byId('remove').onclick = event => removeChoice(event.currentTarget)

function positionUndo() {
  const view = window.visualViewport
  const inset = view ? Math.max(0, innerHeight - view.height - view.offsetTop) : 0
  snackbar.style.setProperty('--keyboard', inset + 'px')
}

function dismissUndo() {
  clearTimeout(undoTimer)
  removal = undefined
  if (pendingLayout) queueMicrotask(syncLayout)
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
  removal = { before, remaining, order, layout, angle: spinner.angle, shuffled, shortened }
  shortened = true
  values = remaining.slice()
  if (values.length < 2) values.push(makeOption(''))
  showRows()
  saveList()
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
  spinner.restoreAngle(previous.angle)
  saveList()
  byId('announcement').textContent = 'Removal undone'
  if (keyboard) go.focus({ preventScroll: true })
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
      save({ updateGroups: previous => previous.filter(item => !sameList(item, group)) })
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
const recordSpin = mountTools(spins => {
  renderGroups()
  showHistory(!spins && groups.length > 0)
  byId('groups').scrollTop = 0
})
byId('clear-groups').onclick = () => {
  save({ updateGroups: () => [] })
  renderGroups()
  byId('show-groups').focus()
}
restore()
if (location.hash === '#wheel') window.history.replaceState(null, '', location.pathname + location.search)
showRows()
