import { landingArc, stopAngle, randomIndex } from './wheel.js'
import { bindWheel } from './gestures.js'
import { advance, angleAt, impacts, deflection, handSpin, pegCount, impactStrength } from './mechanics.js'
import { setSound, toggleSound, startSound, playImpact, playImpacts } from './sound.js'
import { draw } from './disc.js'

export function mountSpinner({ tapDuration, onBusyChange, onResult, onStart, onTurn, onEmpty, onSoundChange }) {
  const byId = id => document.getElementById(id)
  const disc = byId('disc')
  const go = byId('go')
  const selection = byId('selection')
  const chosen = byId('chosen')
  const sound = byId('sound')
  const pawl = byId('pawl')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let entries = []
  let order = []
  let angle = 0
  let spinning = false
  let hand

  function showSoundState(audible) {
    sound.setAttribute('aria-pressed', String(audible))
    sound.title = audible ? 'Turn sound off' : 'Turn sound on'
  }

  function audioBlocked() {
    showSoundState(false)
    byId('status').textContent = 'Your browser blocked audio.'
  }

  sound.onclick = async () => {
    try {
      const audible = await toggleSound()
      showSoundState(audible)
      onSoundChange?.(audible)
      byId('status').textContent = ''
    } catch {
      audioBlocked()
    }
  }

  function controls() {
    go.classList.toggle('incomplete', entries.length < 2)
    go.disabled = spinning || entries.length === 1
    go.title = entries.length === 0 ? 'Enter the first option' : 'Spin the wheel'
    go.setAttribute('aria-label', spinning ? 'Spinning' : go.title)
    onBusyChange(spinning || Boolean(hand))
  }

  function hideResult() {
    for (const animation of selection.getAnimations()) animation.cancel()
    selection.hidden = true
    byId('announcement').textContent = ''
  }

  function showResult(entry) {
    const name = entry.text.trim()
    selection.style.setProperty('--choice', entry.color)
    chosen.textContent = name
    byId('announcement').textContent = 'Selected · ' + name
    const long = name.length > 10
    selection.classList.toggle('long', long)
    selection.hidden = false
    chosen.classList.toggle('scrollable', long && chosen.scrollHeight > chosen.clientHeight + 1)
    if (!motion.matches) {
      selection.animate([
        { transform: 'scale(.82)', opacity: 0 },
        { transform: 'none', opacity: 1 }
      ], { duration: 420, easing: 'cubic-bezier(.18,.76,.22,1)' })
    }
  }

  function rotate(degrees) {
    disc.style.transform = 'rotate(' + degrees + 'deg)'
  }

  function stopReturn() {
    for (const animation of disc.getAnimations()) animation.cancel()
  }

  function turn(rotation, time) {
    if (!order.length) return
    if (!hand) {
      stopReturn()
      onTurn?.()
      hand = { rotation: 0, time, hits: [] }
      go.classList.add('turning')
      controls()
      if (!motion.matches) startSound().catch(audioBlocked)
    }
    const pitch = 360 / pegCount
    const peg = degrees => Math.floor((angle + degrees) / pitch + 0.5)
    if (!motion.matches && peg(rotation) !== peg(hand.rotation)) {
      const speed = (rotation - hand.rotation) * 1000 / Math.max(12, time - hand.time)
      const strength = impactStrength(speed)
      playImpact(strength)
      hand.hits.push({ time: performance.now() / 1000, strength: Math.sign(speed) * strength })
      if (!hand.frame) flexPawl()
    }
    hand.time = time
    hand.rotation = rotation
    rotate(angle + rotation)
  }

  function flexPawl() {
    const now = performance.now() / 1000
    hand.hits = hand.hits.filter(hit => now - hit.time < 0.35)
    pawl.style.transform = 'rotate(' + deflection(hand.hits, now, 1) + 'deg)'
    hand.frame = hand.hits.length ? requestAnimationFrame(flexPawl) : undefined
  }

  function releaseHand() {
    cancelAnimationFrame(hand.frame)
    go.classList.remove('turning')
    hand = undefined
  }

  function cancelTurn() {
    if (!hand) return
    const rotation = hand.rotation
    releaseHand()
    pawl.style.transform = ''
    rotate(angle)
    if (!motion.matches) {
      const remainder = (rotation % 360 + 540) % 360 - 180
      disc.animate([{ transform: 'rotate(' + (angle + remainder) + 'deg)' },
        { transform: disc.style.transform }], { duration: 180, easing: 'ease-out' })
    }
    controls()
  }

  function spin(velocity) {
    if (go.disabled) return
    if (!order.length) {
      onEmpty?.()
      return
    }
    stopReturn()
    onStart?.()
    hideResult()
    const startTime = performance.now()
    const previousHits = hand ? hand.hits.map(hit => ({ ...hit, time: hit.time - startTime / 1000 })) : []
    if (hand) {
      angle += hand.rotation
      releaseHand()
    }
    spinning = true
    controls()
    const index = randomIndex(order.length)
    const entry = entries[order[index]]
    const offset = (randomIndex(701) - 350) / 1000
    const direction = velocity === undefined ? 1 : Math.sign(velocity)
    const start = angle
    let duration = tapDuration()
    let end, decay
    if (velocity === undefined) {
      end = stopAngle(start, index, order.length, duration, offset)
    } else {
      const arc = landingArc(start, index, order.length, offset, direction)
      const plan = handSpin(start, arc, velocity)
      end = plan.end
      duration = plan.seconds
      decay = plan.decay
    }
    const reduced = motion.matches
    const contacts = reduced ? [] : impacts(start, end, duration, decay)
    if (!reduced) startSound().catch(audioBlocked)
    let progress = 0
    function frame() {
      const elapsedFraction = (performance.now() - startTime) / (duration * 1000)
      progress = reduced ? 1 : advance(start, end, progress, elapsedFraction, decay)
      angle = angleAt(start, end, progress, decay)
      rotate(angle)
      if (!reduced) {
        const elapsed = progress * duration
        const remaining = duration - elapsed
        const swing = direction * deflection(contacts, elapsed, remaining)
          + deflection(previousHits, elapsed, remaining)
        pawl.style.transform = 'rotate(' + swing + 'deg)'
        playImpacts(contacts, elapsed)
      }
      if (progress < 1) requestAnimationFrame(frame)
      else {
        spinning = false
        controls()
        showResult(entry)
        onResult(entry)
      }
    }
    requestAnimationFrame(frame)
  }

  bindWheel(go, { spin, turn, cancel: cancelTurn })
  // A touch tap can send a compatibility mousedown after pointerup focused the input.
  go.onmousedown = event => {
    if (!order.length && event.button === 0) event.preventDefault()
  }
  document.addEventListener('click', event => {
    if (event.target.matches('body, header, main, .stage, .editor, .sheet, footer')) selection.hidden = true
  })
  return {
    render(options, segments) {
      entries = options
      order = segments
      hideResult()
      stopReturn()
      angle = 0
      rotate(angle)
      draw(disc, entries, order)
      controls()
      go.classList.add('ready')
    },
    get angle() { return angle },
    restoreAngle(degrees) {
      angle = degrees
      rotate(angle)
    },
    setMuted(muted) { showSoundState(setSound(!muted)) },
    hideResult
  }
}
