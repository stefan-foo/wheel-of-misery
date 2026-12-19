import { advance, angleAt, pegCount, impacts, deflection, strike } from '../public/assets/mechanics.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultDuration, durations, repetitions, fieldAt, stopAngle, segments, removeName, optionLines, editLines, randomIndex, validSession, sessionFrom } from '../public/assets/wheel.js'

test('svaka neprazna linija je zasebna opcija, uključujući ponovljene', () => {
  assert.deepEqual(optionLines('A\r\n \t\r\nB\n\nA\rC\n'), ['A', 'B', 'A', 'C'])
  assert.deepEqual(optionLines('\n\t  '), [])
  assert.equal(optionLines('X'.repeat(121)), null)
  assert.equal(optionLines('A\n'.repeat(201)), null)
  assert.equal(optionLines(('a'.repeat(120) + '\r\n').repeat(200)).length, 200)
})

test('izmena redova čuva identitet ostalih opcija za boje i poništavanje brisanja', () => {
  const create = text => ({ text })
  const [a, b] = ['A', 'B'].map(create)
  const expanded = editLines([a, b], ['A', 'A', 'B'], create)
  assert.equal(expanded[0], a)
  assert.notEqual(expanded[1], a)
  assert.equal(expanded[2], b)
  const reduced = editLines(expanded, ['B'], create)
  assert.equal(reduced[0], b)
  assert.equal(editLines(reduced, ['Bee'], create)[0], b)
  assert.equal(b.text, 'Bee')
  assert.deepEqual(editLines(reduced, [], create), [{ text: '' }])
})

test('sačuvani prikaz podržava stare liste i tekstualni unos bez istorije', () => {
  const rows = { agreed: true, rows: ['A', 'A'], seconds: 8, copies: 2 }
  const text = { ...rows, editor: 'text', appearance: 'dark' }
  for (const data of [rows, text, { ...text, rows: [] }]) {
    assert.deepEqual(sessionFrom(JSON.stringify({ ...data, recent: ['A'] })), data)
  }
  assert.equal(validSession({ ...text, agreed: false }), false)
  assert.equal(validSession({ ...text, editor: 1 }), false)
})

test('izbor odbacuje višak pre deljenja sa ostatkom', t => {
  const samples = [4294967295, 4]
  t.mock.method(crypto, 'getRandomValues', buffer => { buffer[0] = samples.shift() })
  assert.equal(randomIndex(3), 1)
  assert.equal(samples.length, 0)
  assert.throws(() => randomIndex(0), RangeError)
})

test('kopije ponavljaju celu listu redom bez nasumičnog izbora', t => {
  t.mock.method(crypto, 'getRandomValues', () => assert.fail('Neočekivano mešanje'))
  assert.deepEqual(segments(3, 2), [0, 1, 2, 0, 1, 2])
  for (const size of [0, 1, 2, 6, 77, 200]) {
    const list = Array.from({ length: size }, (_, i) => i)
    for (const copies of repetitions) {
      assert.deepEqual(segments(size, copies), Array(copies).fill(list).flat())
    }
  }
})

test('izričito mešanje obuhvata sva polja ponovljene liste', t => {
  const samples = [1, 2, 0, 2, 0]
  t.mock.method(crypto, 'getRandomValues', buffer => { buffer[0] = samples.shift() })
  const order = segments(3, 2, true)
  assert.deepEqual(order, [2, 0, 1, 0, 2, 1])
  assert.equal(samples.length, 0)
  assert.deepEqual(segments(3, 2), [0, 1, 2, 0, 1, 2])
})

test('pokazivač ostaje iznad izabranog polja i pri uzastopnim izvlačenjima', () => {
  let start = 0
  for (const size of [2, 6, 10, 31, 500]) {
    for (let index = 0; index < size; index++) {
      for (const offset of [-0.35, 0, 0.35]) {
        const end = stopAngle(start, index, size, 5, offset)
        const atPointer = ((-end % 360 + 360) % 360) * size / 360
        assert.equal(Math.floor(atPointer), index)
        assert.equal(fieldAt(end, size), index)
        assert.equal(angleAt(start, end, 0), start)
        assert.equal(angleAt(start, end, 1), end)
        assert.equal(angleAt(start, end, 1.1), end)
        let previous = Infinity
        for (let frame = 1; frame <= 100; frame++) {
          const step = angleAt(start, end, frame / 100) - angleAt(start, end, (frame - 1) / 100)
          assert.ok(step > 0 && step < previous)
          previous = step
        }
        start = end % 360
      }
    }
  }
})

test('uklanja sve kopije imena, čuva druga imena', () => {
  const rows = [' Živa', 'Ziva', 'ŽIVA', ''].map(text => ({ text }))
  assert.deepEqual(removeName(rows, 'Živa'), [rows[1], rows[3]])
})

test('poništavanje čuva raspored i izmene preostalih redova', () => {
  const before = ['A', 'B', 'a', 'C'].map(text => ({ text }))
  const remaining = removeName(before, 'A')
  assert.equal(remaining.length, 2)
  assert.equal(remaining[0], before[1])
  assert.equal(remaining[1], before[3])
  remaining[0].text = 'Edited'
  assert.deepEqual(before.map(row => row.text), ['A', 'Edited', 'a', 'C'])
})

test('pamćenje zahteva pristanak i celovite podatke', () => {
  const data = { agreed: true, rows: [], seconds: 5, copies: 5 }
  assert.ok(validSession(data))
  assert.ok(!validSession(null))
  assert.ok(!validSession({}))
  for (const bad of [
    { agreed: false }, { rows: [null] }, { copies: 0 }, { seconds: '5' },
    { rows: Array(201).fill('A') }, { rows: ['X'.repeat(121)] }, { rows: [' '] }
  ]) {
    assert.ok(!validSession({ ...data, ...bad }))
  }
})

test('svaki udarac odgovara prolasku jednog klina, bez skoka na kraju', () => {
  for (const count of [2, 6, 80, 2000]) {
    for (const seconds of durations) {
      const start = -180 / count
      const end = stopAngle(start, count - 1, count, seconds, 0.12)
      const contacts = impacts(start, end, seconds)
      const times = contacts.map(contact => contact.time)
      const pitch = 360 / pegCount
      assert.equal(times.length, Math.floor(end / pitch + 0.5) - Math.floor(start / pitch + 0.5))
      for (const t of times) {
        const index = angleAt(start, end, t / seconds) / pitch - 0.5
        assert.ok(Math.abs(index - Math.round(index)) < 1e-9)
      }
      assert.ok(times.at(-1) - times.at(-2) > times[1] - times[0])
      assert.equal(Math.abs(deflection(contacts, seconds, 0)), 0)
    }
  }
  assert.ok(deflection([{ time: 0, strength: 1 }], 0.02, 1) < -20)
  assert.ok(deflection([{ time: 0, strength: 1 }], 0.06, 1) > 0)
  assert.equal(Math.abs(deflection([{ time: 0, strength: 1 }], 0.4, 1)), 0)
})

test('zvuk udarca je kratak, čujan i stišava se', () => {
  const amplitudes = strike(48000).map(Math.abs)
  assert.equal(amplitudes.length, 2016)
  assert.ok(Math.max(...amplitudes) > 0.3)
  assert.ok(Math.max(...amplitudes) < 1)
  assert.ok(Math.max(...amplitudes.slice(-100)) < 0.002)
})
test('prva poseta nema stanje, prazna i popunjena lista se učitavaju bez primera', () => {
  assert.equal(sessionFrom(null), null)
  for (const rows of [[], ['Pica', 'Supa']]) {
    const data = { agreed: true, rows, seconds: 3, copies: 5 }
    assert.deepEqual(sessionFrom(JSON.stringify(data)), data)
  }
  assert.throws(() => sessionFrom('null'))
  assert.throws(() => sessionFrom('{'))
})

test('izgled prati sistem bez sačuvane teme, a pri učitavanju se zadržava samo važeći izbor', () => {
  const data = { agreed: true, rows: ['A', 'B'], seconds: 8, copies: 2 }
  assert.deepEqual(sessionFrom(JSON.stringify(data)), data)
  for (const appearance of ['dark', 'light']) {
    const saved = { ...data, appearance }
    assert.deepEqual(sessionFrom(JSON.stringify({ ...saved, recent: ['B'] })), saved)
  }
  for (const appearance of [null, false, {}, 'sepia']) {
    assert.throws(() => sessionFrom(JSON.stringify({ ...data, appearance })), TypeError)
  }
})

test('stari ishodi se odbacuju bez promene liste, kopija ili trajanja', () => {
  for (const rows of [[], ['A', 'B', 'A']]) {
    const settings = { agreed: true, rows, seconds: 8, copies: 5 }
    for (const recent of [[], ['Old result'], null, 'invalid', Array(6).fill('A')]) {
      const legacy = JSON.stringify({ ...settings, recent })
      const restored = sessionFrom(legacy)
      assert.deepEqual(restored, settings)
      assert.equal(JSON.stringify(restored), JSON.stringify(settings))
    }
  }
  assert.throws(() => sessionFrom('{"agreed":false,"rows":[],"recent":[],"copies":1,"seconds":6}'))
})

test('prihvaćeni raspon ima cele grupe, uključujući poslednju, bez pristrasnosti', t => {
  let samples
  t.mock.method(crypto, 'getRandomValues', buffer => { buffer[0] = samples.shift() })
  for (const count of [2, 3, 6, 10, 80, 2000]) {
    const limit = Math.floor(2 ** 32 / count) * count
    for (let i = 0; i < count; i++) {
      samples = [i, limit - count + i]
      assert.equal(randomIndex(count), i)
      assert.equal(randomIndex(count), i)
    }
    if (limit < 2 ** 32) {
      samples = [limit, 2 ** 32 - 1, 1]
      assert.equal(randomIndex(count), 1)
      assert.equal(samples.length, 0)
    }
  }
})

test('svih šest mogućih izbora indeksa za tri polja daju različite rasporede', t => {
  const orders = new Set()
  let samples
  t.mock.method(crypto, 'getRandomValues', buffer => { buffer[0] = samples.shift() })
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 2; j++) {
      samples = [i, j]
      orders.add(segments(3, 1, true).join())
    }
  }
  assert.equal(orders.size, 6)
})

test('osam sekundi za novu sesiju, raniji izbor trajanja ostaje sačuvan', () => {
  assert.equal(defaultDuration, 8)
  for (const seconds of [1, 3, 5, 6, 8, 10]) {
    const data = { agreed: true, rows: [], copies: 1, seconds }
    assert.equal(sessionFrom(JSON.stringify(data)).seconds, seconds)
  }
})

test('brz početak prelazi u dugo usporavanje bez promene izabranog polja', () => {
  for (const index of [0, 4, 8]) {
    const end = stopAngle(0, index, 9, defaultDuration, 0)
    const turns = t => angleAt(0, end, t / defaultDuration) / 360
    assert.ok(turns(0.5) > 4.6 && turns(0.5) < 5.4)
    assert.ok(turns(1) > 7 && turns(1) < 8.5)
    assert.ok(turns(2) / turns(8) > 0.87 && turns(2) / turns(8) < 0.92)
    assert.ok(turns(8) >= 11 && turns(8) < 12)
    assert.equal(fieldAt(end, 9), index)
  }
})

test('točak usporava do tačnog polja i poslednji udar slabi', () => {
  for (const index of [0, 1, 5]) {
    const end = stopAngle(0, index, 6, defaultDuration, 0)
    const remaining = t => end - angleAt(0, end, 1 - t / defaultDuration)
    assert.ok(remaining(0.5) > 0.9 && remaining(0.5) < 1.1)
    assert.ok(remaining(0.1) > 0.03 && remaining(0.1) < 0.05)
    const contacts = impacts(0, end, defaultDuration)
    assert.ok(contacts.at(-1).strength < contacts.at(-2).strength)
    assert.ok(contacts.at(-1).strength > 0)
    assert.equal(fieldAt(end, 6), index)
  }
})

test('sporiji ekrani stižu do cilja na vreme uz ograničen pomak po kadru', () => {
  for (const fps of [24, 30, 60, 120]) {
    for (const seconds of durations) {
      const end = stopAngle(0, 0, 2000, seconds, 0)
      let progress = 0
      for (let frame = 1; frame <= fps * seconds; frame++) {
        const next = advance(0, end, progress, frame / (fps * seconds))
        const delta = angleAt(0, end, next) - angleAt(0, end, progress)
        assert.ok(delta > 0 && delta <= 90)
        progress = next
      }
      assert.equal(progress, 1)
    }
  }
})

test('izostali kadrovi ne menjaju smer ni cilj', () => {
  for (const duration of durations) {
    const end = stopAngle(0, 0, 6, duration, 0)
    let progress = 0
    for (let frame = 0; frame <= duration * 60 + 5; frame++) {
      if (frame > 5 && frame < 25) continue
      const next = advance(0, end, progress, frame / (duration * 60))
      const delta = angleAt(0, end, next) - angleAt(0, end, progress)
      assert.ok(delta >= 0 && delta <= 90)
      progress = next
    }
    assert.equal(progress, 1)
  }
})
