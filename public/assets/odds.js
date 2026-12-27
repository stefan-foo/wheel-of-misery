import { chance, chanceAtLeastOnce, maxRows, maxExtra, repetitions } from './wheel.js'

const calculator = document.getElementById('calculator')
const matches = document.getElementById('matches')
const slices = document.getElementById('slices')
const spins = document.getElementById('spins')
const result = calculator.querySelector('output')
const error = document.getElementById('odds-error')
const maxSlices = (maxRows + maxExtra) * Math.max(...repetitions)
matches.max = slices.max = String(maxSlices)

function updateOdds() {
  const count = matches.valueAsNumber
  const total = slices.valueAsNumber
  const draws = spins.valueAsNumber
  for (const field of [matches, slices, spins]) field.removeAttribute('aria-invalid')
  const invalid = [matches, slices, spins].find(field =>
    !field.validity.valid || !Number.isSafeInteger(field.valueAsNumber))
  if (invalid || count > total) {
    result.hidden = true
    const field = invalid || matches
    field.setAttribute('aria-invalid', 'true')
    if (!invalid) error.textContent = 'Your slices can’t exceed the total number of slices.'
    else if (field === spins) error.textContent = 'Enter a positive whole number of spins.'
    else error.textContent = 'Enter a whole number from 1 to ' + maxSlices + ' for each slice count.'
    return
  }

  const single = count / total
  const any = chanceAtLeastOnce(count, total, draws)
  error.textContent = ''
  result.hidden = false
  document.getElementById('one-arc').setAttribute('stroke-dasharray', single + ' 1')
  document.getElementById('many-arc').setAttribute('stroke-dasharray', any + ' 1')
  document.getElementById('many-label').textContent = 'At least once in ' + draws + (draws === 1 ? ' spin' : ' spins')
  // Even when rounding hides a tiny chance of missing, a hit isn't guaranteed.
  const format = (numerator, denominator) => {
    const label = chance(numerator, denominator)
    return label === '100%' && count < total ? '>99.9%' : label
  }
  const one = format(count, total)
  document.getElementById('one-result').textContent = one
  document.getElementById('many-result').textContent = draws === 1 ? one : format(any, 1)
}

calculator.addEventListener('input', updateOdds)
updateOdds()
calculator.hidden = false
