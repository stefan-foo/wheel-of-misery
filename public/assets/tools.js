import { defaultDuration, durations } from './wheel.js'

const byId = id => document.getElementById(id)

export function mountTools(onHistoryOpen) {
  const seconds = byId('seconds')
  const records = byId('records')
  for (const n of durations) seconds.add(new Option(n + ' s', n))
  seconds.value = defaultDuration
  let recent = []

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
    onHistoryOpen?.(recent.length)
    records.showModal()
    byId('recent').scrollTop = 0
  }
  byId('forget').onclick = () => {
    recent = []
    byId('recent').replaceChildren()
    records.close()
  }

  return name => {
    recent = [name, ...recent].slice(0, 50)
  }
}
