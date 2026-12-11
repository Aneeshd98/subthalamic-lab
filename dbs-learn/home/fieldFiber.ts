/**
 * The hero animation: a stimulating lead's field, and the spikes it starts on three fiber types.
 *
 * Schematic, not a simulation. What it keeps true: the field falls off with distance and is wider
 * along the nerve than across it; a pulse starts spikes that run both ways from under the contact;
 * myelinated A and B fibers conduct by jumping node to node and much faster than unmyelinated C
 * fibers. All three start together; they spread apart only because they conduct at different
 * speeds, which is why an evoked compound action potential shows A, B and C as separate peaks.
 * Speeds are scaled so all three fit on screen: real A to C speeds differ about fiftyfold, not tenfold.
 */
const W = 500
const H = 400
const PERIOD = 2.6
const LEAD_X = 112
const CONTACT_Y = 146

interface Fiber {
  name: string
  y: number
  width: number
  internode: number // 0 for unmyelinated
  speed: number // px per second
  color: string
}

const FIBERS: Fiber[] = [
  { name: 'A', y: 236, width: 9, internode: 44, speed: 430, color: '#8ea0ff' },
  { name: 'B', y: 284, width: 5.5, internode: 30, speed: 180, color: '#34d6cf' },
  { name: 'C', y: 330, width: 2.2, internode: 0, speed: 44, color: '#ff6b9c' },
]
const X0 = 36
const X1 = 488
const FIELD = '#ffb340'

const firstNode = (f: Fiber) => LEAD_X - f.internode * Math.ceil((LEAD_X - X0) / f.internode)

function rgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`
}

function draw(ctx: CanvasRenderingContext2D, t: number) {
  ctx.clearRect(0, 0, W, H)

  // Faint grid.
  ctx.fillStyle = 'rgba(154,165,192,0.10)'
  for (let x = 20; x < W; x += 24) for (let y = 20; y < H; y += 24) ctx.fillRect(x, y, 1.2, 1.2)

  const phase = t % PERIOD
  const sincePulse = phase

  // Iso-potential contours: brighter near the contact, wider along the nerve than across it.
  for (const r of [26, 48, 76, 110, 150, 196]) {
    const wave = Math.exp(-(((sincePulse * 260 - r) / 26) ** 2))
    ctx.strokeStyle = rgba(FIELD, 0.5 * (22 / r) ** 0.9 + 0.55 * wave * (40 / (r + 14)))
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.ellipse(LEAD_X, CONTACT_Y, r * 1.35, r, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  // The pulse itself: a bright bloom at the contact.
  const bloom = Math.exp(-sincePulse / 0.12)
  const g = ctx.createRadialGradient(LEAD_X, CONTACT_Y, 0, LEAD_X, CONTACT_Y, 60)
  g.addColorStop(0, rgba(FIELD, 0.15 + 0.55 * bloom))
  g.addColorStop(1, rgba(FIELD, 0))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(LEAD_X, CONTACT_Y, 60, 0, Math.PI * 2)
  ctx.fill()

  // The nerve: a sheath around the three fibers.
  ctx.fillStyle = 'rgba(40,58,120,0.32)'
  ctx.strokeStyle = 'rgba(110,130,200,0.35)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.roundRect(X0 - 14, 206, X1 - X0 + 28, 152, 40)
  ctx.fill()
  ctx.stroke()

  ctx.font = '500 12px "JetBrains Mono", ui-monospace, monospace'
  ctx.textBaseline = 'middle'
  for (const f of FIBERS) {
    ctx.lineCap = 'round'
    ctx.strokeStyle = rgba(f.color, 0.42)
    ctx.lineWidth = f.width
    if (f.internode) {
      for (let x = firstNode(f); x < X1; x += f.internode) {
        const a = Math.max(X0, x + 3.5)
        const b = Math.min(X1, x + f.internode - 3.5)
        if (b <= a) continue
        ctx.beginPath()
        ctx.moveTo(a, f.y)
        ctx.lineTo(b, f.y)
        ctx.stroke()
      }
    } else {
      ctx.beginPath()
      ctx.moveTo(X0, f.y)
      ctx.lineTo(X1, f.y)
      ctx.stroke()
    }
    ctx.fillStyle = rgba(f.color, 0.9)
    ctx.fillText(f.name, X0 - 30, f.y)

    // Spikes from this pulse and the ones before it (slow C spikes are still on their way).
    for (let k = 0; k < 8; k++) {
      const age = t - (Math.floor(t / PERIOD) - k) * PERIOD - 0.04
      if (age < 0) continue
      const reach = f.speed * age
      if (reach > Math.max(LEAD_X - X0, X1 - LEAD_X) + 40) continue
      // Where the pulse started them, a brief flash.
      if (age < 0.35) {
        ctx.fillStyle = rgba(f.color, 0.8 * (1 - age / 0.35))
        ctx.beginPath()
        ctx.arc(LEAD_X, f.y, f.width + 6, 0, Math.PI * 2)
        ctx.fill()
      }
      for (const dir of [-1, 1]) {
        const front = LEAD_X + dir * reach
        if (front < X0 - 20 || front > X1 + 20) continue
        if (f.internode) {
          // Saltatory: the nodes the spike has just reached light up, then fade behind it.
          for (let x = firstNode(f); x <= X1; x += f.internode) {
            const behind = (front - x) * dir
            if (behind < 0 || behind > f.internode * 2.2 || x < X0) continue
            const a = 1 - behind / (f.internode * 2.2)
            ctx.fillStyle = rgba(f.color, a)
            ctx.beginPath()
            ctx.arc(x, f.y, f.width * 0.55 + 3 * a, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = rgba('#ffffff', 0.75 * a * a)
            ctx.beginPath()
            ctx.arc(x, f.y, f.width * 0.3, 0, Math.PI * 2)
            ctx.fill()
          }
        } else {
          // Continuous: a short comet with a tail.
          const tail = ctx.createLinearGradient(front, 0, front - dir * 34, 0)
          tail.addColorStop(0, rgba(f.color, 1))
          tail.addColorStop(1, rgba(f.color, 0))
          ctx.strokeStyle = tail
          ctx.lineWidth = f.width + 2.5
          ctx.beginPath()
          ctx.moveTo(front, f.y)
          ctx.lineTo(front - dir * 34, f.y)
          ctx.stroke()
          ctx.fillStyle = '#ffffff'
          ctx.beginPath()
          ctx.arc(front, f.y, 2.2, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }
  }

  // The lead, on top: shaft and four ring contacts, one active.
  ctx.fillStyle = '#dbe4ff'
  ctx.beginPath()
  ctx.roundRect(LEAD_X - 7, -12, 14, 196, 7)
  ctx.fill()
  for (const y of [92, 116, 146, 170]) {
    ctx.fillStyle = y === CONTACT_Y ? '#ffb020' : '#9fb2ff'
    ctx.beginPath()
    ctx.roundRect(LEAD_X - 10, y - 5, 20, 10, 3)
    ctx.fill()
  }
  ctx.fillStyle = 'rgba(154,165,192,0.9)'
  ctx.fillText('lead', LEAD_X + 18, 30)
  ctx.fillText('nerve', X1 - 40, 222)
}

export function startFieldFiber(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const still = window.matchMedia('(prefers-reduced-motion: reduce)')
  let visible = true
  let frame = 0

  const fit = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = canvas.clientWidth
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(w * (H / W) * dpr)
    ctx.setTransform((canvas.width / W), 0, 0, canvas.height / H, 0, 0)
  }
  // A still frame chosen so every fiber shows a spike on its way.
  const paintStill = () => draw(ctx, 3 * PERIOD + 0.62)
  const loop = (now: number) => {
    frame = 0
    draw(ctx, now / 1000)
    if (visible && !still.matches) frame = requestAnimationFrame(loop)
  }
  const restart = () => {
    cancelAnimationFrame(frame)
    frame = 0
    if (still.matches) paintStill()
    else if (visible) frame = requestAnimationFrame(loop)
  }

  new ResizeObserver(() => {
    fit()
    if (still.matches || !visible) paintStill()
  }).observe(canvas)
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting
    restart()
  }).observe(canvas)
  still.addEventListener('change', restart)
  fit()
  restart()
}
