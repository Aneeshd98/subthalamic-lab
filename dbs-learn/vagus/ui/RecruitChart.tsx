import { useLayoutEffect, useRef, useState } from 'react'

export interface Curve {
  name: string
  color: string
  /** Share recruited (0–1) at each amplitude in `amps`. */
  y: number[]
  dashed?: boolean
}

const TICKS = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20]

/** Recruitment against amplitude on a log axis, in the course's chart style. */
export function RecruitChart({ amps, curves, at, label }: { amps: number[]; curves: Curve[]; at: number; label: string }) {
  const ref = useRef<HTMLElement>(null)
  const [fw, setFw] = useState(560)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => el.clientWidth > 0 && setFw(Math.round(el.clientWidth))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const w = Math.max(260, fw)
  const h = Math.round(Math.min(260, Math.max(170, w * 0.42)))
  const L = 42,
    R = 12,
    T = 12,
    B = 34
  const pw = w - L - R,
    ph = h - T - B
  const lx0 = Math.log10(amps[0] / 1000),
    lx1 = Math.log10(amps.at(-1)! / 1000)
  const X = (ma: number) => L + ((Math.log10(ma) - lx0) / (lx1 - lx0)) * pw
  const Y = (v: number) => T + (1 - v) * ph
  const ticks = TICKS.filter((t) => Math.log10(t) >= lx0 - 1e-9 && Math.log10(t) <= lx1 + 1e-9).filter((t) => w > 420 || ![0.2, 2, 20].includes(t))
  return (
    <figure className="chart" ref={ref}>
      <figcaption>
        <span>{label}</span>
        <span className="legend">
          {curves.map((c) => (
            <span key={c.name}>
              <i style={{ background: c.color }} />
              {c.name}
            </span>
          ))}
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${label} against stimulus amplitude: ${curves.map((c) => c.name).join(', ')}`}>
        <g className="grid">
          {[0, 0.25, 0.5, 0.75, 1].map((v) => (
            <line key={v} x1={L} x2={L + pw} y1={Y(v)} y2={Y(v)} />
          ))}
          {ticks.map((t) => (
            <line key={t} x1={X(t)} x2={X(t)} y1={T} y2={T + ph} />
          ))}
        </g>
        {[0, 0.5, 1].map((v) => (
          <text key={v} className="tick" x={L - 8} y={Y(v) + 3.5} textAnchor="end">
            {v * 100}%
          </text>
        ))}
        {ticks.map((t) => (
          <text key={t} className="tick" x={X(t)} y={T + ph + 15} textAnchor="middle">
            {t}
          </text>
        ))}
        {curves.map((c) => (
          <path
            key={c.name}
            d={'M' + c.y.map((v, i) => `${X(amps[i] / 1000).toFixed(1)},${Y(v).toFixed(1)}`).join('L')}
            fill="none"
            stroke={c.color}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeDasharray={c.dashed ? '6 5' : undefined}
          />
        ))}
        <line className="vline" x1={X(at / 1000)} x2={X(at / 1000)} y1={T} y2={T + ph} />
        <text className="axis-label" x={L + pw / 2} y={h - 2} textAnchor="middle">
          Stimulus amplitude (mA, log scale)
        </text>
      </svg>
    </figure>
  )
}
