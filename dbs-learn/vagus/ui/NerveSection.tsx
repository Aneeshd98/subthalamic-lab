import type { Nerve } from '../sim/nerve'
import type { Recruitment } from '../sim/population'

export const TYPE_COLOR = { A: 'var(--primary)', B: 'var(--sense)', C: 'var(--beta)' } as const
const DOT = { A: 0.0062, B: 0.0046, C: 0.0034 } // cm, drawn larger than life so each sample is visible

/**
 * The nerve in cross-section inside the cuff. Each dot is a sampled fiber: filled when its spike
 * leaves both ways, half-filled when it leaves one way only (top half: toward the brain; bottom
 * half: toward the organs), hollow when silent or blocked.
 */
export function NerveSection({ nerve, rec, stale }: { nerve: Nerve; rec: Recruitment | null; stale: boolean }) {
  const R = nerve.cuffRadius + 0.02
  return (
    <figure className="nerve-section" aria-label="Nerve cross-section">
      <svg viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`} role="img" aria-label={`Cross-section with ${nerve.fascicles.length} fascicles and ${nerve.fibers.length} sampled fibers`} style={{ opacity: stale ? 0.55 : 1 }}>
        <circle r={nerve.cuffRadius + 0.006} fill="none" stroke="var(--stim)" strokeWidth={0.008} />
        <circle r={nerve.radius} fill="var(--surface-2)" stroke="var(--line)" strokeWidth={0.003} />
        {nerve.fascicles.map((f, i) => (
          <circle key={i} cx={f.x} cy={f.y} r={f.radius} fill="var(--surface)" stroke="var(--muted)" strokeOpacity={0.6} strokeWidth={0.0025} />
        ))}
        {nerve.fascicles.map((f, i) =>
          f.kind === 'mixed' ? null : (
            <text key={'l' + i} x={f.x} y={f.y - f.radius - 0.005} textAnchor="middle" className="fascicle-label">
              {f.kind === 'laryngeal' ? 'larynx' : 'heart'}
            </text>
          ),
        )}
        {nerve.fibers.map((f, i) => {
          const o = rec?.fibers[i]
          const r = DOT[f.type]
          const c = TYPE_COLOR[f.type]
          return (
            <g key={i}>
              <circle cx={f.x} cy={f.y} r={r} fill={o?.up && o?.down ? c : 'var(--surface)'} stroke={c} strokeWidth={0.0016} />
              {o && o.up !== o.down && <path d={`M${f.x - r},${f.y}A${r},${r} 0 0 ${o.up ? 1 : 0} ${f.x + r},${f.y}Z`} fill={c} />}
            </g>
          )
        })}
      </svg>
      <figcaption className="section-key">
        {(['A', 'B', 'C'] as const).map((t) => (
          <span key={t}>
            <svg width="12" height="12" viewBox="-6 -6 12 12" aria-hidden="true">
              <circle r="5" fill={TYPE_COLOR[t]} />
            </svg>
            {t === 'A' ? 'A fibers' : t === 'B' ? 'B fibers' : 'C fibers'}
          </span>
        ))}
        <span>
          <svg width="12" height="12" viewBox="-6 -6 12 12" aria-hidden="true">
            <circle r="5" fill="var(--ink-2)" />
          </svg>
          both ways
        </span>
        <span>
          <svg width="12" height="12" viewBox="-6 -6 12 12" aria-hidden="true">
            <circle r="5" fill="none" stroke="var(--ink-2)" />
            <path d="M-5,0A5,5 0 0 1 5,0Z" fill="var(--ink-2)" />
          </svg>
          toward brain only
        </span>
        <span>
          <svg width="12" height="12" viewBox="-6 -6 12 12" aria-hidden="true">
            <circle r="5" fill="none" stroke="var(--ink-2)" />
            <path d="M-5,0A5,5 0 0 0 5,0Z" fill="var(--ink-2)" />
          </svg>
          toward organs only
        </span>
        <span>
          <svg width="12" height="12" viewBox="-6 -6 12 12" aria-hidden="true">
            <circle r="5" fill="none" stroke="var(--ink-2)" />
          </svg>
          silent
        </span>
      </figcaption>
    </figure>
  )
}
