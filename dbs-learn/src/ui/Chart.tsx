import { useId, useLayoutEffect, useRef, useState } from 'react'

export interface Series {
  name: string
  y: ArrayLike<number>
  color: string
  dashed?: boolean
  fill?: boolean
  width?: number
}
export interface Band {
  from: number
  to: number
  color: string
  label?: string
  labelColor?: string
}

/** Approximate width of a 10.5 px monospace label, for keeping it inside the plot. */
const monoWidth = (text: string) => text.length * 6.4

const niceStep = (span: number, target: number) => {
  const raw = span / target,
    mag = 10 ** Math.floor(Math.log10(raw))
  return [1, 2, 5, 10].map((m) => m * mag).find((m) => m >= raw)!
}
const superscript = (n: number) =>
  (n < 0 ? '⁻' : '') + String(Math.abs(n)).replace(/\d/g, (c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c])

/** SVG chart with min/max decimation so short events survive at any width. */
export function Chart({
  series,
  x0,
  x1,
  xLabel,
  yLabel,
  log = false,
  yRange,
  bands = [],
  vlines = [],
  markers = [],
  zero = false,
  height = 190,
  unit = '',
}: {
  series: Series[]
  x0: number
  x1: number
  xLabel: string
  yLabel: string
  log?: boolean
  yRange?: [number, number]
  bands?: Band[]
  vlines?: { at: number; label?: string }[]
  markers?: { x: number; y: number; label: string; color: string }[]
  zero?: boolean
  height?: number
  unit?: string
}) {
  const id = useId().replace(/:/g, '')
  // Draw at the figure's real width, so tick and label text keeps its CSS size
  // instead of shrinking with a fixed viewBox on narrow cards.
  const figure = useRef<HTMLElement>(null)
  const [fw, setFw] = useState(680)
  useLayoutEffect(() => {
    const el = figure.current
    if (!el) return
    const measure = () => el.clientWidth > 0 && setFw(Math.round(el.clientWidth))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // A chart can mount while hidden (zero width) and be shown by a parent re-render, such as switching
  // lesson tabs. The observer's update would land a frame late, painting one frame at the default width
  // with shrunken text: measure on every render as well, before the browser paints. It only sets state
  // when the width differs, so it settles at once.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const cw = figure.current?.clientWidth ?? 0
    if (cw > 0 && Math.round(cw) !== fw) setFw(Math.round(cw))
  })
  const w = Math.max(240, fw),
    // Height still follows width (within limits), so wide cards keep their tall charts.
    h = Math.round(height * Math.min(1.4, Math.max(0.75, w / 680))),
    L = 50,
    R = 14,
    T = 16,
    B = 34
  const pw = w - L - R,
    ph = h - T - B
  const tf = (v: number) => (log ? Math.log10(Math.max(v, 1e-6)) : v)
  let lo = Infinity,
    hi = -Infinity
  for (const s of series)
    for (let i = 0; i < s.y.length; i++) {
      const v = tf(s.y[i])
      if (Number.isFinite(v)) {
        lo = Math.min(lo, v)
        hi = Math.max(hi, v)
      }
    }
  if (yRange) [lo, hi] = [tf(yRange[0]), tf(yRange[1])]
  if (!Number.isFinite(lo)) [lo, hi] = [0, 1]
  if (zero && !log) {
    lo = Math.min(lo, 0)
    hi = Math.max(hi, 0)
  }
  if (hi - lo < 1e-9) hi = lo + 1
  if (log) {
    lo = Math.floor(lo)
    hi = Math.ceil(hi)
  } else if (!yRange) {
    const pad = (hi - lo) * 0.1
    lo -= pad
    hi += pad
  }
  const X = (x: number) => L + ((x - x0) / (x1 - x0)) * pw
  const Y = (v: number) => T + ((hi - tf(v)) / (hi - lo)) * ph
  const Yraw = (t: number) => T + ((hi - t) / (hi - lo)) * ph
  // Non-finite values (NaN) are gaps: the line breaks there.
  const points = (s: Series) => {
    const n = s.y.length
    const step = Math.max(1, Math.floor(n / pw))
    const runs: [number, number][][] = [[]]
    for (let i = 0; i < n; i += step) {
      let mn = -1,
        mx = -1
      for (let j = i; j < Math.min(n, i + step); j++) {
        if (!Number.isFinite(s.y[j])) continue
        if (mn < 0 || s.y[j] < s.y[mn]) mn = j
        if (mx < 0 || s.y[j] > s.y[mx]) mx = j
      }
      if (mn < 0) {
        if (runs.at(-1)!.length) runs.push([])
        continue
      }
      for (const k of mn === mx ? [mn] : mn < mx ? [mn, mx] : [mx, mn])
        runs.at(-1)!.push([X(x0 + ((x1 - x0) * k) / Math.max(1, n - 1)), Math.max(T, Math.min(T + ph, Y(s.y[k])))])
    }
    return runs.filter((r) => r.length >= 2)
  }
  const xStep = niceStep(x1 - x0, w < 420 ? 4 : 6)
  const xTicks: number[] = []
  for (let v = Math.ceil(x0 / xStep - 1e-9) * xStep; v <= x1 + 1e-9; v += xStep) xTicks.push(+(Math.round(v / xStep) * xStep).toFixed(6))
  const yTicks: number[] = []
  if (log) for (let v = lo; v <= hi; v++) yTicks.push(v)
  else {
    const step = niceStep(hi - lo, 4)
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) yTicks.push(+v.toFixed(6))
  }
  // Marker labels: placed beside their point on whichever side has room (clamped inside the plot when
  // neither does), then nudged a line down or up if they would cover an earlier one (e.g. OFF and ON
  // peaks a few hertz apart). Widths are estimated from the 11 px monospace text.
  const markerLabels: { x: number; y: number; end: boolean; from: number; to: number }[] = []
  for (const m of markers) {
    const width = m.label.length * 6.7 + 4
    const px = X(m.x)
    let end = px + 9 + width > L + pw && px - 9 - width >= L
    let x = end ? px - 9 : px + 9
    if (!end && x + width > L + pw) {
      end = true
      x = Math.max(L + width, Math.min(L + pw, px + 9 + width))
    }
    const [from, to] = end ? [x - width, x] : [x, x + width]
    const y0 = Math.max(T + 10, Y(m.y) - 8)
    const hits = (y: number) => markerLabels.some((q) => Math.abs(q.y - y) < 13 && from < q.to && q.from < to)
    const y = [0, 14, -14, 28, -28, 42].map((d) => y0 + d).find((v) => v >= T + 10 && v <= T + ph - 2 && !hits(v)) ?? y0
    markerLabels.push({ x, y, end, from, to })
  }
  const fmtY = (v: number) => (log ? '10' + superscript(v) : Math.abs(v) >= 100 ? v.toFixed(0) : +v.toFixed(2) + '')
  return (
    <figure className="chart" ref={figure}>
      <figcaption>
        <span>{yLabel}</span>
        {series.length > 0 && (
          <span className="legend">
            {series.map((s) => (
              <span key={s.name}>
                <i style={{ background: s.color }} />
                {s.name}
              </span>
            ))}
          </span>
        )}
      </figcaption>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${yLabel} against ${xLabel}: ${series.map((s) => s.name).join(', ')}`}>
        <defs>
          {series.map((s, i) => (
            <linearGradient key={i} id={`${id}-g${i}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={s.color} stopOpacity="0.28" />
              <stop offset="1" stopColor={s.color} stopOpacity="0.02" />
            </linearGradient>
          ))}
          <clipPath id={`${id}-clip`}>
            <rect x={L} y={T} width={pw} height={ph} />
          </clipPath>
        </defs>
        {bands.map((b, i) => (
          <g key={i}>
            <rect x={Math.max(L, X(b.from))} y={T} width={Math.max(1, Math.min(L + pw, X(b.to)) - Math.max(L, X(b.from)))} height={ph} fill={b.color} />
            {b.label && (
              <text className="band-label" x={Math.min(Math.max(L, X(b.from)) + 6, L + pw - 4 - monoWidth(b.label))} y={T + ph - 7} fill={b.labelColor ?? 'currentColor'}>
                {b.label}
              </text>
            )}
          </g>
        ))}
        <g className="grid">
          {yTicks.map((v) => (
            <line key={'y' + v} x1={L} x2={L + pw} y1={Yraw(v)} y2={Yraw(v)} />
          ))}
          {xTicks.map((v) => (
            <line key={'x' + v} x1={X(v)} x2={X(v)} y1={T} y2={T + ph} />
          ))}
        </g>
        {zero && !log && lo < 0 && hi > 0 && <line x1={L} x2={L + pw} y1={Yraw(0)} y2={Yraw(0)} stroke="var(--muted)" strokeOpacity="0.5" />}
        {yTicks.map((v) => (
          <text key={'yt' + v} className="tick" x={L - 8} y={Yraw(v) + 3.5} textAnchor="end">
            {fmtY(v)}
          </text>
        ))}
        {xTicks.map((v) => (
          <text key={'xt' + v} className="tick" x={X(v)} y={T + ph + 15} textAnchor="middle">
            {+v.toFixed(3)}
            {unit}
          </text>
        ))}
        {vlines.map((v, i) => (
          <g key={i}>
            <line className="vline" x1={X(v.at)} x2={X(v.at)} y1={T} y2={T + ph} />
            {v.label && (
              // Near the right edge the label goes to the left of its line, so it stays inside the plot.
              <text className="vline-label" {...(X(v.at) + 5 + monoWidth(v.label) > L + pw ? { x: X(v.at) - 5, textAnchor: 'end' } : { x: X(v.at) + 5 })} y={T + 12}>
                {v.label}
              </text>
            )}
          </g>
        ))}
        <g clipPath={`url(#${id}-clip)`}>
          {series.map((s, i) => {
            const runs = points(s)
            if (!runs.length) return null
            const p = runs[0]
            const d = runs.map((r) => 'M' + r.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join('L')).join('')
            return (
              <g key={s.name}>
                {s.fill && runs.length === 1 && <path d={`${d}L${p.at(-1)![0].toFixed(1)},${T + ph}L${p[0][0].toFixed(1)},${T + ph}Z`} fill={`url(#${id}-g${i})`} />}
                <path d={d} fill="none" stroke={s.color} strokeWidth={s.width ?? 1.7} strokeLinejoin="round" strokeDasharray={s.dashed ? '6 5' : undefined} />
              </g>
            )
          })}
        </g>
        {markers.map((m, i) => (
          <g key={i}>
            <circle cx={X(m.x)} cy={Y(m.y)} r={4.5} fill={m.color} stroke="var(--surface)" strokeWidth={2} />
            <text className="marker-label" x={markerLabels[i].x} y={markerLabels[i].y} fill={m.color} textAnchor={markerLabels[i].end ? 'end' : 'start'}>
              {m.label}
            </text>
          </g>
        ))}
        <text className="axis-label" x={L + pw / 2} y={h - 2} textAnchor="middle">
          {xLabel}
        </text>
      </svg>
    </figure>
  )
}
