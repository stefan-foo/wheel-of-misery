import test from 'node:test'
import assert from 'node:assert/strict'

test('zvuk počinje tek pri prvom okretanju, a utišavanje važi do ponovnog uključivanja', async t => {
  let contexts = 0
  const starts = []
  const gains = []

  globalThis.AudioContext = class {
    constructor() {
      contexts++
      this.state = 'suspended'
      this.sampleRate = 48000
      this.currentTime = 0
    }
    async resume() { this.state = 'running' }
    createBuffer() { return { copyToChannel() {} } }
    createGain() {
      const gain = { value: 0 }
      gains.push(gain)
      return { gain, connect() {} }
    }
    createBufferSource() {
      return { connect() {}, start(time) { starts.push(time) } }
    }
  }
  t.after(() => { delete globalThis.AudioContext })

  const { startSound, playImpact, playImpacts, toggleSound } = await import('../public/assets/sound.js')
  assert.equal(contexts, 0)
  await startSound()
  assert.equal(contexts, 1)
  assert.deepEqual(starts, [])
  playImpacts([{ time: 0.03, strength: 1 }], 0)
  assert.deepEqual(starts, [0.03])
  assert.ok(gains[0].value > 0)

  assert.equal(await toggleSound(), false)
  assert.equal(gains[0].value, 0)
  await startSound()
  playImpact(0.6)
  const contacts = [{ time: 0.04, strength: 1 }, { time: 0.13, strength: 0.5 }]
  playImpacts(contacts, 0)
  assert.deepEqual(starts, [0.03])

  assert.equal(await toggleSound(), true)
  playImpacts(contacts, 0.1)
  assert.equal(starts.length, 2)
  assert.deepEqual(gains.slice(1).map(gain => gain.value), [1, 0.5])
  assert.ok(gains[0].value > 0)
  assert.equal(contexts, 1)

  await startSound()
  starts.length = 0
  playImpact(0.6)
  assert.deepEqual(starts, [0])
  assert.equal(gains.at(-1).value, 0.6)

  await startSound()
  starts.length = 0
  const rapid = [0.005, 0.01, 0.015, 0.03].map(time => ({ time, strength: 1 }))
  playImpacts(rapid, 0)
  assert.deepEqual(starts, rapid.map(hit => hit.time))
  assert.ok(gains.at(-2).value > 0 && gains.at(-2).value < gains.at(-1).value)

  await startSound()
  starts.length = 0
  const late = [{ time: 0.01, strength: 1 }, { time: 0.03, strength: 1 }]
  playImpacts(late, 0.031)
  assert.deepEqual(starts, [0])
})

test('vraćanje utišanog zvuka ne otvara audio uređaj', async () => {
  const { setSound, startSound, playImpact } = await import('../public/assets/sound.js?restore')
  assert.equal(setSound(false), false)
  await startSound()
  playImpact(1)
  assert.equal(setSound(true), true)
})

test('utišavanje pre prve vrtnje ne pokreće zvuk', async () => {
  const { toggleSound, startSound, playImpacts } = await import('../public/assets/sound.js?muted')
  assert.equal(await toggleSound(), false)
  await startSound()
  playImpacts([{ time: 0.01, strength: 1 }], 0)
})
