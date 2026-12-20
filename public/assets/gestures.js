// Angles grow clockwise in screen coordinates. Track an unwrapped angle so
// crossing twelve o'clock or completing multiple turns never loses momentum.
export class WheelDrag {
  rotation = 0
  moved = false
  turning = false

  constructor(bounds, event) {
    this.id = event.pointerId
    this.radius = bounds.width / 2
    this.cx = bounds.left + this.radius
    this.cy = bounds.top + bounds.height / 2
    this.startX = event.clientX
    this.startY = event.clientY
    this.previous = this.point(event)
    this.samples = [{ time: event.timeStamp, rotation: 0 }]
  }

  point(event) {
    const x = event.clientX - this.cx
    const y = event.clientY - this.cy
    return { x, y, radius: Math.hypot(x, y) }
  }

  inside(event) {
    return this.point(event).radius <= this.radius
  }

  move(event) {
    const time = event.timeStamp
    const a = this.previous
    const b = this.point(event)
    this.previous = b
    if (Math.hypot(event.clientX - this.startX, event.clientY - this.startY) >= 8) this.moved = true

    // Movement across the hub has no reliable direction. Re-anchor there.
    const delta = Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y) * 180 / Math.PI
    if (Math.min(a.radius, b.radius) < this.radius * 0.2 || Math.abs(delta) > 110) {
      this.samples = [{ time, rotation: this.rotation }]
      return
    }
    if (!delta) return
    this.rotation += delta
    if (this.moved && Math.abs(this.rotation) >= 6) this.turning = true
    this.samples.push({ time, rotation: this.rotation })
    while (this.samples[0].time < time - 100) this.samples.shift()
  }

  velocity(time) {
    const first = this.samples[0]
    const last = this.samples.at(-1)
    if (!this.turning || time - last.time > 80) return 0
    const distance = last.rotation - first.rotation
    const speed = distance * 1000 / Math.max(12, last.time - first.time)
    if (Math.abs(distance) < 4 || Math.abs(speed) < 90) return 0
    return speed
  }
}

// A hold offers a secondary action. Releasing it must not also activate the button.
export function bindResetAction(button, action, activate, reset) {
  let press
  let suppressClick = false

  function endPress() {
    clearTimeout(press?.timer)
    press = undefined
  }

  function hideReset() {
    if (!press && action.hidden) return
    if (press) suppressClick = true
    endPress()
    action.hidden = true
    button.setAttribute('aria-expanded', 'false')
  }

  function revealReset() {
    endPress()
    suppressClick = true
    action.hidden = false
    button.setAttribute('aria-expanded', 'true')
  }

  button.onpointerdown = event => {
    if (button.disabled || !event.isPrimary || event.button !== 0) return
    hideReset()
    suppressClick = false
    button.setPointerCapture(event.pointerId)
    press = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      timer: setTimeout(revealReset, 500)
    }
  }
  button.onpointermove = event => {
    if (press?.id !== event.pointerId) return
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 12) hideReset()
  }
  button.onpointerup = event => {
    if (press?.id === event.pointerId) endPress()
  }
  button.onpointercancel = hideReset
  button.onlostpointercapture = event => {
    if (press?.id === event.pointerId) hideReset()
  }
  button.oncontextmenu = event => {
    event.preventDefault()
    if (!button.disabled && event.pointerType !== 'touch') revealReset()
  }
  button.onclick = event => {
    if (suppressClick && event.detail > 0) return
    hideReset()
    activate()
  }
  button.onkeydown = event => {
    if (event.key === 'ArrowDown' || event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      event.preventDefault()
      revealReset()
      action.focus()
    }
  }
  action.onclick = () => {
    hideReset()
    reset()
    button.focus({ preventScroll: true })
  }
  button.ownerDocument.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || (action.hidden && !press)) return
    hideReset()
    button.focus({ preventScroll: true })
  })
  function dismissOutside(event) {
    if (!button.parentElement.contains(event.target)) hideReset()
  }
  button.ownerDocument.addEventListener('pointerdown', dismissOutside)
  button.ownerDocument.addEventListener('focusin', dismissOutside)
  button.ownerDocument.defaultView.addEventListener('blur', hideReset)
}

export function bindWheel(button, { spin, turn, cancel }) {
  let drag

  function abandon() {
    if (!drag) return
    if (drag.turning) cancel()
    drag = undefined
  }

  button.onpointerdown = event => {
    if (button.disabled || event.button !== 0 || !event.isPrimary || drag) return
    const gesture = new WheelDrag(button.getBoundingClientRect(), event)
    if (!gesture.inside(event)) return
    drag = gesture
    button.setPointerCapture(event.pointerId)
  }

  function move(event) {
    const before = drag.rotation
    const turning = drag.turning
    drag.move(event)
    if (drag.turning && (!turning || drag.rotation !== before)) turn(drag.rotation, event.timeStamp)
  }

  button.onpointermove = event => {
    if (drag?.id !== event.pointerId) return
    const samples = event.getCoalescedEvents?.()
    if (samples?.length) samples.forEach(move)
    else move(event)
  }
  button.onpointerup = event => {
    if (drag?.id !== event.pointerId) return
    move(event)
    const gesture = drag
    drag = undefined
    const velocity = gesture.velocity(event.timeStamp)
    if (velocity) spin(velocity)
    else if (gesture.turning) cancel()
    else if (!gesture.moved && gesture.inside(event)) spin()
  }
  button.onpointercancel = button.onlostpointercapture = event => {
    if (drag?.id === event.pointerId) abandon()
  }
  window.addEventListener('blur', abandon)
  window.addEventListener('resize', abandon)
  document.addEventListener('pointerdown', event => {
    if (drag && event.pointerId !== drag.id) abandon()
  }, true)

  // Physical taps are handled on release. Keep native keyboard and assistive
  // activation, without replaying the browser's click after a drag.
  button.onclick = event => {
    if (event.detail === 0 && !drag) spin()
  }
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') abandon()
    if (event.key !== ' ' || event.isComposing || event.defaultPrevented ||
      event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
    if (event.target !== document.body && event.target !== button) return
    if (document.querySelector('dialog[open]')) return
    event.preventDefault()
    if (!event.repeat && !drag && !button.disabled) spin()
  })
}
