import { setAppearance } from './appearance.js'
import { color } from './disc.js'
import { mountSpinner } from './spinner.js'
import { mountTools } from './tools.js'
import { segments } from './wheel.js'

const byId = id => document.getElementById(id)
const recordSpin = mountTools()
const answers = [...byId('rows').children].map(row => {
  const slice = color(Number(row.dataset.color))
  row.style.setProperty('--choice', slice)
  return { row, text: row.querySelector('span').textContent, color: slice }
})

byId('settings').onclick = () => byId('preferences').showModal()
byId('appearance').onchange = event => setAppearance(event.target.value)

const spinner = mountSpinner({
  tapDuration: () => Number(byId('seconds').value),
  onBusyChange(busy) {
    byId('history').disabled = byId('settings').disabled = busy
  },
  onStart() {
    for (const answer of answers) answer.row.classList.remove('selected')
  },
  onResult(answer) {
    answer.row.classList.add('selected')
    recordSpin(answer.text)
  }
})

const copies = Number(document.querySelector('.copies data').value)
spinner.render(answers, segments(answers.map(() => 1), copies))
