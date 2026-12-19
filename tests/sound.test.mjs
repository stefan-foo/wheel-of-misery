import test from 'node:test'
import assert from 'node:assert/strict'

test('zvuk počinje tek pri prvom okretanju, a utišavanje važi do ponovnog uključivanja', async t => {
  let contexts = 0
  const starts = []
  const gain = { value: 0 }

  globalThis.AudioContext = class {
    constructor() {
      contexts++
      this.state = 'suspended'
      this.sampleRate = 48000
      this.currentTime = 0
    }
    async resume() { this.state = 'running' }
    createBuffer() { return { copyToChannel() {} } }
    createGain() { return { gain, connect() {} } }
    createBufferSource() {
      return { connect() {}, start(time) { starts.push(time) } }
    }
  }
  t.after(() => { delete globalThis.AudioContext })

  const { startSound, playImpacts, toggleSound } = await import('../public/sound.js')
  assert.equal(contexts, 0)
  await startSound()
  assert.equal(contexts, 1)
  assert.deepEqual(starts, [])
  playImpacts([0.05], 0)
  assert.deepEqual(starts, [0.05])
  assert.ok(gain.value > 0)

  assert.equal(await toggleSound(), false)
  assert.equal(gain.value, 0)
  await startSound()
  playImpacts([0.04, 0.13], 0)
  assert.deepEqual(starts, [0.05])

  assert.equal(await toggleSound(), true)
  playImpacts([0.04, 0.13], 0.1)
  assert.equal(starts.length, 2)
  assert.ok(gain.value > 0)
  assert.equal(contexts, 1)
})

test('utišavanje pre prve vrtnje ne pokreće zvuk', async () => {
  const { toggleSound, startSound, playImpacts } = await import('../public/sound.js?muted')
  assert.equal(await toggleSound(), false)
  await startSound()
  playImpacts([0.01], 0)
})
