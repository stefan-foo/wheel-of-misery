import { pegCount } from './mechanics.js'

const palette = ['#ff886d', '#ffda68', '#a6dca5', '#83c6ed', '#bca5f5', '#ffa7c2']
const ink = '#181920'
const tau = 2 * Math.PI

export function color(index) {
  return palette[index] ?? 'hsl(' + Math.round(index * 137.508 % 360) + ' 74% 75%)'
}

function circle(ctx, radius, fill) {
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, tau)
  ctx.fillStyle = fill
  ctx.fill()
}

function label(ctx, text, size) {
  const width = 274
  const minimum = Math.min(size, 36)
  for (let font = size; font >= minimum; font -= 2) {
    ctx.font = 'bold ' + font + 'px "Segoe UI", sans-serif'
    if (ctx.measureText(text).width <= width) return text
  }
  const letters = Array.from(text.slice(0, 60))
  while (letters.length && ctx.measureText(letters.join('') + '…').width > width) letters.pop()
  return letters.join('') + '…'
}

export function draw(canvas, entries, order) {
  const ctx = canvas.getContext('2d')
  ctx.setTransform(1.6, 0, 0, 1.6, 800, 800)
  ctx.clearRect(-500, -500, 1000, 1000)
  // Leave the rim transparent so it can follow the page theme during a spin.
  ctx.beginPath()
  ctx.arc(0, 0, 497.5, 0, tau)
  ctx.lineWidth = 5
  ctx.strokeStyle = ink
  ctx.stroke()
  circle(ctx, 462, ink)
  for (let i = 0; i < pegCount; i++) {
    ctx.save()
    ctx.rotate((i + 0.5) * tau / pegCount)
    ctx.translate(0, -478)
    circle(ctx, 13, ink)
    ctx.translate(0, -3)
    circle(ctx, 11, '#626470')
    circle(ctx, 8, '#d6d9e0')
    ctx.translate(-2, -2)
    circle(ctx, 4, '#fff')
    ctx.restore()
  }

  // The empty face is unlabelled decoration, separate from the selectable fields.
  const fields = order.length ? order.map(i => entries[i]) : palette.map(color => ({ color }))
  const step = tau / fields.length
  const dense = 1250 / fields.length < 16
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.strokeStyle = ink
  ctx.lineWidth = Math.min(6, 350 / fields.length)
  for (let i = 0; i < fields.length;) {
    const entry = fields[i]
    const start = i * step - Math.PI / 2
    // Avoid a mesh of subpixel borders without changing any selection angles.
    let span = 1
    while (dense && fields[i + span] === entry) span++
    i += span
    const size = Math.min(60, Math.floor(1250 * span / fields.length))
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.arc(0, 0, 458, start, start + step * span)
    ctx.closePath()
    ctx.fillStyle = entry.color
    ctx.fill()
    ctx.stroke()
    if (!order.length || size < 16) continue
    const angle = start + step * span / 2
    ctx.save()
    ctx.rotate(angle)
    ctx.translate(290, 0)
    if (Math.cos(angle) < 0) ctx.rotate(Math.PI)
    ctx.fillStyle = ink
    ctx.fillText(label(ctx, entry.text.trim(), size), 0, -3)
    ctx.restore()
  }
}
