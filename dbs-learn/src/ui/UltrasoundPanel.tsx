import { useMemo, useState } from 'react'
import { Flame, Minus, Plus, RotateCcw } from 'lucide-react'
import { useLab } from '../app/lab'
import { AIM_LIMIT, CAPSULE_ML, LEVELS, VC_AP, effect, fusPatient, landing, severity, zoneRadius, type Effect, type Level, type Spot, type When } from '../sim/ultrasound'
import { ToolHead } from './panels'

interface Shot {
  level: Level
  aim: Spot
  at: Spot
}

/** Axial schematic of the left thalamus seen from above: anterior up, lateral to the left. */
const MM = 21,
  C = 120
const px = (s: Spot): [number, number] => [C - s.ml * MM, C - s.ap * MM]
const mm = (v: number) => {
  const r = Math.round(v * 10) / 10
  return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r).toFixed(1)
}
const describe = (e: Effect) => {
  const parts = [`tremor ${Math.round(e.tremor * 100)}%`]
  if (e.paresthesia >= 0.1) parts.push(`${severity(e.paresthesia)} tingling`)
  if (e.weakness >= 0.1) parts.push(`${severity(e.weakness)} weakness`)
  if (e.unsteady >= 0.1) parts.push(`${severity(e.unsteady)} unsteadiness`)
  return parts.join(' · ')
}

function FusMap({ shots, aim, when, best }: { shots: Shot[]; aim: Spot; when: When; best: Spot | null }) {
  const [ax, ay] = px(aim)
  const lesion = shots.find((s) => s.level === 'lesion')
  const [vcx, vcy] = px({ ap: VC_AP - 2, ml: 0.2 })
  const capX = C - CAPSULE_ML * MM
  return (
    <svg className="fus-map" viewBox="0 0 240 240" role="img" aria-label="Axial view of the left thalamus with the aim, thermometry spots and any lesion">
      <rect x={0} y={0} width={240} height={240} className="fus-bg" />
      <path d={`M${capX} 0 L${capX - 14} 240 L0 240 L0 0 Z`} className="fus-capsule" />
      <text x={capX - 32} y={178} className="fus-name" transform={`rotate(-86 ${capX - 32} 178)`} textAnchor="middle">
        Internal capsule
      </text>
      <ellipse cx={vcx} cy={vcy} rx={3 * MM} ry={2 * MM} className="fus-vc" />
      <text x={vcx} y={vcy + 4} textAnchor="middle" className="fus-name">
        Vc · sensory
      </text>
      <ellipse cx={C - 0.1 * MM} cy={C} rx={2.5 * MM} ry={2.3 * MM} className="fus-vim" />
      <text x={C + 2.6 * MM} y={C - 1.9 * MM} textAnchor="middle" className="fus-name">
        VIM
      </text>
      <g className="fus-planned">
        <line x1={C - 5} x2={C + 5} y1={C} y2={C} />
        <line x1={C} x2={C} y1={C - 5} y2={C + 5} />
      </g>
      {shots.map((s, i) => {
        const [x, y] = px(s.at)
        const last = i === shots.length - 1
        if (s.level === 'lesion') {
          return (
            <g key={i}>
              <circle cx={x} cy={y} r={zoneRadius('lesion', when === 'during' ? 'day1' : when) * MM} className="fus-oedema" />
              <circle cx={x} cy={y} r={LEVELS.lesion.radius * MM} className="fus-lesion" />
            </g>
          )
        }
        return <circle key={i} cx={x} cy={y} r={s.level === 'test' ? LEVELS.test.radius * MM : 0.6 * MM} className={'fus-heat ' + s.level + (last && !lesion ? ' last' : '')} />
      })}
      {best && (
        <g className="fus-best">
          <path d={`M${px(best)[0]} ${px(best)[1] - 6} l6 6 l-6 6 l-6 -6 Z`} />
        </g>
      )}
      {!lesion && (
        <g className="fus-aim">
          <circle cx={ax} cy={ay} r={7} />
          <line x1={ax - 12} x2={ax - 4} y1={ay} y2={ay} />
          <line x1={ax + 4} x2={ax + 12} y1={ay} y2={ay} />
          <line x1={ax} x2={ax} y1={ay - 12} y2={ay - 4} />
          <line x1={ax} x2={ax} y1={ay + 4} y2={ay + 12} />
        </g>
      )}
      <text x={C} y={13} textAnchor="middle" className="fus-axis">
        Anterior
      </text>
      <text x={C} y={234} textAnchor="middle" className="fus-axis">
        Posterior
      </text>
      <text x={5} y={C - 6} className="fus-axis">
        Lat
      </text>
      <text x={235} y={C - 6} textAnchor="end" className="fus-axis">
        Med
      </text>
      <g className="fus-scale">
        <line x1={196} x2={196 + 2 * MM} y1={212} y2={212} />
        <text x={196 + MM} y={206} textAnchor="middle">
          2 mm
        </text>
      </g>
    </svg>
  )
}

export function UltrasoundPanel() {
  const l = useLab()
  const seed = l.subject?.seed ?? l.seed
  const patient = useMemo(() => fusPatient(seed), [seed])
  const [state, setState] = useState<{ seed: number; shots: Shot[]; aim: Spot; when: When }>({ seed, shots: [], aim: { ap: 0, ml: 0 }, when: 'day1' })
  // A new virtual patient starts a new procedure.
  const current = state.seed === seed ? state : { seed, shots: [], aim: { ap: 0, ml: 0 }, when: 'day1' as When }
  const { shots, aim, when } = current
  const update = (patch: Partial<typeof current>) => setState({ ...current, ...patch })
  const lesion = shots.find((s) => s.level === 'lesion')
  const last = shots.at(-1)
  const shown: Effect = lesion ? effect(patient, lesion.at, 'lesion', when) : last ? effect(patient, last.at, last.level) : { tremor: 1, paresthesia: 0, weakness: 0, unsteady: 0 }
  const move = (key: keyof Spot, d: number) => update({ aim: { ...aim, [key]: Math.max(-AIM_LIMIT, Math.min(AIM_LIMIT, Math.round((aim[key] + d) * 2) / 2)) } })
  const sonicate = (level: Level) => update({ shots: [...shots, { level, aim, at: landing(patient, aim) }], when: 'day1' })
  const caption = lesion ? (when === 'day1' ? 'The day after the lesion' : 'Three months after the lesion') : last ? `During the last ${LEVELS[last.level].label.toLowerCase()} sonication` : 'Before any sonication'
  const metric = (label: string, v: number) => (
    <div className={'metric' + (v >= 0.4 ? ' warn' : '')}>
      <small>{label}</small>
      <b>{severity(v)}</b>
    </div>
  )
  return (
    <div className="tool">
      <ToolHead icon={<Flame size={15} />} tone="stim" title="Focused ultrasound · left VIM">
        {shots.length > 0 && (
          <button className="btn ghost" onClick={() => update({ shots: [], aim: { ap: 0, ml: 0 }, when: 'day1' })}>
            <RotateCcw size={14} /> New procedure
          </button>
        )}
      </ToolHead>
      <div className="tool-body">
        <div className="fus">
          <FusMap shots={shots} aim={aim} when={when} best={lesion ? patient.best : null} />
          <div className="fus-controls">
            {(
              [
                ['ap', 'Posterior', 'Anterior', 'Aim forward or back'],
                ['ml', 'Medial', 'Lateral', 'Aim inward or outward'],
              ] as [keyof Spot, string, string, string][]
            ).map(([key, minus, plus, label]) => (
              <div key={key} className="fus-axis-row" role="group" aria-label={label}>
                <button className="icon-btn" disabled={!!lesion || aim[key] <= -AIM_LIMIT} aria-label={`Aim 0.5 mm ${minus.toLowerCase()}`} onClick={() => move(key, -0.5)}>
                  <Minus size={15} />
                </button>
                <output aria-live="polite">
                  <small>{key === 'ap' ? 'Ant / post' : 'Lat / med'}</small>
                  {mm(aim[key])} mm
                </output>
                <button className="icon-btn" disabled={!!lesion || aim[key] >= AIM_LIMIT} aria-label={`Aim 0.5 mm ${plus.toLowerCase()}`} onClick={() => move(key, 0.5)}>
                  <Plus size={15} />
                </button>
              </div>
            ))}
            <div className="fus-shots">
              {(['align', 'test', 'lesion'] as Level[]).map((level) => (
                <button key={level} className={'btn' + (level === 'lesion' ? ' primary' : '')} disabled={!!lesion} onClick={() => sonicate(level)}>
                  {LEVELS[level].label} · ≈{LEVELS[level].celsius} °C
                </button>
              ))}
            </div>
            {lesion && (
              <div className="seg" role="group" aria-label="Time after the lesion">
                {(['day1', 'month3'] as When[]).map((w) => (
                  <button key={w} aria-pressed={when === w} onClick={() => update({ when: w })}>
                    {w === 'day1' ? 'Day after' : '3 months'}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <p className="fus-caption">{caption}</p>
        <div className="metrics">
          <div className="metric">
            <small>Tremor vs baseline</small>
            <b>
              {Math.round(shown.tremor * 100)}
              <em>%</em>
            </b>
          </div>
          {metric('Tingling (Vc)', shown.paresthesia)}
          {metric('Weakness or speech (capsule)', shown.weakness)}
          {metric('Unsteadiness', shown.unsteady)}
        </div>
        {shots.length > 0 && (
          <ol className="fus-log" aria-label="Sonications">
            {shots.map((s, i) => (
              <li key={i}>
                <b>{LEVELS[s.level].label}</b> aimed {mm(s.aim.ap)} / {mm(s.aim.ml)} mm, heat landed {mm(s.at.ap)} / {mm(s.at.ml)} mm
                {s.level === 'align' ? ' · no clinical effect' : s.level === 'test' ? ' · ' + describe(effect(patient, s.at, 'test')) + ' (reversible)' : ' · permanent'}
              </li>
            ))}
          </ol>
        )}
        <p className="note">
          The cross is the planned target and the ring is your aim; positions are millimetres anterior and lateral of the plan. Coloured circles are where MR thermometry saw the heat land, which can differ from the aim. Tests are reversible; the lesion is permanent, and its dashed ring of swelling sets the side effects the day after. After the lesion the diamond shows this patient’s hidden best spot. Schematic geometry and effect sizes: a teaching model, not treatment planning.
        </p>
      </div>
    </div>
  )
}
