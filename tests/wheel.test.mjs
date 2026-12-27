import { advance, angleAt, pegCount, impacts, deflection, strike } from '../public/assets/mechanics.js'
import { draw } from '../public/assets/disc.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultDuration, durations, repetitions, fieldAt, stopAngle, chance, chanceAtLeastOnce, parseCount, segments, removeName, rememberGroup, groupPreviews, optionLines, editLines, randomIndex, landingOffset, sameList, validSession, sessionFrom } from '../public/assets/wheel.js'

test('verovatnoća pogotka na istom točku u jednom ili više okretanja', () => {
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12)
  close(chanceAtLeastOnce(1, 3, 3), 19 / 27)
  close(chanceAtLeastOnce(5, 10, 3), 7 / 8)
  close(chanceAtLeastOnce(1, 4000, 1), 1 / 4000)
  assert.equal(chanceAtLeastOnce(89, 400, 1), 89 / 400)
  close(chanceAtLeastOnce(3, 3, 50), 1)
  for (const n of repetitions) {
    close(chanceAtLeastOnce(2 * n, 5 * n, 4), 1 - 0.6 ** 4)
  }
  for (const values of [[0, 1, 2], [2, 1, 1], [1, 0, 2], [1, 2, 0], [1, 2, 1.5], [1, 2, Infinity]]) {
    assert.throws(() => chanceAtLeastOnce(...values), RangeError)
  }
})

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
  assert.deepEqual(segments([1, 1, 1], 2), [0, 1, 2, 0, 1, 2])
  for (const size of [0, 1, 2, 6, 77, 200]) {
    const list = Array.from({ length: size }, (_, i) => i)
    for (const copies of repetitions) {
      assert.deepEqual(segments(Array(size).fill(1), copies), Array(copies).fill(list).flat())
    }
  }
})

test('izričito mešanje obuhvata sva polja ponovljene liste', t => {
  const samples = [1, 2, 0, 2, 0]
  t.mock.method(crypto, 'getRandomValues', buffer => { buffer[0] = samples.shift() })
  const order = segments([1, 1, 1], 2, true)
  assert.deepEqual(order, [2, 0, 1, 0, 2, 1])
  assert.equal(samples.length, 0)
  assert.deepEqual(segments([1, 1, 1], 2), [0, 1, 2, 0, 1, 2])
})

test('pokazivač ostaje iznad izabranog polja i pri uzastopnim izvlačenjima', () => {
  let start = 0
  for (const size of [2, 6, 8, 10, 31, 500, 4000]) {
    for (let index = 0; index < size; index++) {
      for (const offset of [-0.49, -0.401, 0, 0.401, 0.49]) {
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

test('grupe se prepoznaju bez obzira na redosled, ali se čuva broj ponavljanja', () => {
  const first = { rows: ['Moki', 'Stefan', 'Žika'] }
  const reordered = { rows: ['stefan', 'Z\u030cika', 'MOKI'] }
  const distinct = { rows: ['Moki', 'Stefan', 'Lena'] }
  let groups = rememberGroup([], first)
  groups = rememberGroup(groups, distinct)
  assert.deepEqual(groupPreviews(groups), [['Moki', 'Lena'], ['Moki', 'Žika']])
  const unrelated = { rows: ['Žika', 'Lena'] }
  assert.deepEqual(groupPreviews([...groups, unrelated]).slice(0, 2), [['Moki', 'Lena'], ['Moki', 'Žika']])
  groups = rememberGroup(groups, reordered)
  assert.deepEqual(groups, [reordered, distinct])
  const repeated = { rows: ['Moki', 'Moki', 'Stefan', 'Žika'] }
  assert.deepEqual(rememberGroup(groups, repeated), [repeated, reordered, distinct])
  assert.equal(rememberGroup([{ rows: ['a,b', 'c'] }], { rows: ['a', 'b,c'] }).length, 2)
})

test('najstarije grupe se uklanjaju cele do granice od 10 grupa i 300 unosa', () => {
  let groups = []
  for (let i = 0; i < 12; i++) groups = rememberGroup(groups, { rows: ['A', String(i)] })
  assert.equal(groups.length, 10)
  assert.equal(groups.at(-1).rows[1], '2')
  groups = rememberGroup(groups, { rows: Array(100).fill('X') })
  groups = rememberGroup(groups, { rows: Array(200).fill('Y') })
  assert.deepEqual(groups.map(group => group.rows.length), [200, 100])
  assert.deepEqual(rememberGroup(groups, { rows: ['A', 'B'] }).map(group => group.rows.length), [2, 200])
})

test('stari zapis ostaje čitljiv, zvuk i grupe se učitavaju bez ishoda', () => {
  const old = { agreed: true, rows: ['A', 'B'], copies: 3, seconds: 5 }
  assert.deepEqual(sessionFrom(JSON.stringify(old)), old)
  const data = { ...old, muted: true, shortened: true, groups: [{ rows: ['B', 'C', 'A'] }] }
  assert.deepEqual(sessionFrom(JSON.stringify({ ...data, recent: ['C'], undo: {} })), data)
  for (const bad of [
    { muted: 1 }, { shortened: 'true' }, { groups: null }, { groups: [[]] },
    { groups: [{ rows: ['X'] }] }, { groups: [{ rows: ['A', ' '] }] }, { groups: [{ rows: ['A', 'B\nC'] }] },
    { groups: [{ rows: ['A', 'B'] }, { rows: ['b', 'a'] }] },
    { groups: [{ rows: Array(200).fill('A') }, { rows: Array(101).fill('B') }] },
    { groups: Array.from({ length: 11 }, (_, i) => ({ rows: ['X', String(i)] })) },
    { groups: [{ rows: ['A', 'B'], recent: ['B'] }] }
  ]) assert.throws(() => sessionFrom(JSON.stringify({ ...data, ...bad })), TypeError)
})

test('ručni unos prihvata samo cele brojeve do raspoložive granice', () => {
  for (const text of ['', ' ', '0', '-1', '+3', '3.1', '2e1', '3a', '100']) {
    assert.equal(parseCount(text, 99), null)
  }
  assert.equal(parseCount('1', 1), 1)
  assert.equal(parseCount('99', 99), 99)
  assert.equal(parseCount('5', 4), null)
})

test('gust prikaz spaja susedna polja iste opcije bez pomeranja granica', () => {
  const arcs = []
  const labels = []
  const ctx = {
    setTransform() {}, clearRect() {}, beginPath() {}, closePath() {}, moveTo() {},
    stroke() {}, fill() {}, save() {}, restore() {}, translate() {}, rotate() {},
    arc(x, y, radius, start, end) { if (radius === 458) arcs.push([start, end]) },
    measureText() { return { width: 100 } },
    fillText(text) { labels.push(text) }
  }
  const canvas = { getContext: () => ctx }
  const entries = [{ text: 'A' }, { text: 'B' }]
  draw(canvas, entries, segments([99, 1], 5))
  assert.equal(arcs.length, 10)
  assert.deepEqual(labels, Array(5).fill('A'))
  const angle = i => 2 * Math.PI * i / 500 - Math.PI / 2
  for (let i = 0; i < 5; i++) {
    assert.ok(Math.abs(arcs[2 * i][0] - angle(i * 100)) < 1e-10)
    assert.ok(Math.abs(arcs[2 * i][1] - angle(i * 100 + 99)) < 1e-10)
    assert.ok(Math.abs(arcs[2 * i + 1][1] - angle(i * 100 + 100)) < 1e-10)
  }
  arcs.length = 0
  draw(canvas, entries, segments([2, 1], 2))
  assert.equal(arcs.length, 6)
})

test('pojedinačni brojevi određuju procente, a kopije i mešanje čuvaju odnos', () => {
  assert.deepEqual(segments([2, 1], 2), [0, 0, 1, 0, 0, 1])
  assert.deepEqual([2, 1].map(n => chance(n, 3)), ['66.7%', '33.3%'])
  assert.equal(chance(2, 4), '50%')
  assert.equal(chance(1, 400), '0.25%')
  for (const counts of [[2, 1], [1, 1, 2], [99, 99, 5, ...Array(197).fill(1)]]) {
    for (const copies of repetitions) {
      for (const mix of [false, true]) {
        const order = segments(counts, copies, mix)
        const actual = Array(counts.length).fill(0)
        order.forEach(index => actual[index]++)
        assert.deepEqual(actual, counts.map(n => n * copies))
        for (const [i, n] of actual.entries()) {
          assert.equal(chance(n, order.length), chance(counts[i], order.length / copies))
        }
      }
    }
  }
})

test('unos po linijama čuva brojeve pri premeštanju, dodavanju i promeni teksta', () => {
  const create = text => ({ text, count: 1 })
  let rows = [{ text: 'A', count: 3 }, { text: 'B', count: 1 }, { text: 'A', count: 2 }]
  rows = editLines(rows, ['A', 'A', 'B'], create)
  assert.deepEqual(rows.map(r => r.count), [3, 2, 1])
  rows = editLines(rows, ['A', 'C', 'A', 'B'], create)
  assert.deepEqual(rows.map(r => r.count), [3, 1, 2, 1])
  rows = editLines(rows, ['Alex', 'C', 'A', 'B'], create)
  assert.deepEqual(rows.map(r => r.count), [3, 1, 2, 1])
  assert.deepEqual(editLines(rows, [], create), [create('')])
})

test('grupe razlikuju broj uz svaku opciju, ali ne i raspored', () => {
  const group = { rows: ['A', 'B', 'C'], counts: [1, 1, 2] }
  const changed = { ...group, counts: [1, 1, 3] }
  const reversed = { rows: ['C', 'B', 'A'], counts: [2, 1, 1] }
  const groups = rememberGroup([changed, group], reversed)
  assert.deepEqual(groups, [reversed, changed])
  assert.deepEqual(groupPreviews(groups), [['C ×2', 'B'], ['A', 'C ×3']])
  assert.equal(rememberGroup([{ rows: group.rows }], { ...group, counts: [1, 1, 1] }).length, 1)
  const data = { agreed: true, ...group, groups, muted: true, copies: 5, seconds: 8 }
  assert.deepEqual(sessionFrom(JSON.stringify(data)), data)
  for (const counts of [null, [], [1, 2], [1, 2, 3, 4], [1, 1, 0], [1, -2, 1],
    [2.1, 1, 1], [100, 1, 1], [99, 99, 6], ['3', 1, 1]]) {
    assert.equal(validSession({ ...data, counts }), false)
    assert.equal(validSession({ ...data, groups: [{ ...group, counts }] }), false)
  }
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
      orders.add(segments([1, 1, 1], 1, true).join())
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

test('prva i poslednja desetina dobijaju po petinu zaustavljanja, sredina tri petine', t => {
  const samples = []
  t.mock.method(crypto, 'getRandomValues', buffer => { buffer[0] = samples.shift() })
  const ranges = []
  for (let band = 0; band < 5; band++) {
    const offsets = []
    for (let sample = 0; sample < 799; sample++) {
      samples.push(band, sample)
      offsets.push(landingOffset())
      assert.equal(samples.length, 0)
    }
    ranges.push([Math.min(...offsets), Math.max(...offsets)])
  }
  assert.deepEqual(ranges, [
    [-0.49, -0.401], [-0.399, 0.399], [-0.399, 0.399], [-0.399, 0.399], [0.401, 0.49]
  ])
})

test('izmene grupa i podešavanja u drugom jezičku ne menjaju glavnu listu', () => {
  const saved = { agreed: true, rows: ['A', 'B'], counts: [2, 1], copies: 1, seconds: 8, shortened: true }
  const groups = rememberGroup([], { rows: ['Walk', 'Read'] })
  const other = sessionFrom(JSON.stringify({ ...saved, muted: true, copies: 5, groups }))
  assert.ok(sameList(saved, other))
  assert.ok(!sameList(saved, { ...other, rows: ['B', 'A'] }))
  assert.ok(!sameList(saved, { ...other, counts: [1, 2] }))
  assert.ok(!sameList(saved, { ...other, shortened: false }))
})
