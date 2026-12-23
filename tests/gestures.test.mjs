import test from 'node:test'
import assert from 'node:assert/strict'
import { bindResetAction, WheelDrag } from '../public/assets/gestures.js'
import { landingArc, fieldAt } from '../public/assets/wheel.js'
import { advance, angleAt, impacts, handSpin } from '../public/assets/mechanics.js'

test('kratak pritisak aktivira dugme, držanje samo nudi resetovanje', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const calls = []
  const button = {
    ownerDocument: Object.assign(new EventTarget(), { defaultView: new EventTarget() }),
    setPointerCapture() {},
    setAttribute(name, value) { this[name] = value },
    focus() {}
  }
  const action = { hidden: true }
  bindResetAction(button, action, () => calls.push('tap'), () => calls.push('reset'))
  const pointer = { isPrimary: true, button: 0, pointerId: 1, clientX: 5, clientY: 5 }
  function release() {
    button.onpointerup(pointer)
    button.onlostpointercapture(pointer)
    button.onclick({ detail: 1 })
  }
  button.onpointerdown(pointer)
  t.mock.timers.tick(499)
  release()
  assert.deepEqual(calls, ['tap'])
  button.onpointerdown(pointer)
  t.mock.timers.tick(500)
  release()
  assert.equal(action.hidden, false)
  assert.equal(button['aria-expanded'], 'true')
  assert.deepEqual(calls, ['tap'])
  action.onclick()
  assert.equal(action.hidden, true)
  assert.equal(button['aria-expanded'], 'false')
  assert.deepEqual(calls, ['tap', 'reset'])

  button.onpointerdown(pointer)
  button.onpointermove({ ...pointer, clientX: 20 })
  t.mock.timers.tick(600)
  release()
  assert.equal(action.hidden, true)
  assert.deepEqual(calls, ['tap', 'reset'])
})

const bounds = { left: 0, top: 0, width: 400, height: 400 }
function point(degrees, timeStamp, radius = 160) {
  const radians = degrees * Math.PI / 180
  return { clientX: 200 + radius * Math.cos(radians), clientY: 200 + radius * Math.sin(radians), timeStamp }
}

test('dodir je važeći samo u krugu, mali pomaci nisu zamah', () => {
  const drag = new WheelDrag(bounds, point(0, 0))
  assert.ok(drag.inside(point(0, 0, 200)))
  assert.ok(!drag.inside(point(45, 0, 240)))
  drag.move(point(2, 10))
  assert.ok(!drag.moved)
  assert.equal(drag.velocity(10), 0)
  drag.move(point(2, 40, 32))
  drag.move(point(180, 60))
  assert.ok(drag.moved)
  assert.ok(!drag.turning)
  assert.equal(drag.velocity(60), 0)
})

test('prelaz preko granice ugla, više krugova, promena smera i pauza', () => {
  const drag = new WheelDrag(bounds, point(160, 0))
  for (let i = 1; i <= 36; i++) drag.move(point(160 + 20 * i, i * 20))
  assert.ok(Math.abs(drag.rotation - 720) < 1e-8)
  assert.ok(Math.abs(drag.velocity(725) - 1000) < 1e-8)
  for (let i = 1; i <= 6; i++) drag.move(point(160 - i * 12, 720 + i * 20, 215))
  assert.ok(Math.abs(drag.velocity(850) + 600) < 1e-8)
  assert.equal(drag.velocity(940), 0)
  drag.move(point(87, 950))
  assert.equal(drag.velocity(950), 0)
})

test('brži pokret daje dužu i bržu vrtnju u oba smera, do osam sekundi', () => {
  for (const direction of [-1, 1]) {
    let previous = 0
    for (const velocity of [90, 180, 360, 720, 1080, 1800, 1980, 2160]) {
      const speeds = []
      for (const arc of [0, 1, 90, 180, 270, 359.99]) {
        const { end, seconds, decay } = handSpin(0, arc, velocity * direction)
        assert.ok(seconds >= 2.75 && seconds <= 8)
        assert.ok(decay >= 0)
        assert.ok(end * direction >= 360)
        const speed = direction * angleAt(0, end, 1e-7, decay) / 1e-7 / seconds
        assert.ok(speed > previous)
        speeds.push(speed)
      }
      assert.ok(Math.max(...speeds) - Math.min(...speeds) < .01)
      previous = speeds[0]
    }
    assert.deepEqual(handSpin(80, 120, direction * 50000), handSpin(80, 120, direction * 2160))
    assert.equal(handSpin(80, 120, direction * 50000).seconds, 8)
    const fast = handSpin(0, 180, direction * 1800)
    const hard = handSpin(0, 180, direction * 2160)
    assert.equal(fast.seconds, hard.seconds)
    assert.ok(Math.abs(hard.end) > Math.abs(fast.end))
    assert.ok(previous > 6.7 * 360 && previous < 6.8 * 360)
  }
})

test('izbor polja ne zavisi od zamaha, smera, pomeraja ili broja kopija', () => {
  for (const count of [2, 6, 8, 10, 25, 2000, 4000]) {
    for (let index = 0; index < count; index++) {
      for (const velocity of [-2300, -90, 90, 180, 420, 2500]) {
        const start = -324.3 + index * 11.7
        for (const offset of [-.49, -.401, 0, .401, .49]) {
          const arc = landingArc(start, index, count, offset, Math.sign(velocity))
          const { end } = handSpin(start, arc, velocity)
          assert.equal(fieldAt(end, count), index)
        }
      }
    }
  }
})

test('kontakti prate klinove, usporavanje je glatko i bez promene smera', () => {
  for (const velocity of [-2500, -410, 90, 1100, 2100]) {
    const start = -181.55
    const { end, seconds, decay } = handSpin(start, 280, velocity)
    const contacts = impacts(start, end, seconds, decay)
    for (const contact of contacts) {
      const angle = angleAt(start, end, contact.time / seconds, decay)
      assert.ok(Math.abs(Math.abs(angle % 30) - 15) < 1e-6)
      assert.ok(contact.strength > 0 && contact.strength <= 1)
    }
    for (const fps of [24, 60, 120]) {
      let progress = 0
      let speed = Infinity
      for (let frame = 1; frame <= Math.ceil(seconds * fps); frame++) {
        const next = advance(start, end, progress, frame / (seconds * fps), decay)
        const step = Math.sign(velocity) * (angleAt(start, end, next, decay) - angleAt(start, end, progress, decay))
        assert.ok(step >= 0 && step <= speed + 1e-8 && step <= 90.001)
        speed = step
        progress = next
      }
      assert.equal(progress, 1)
      assert.ok(speed < .25)
    }
  }
})
