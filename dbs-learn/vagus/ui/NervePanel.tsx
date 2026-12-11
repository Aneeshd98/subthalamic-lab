import { useEffect, useRef, useState } from 'react'
import { Activity, RotateCcw, Zap } from 'lucide-react'
import type { Config } from '../sim/electrode'
import type { Nerve } from '../sim/nerve'
import type { Recruitment } from '../sim/population'
import type { NerveScene } from '../three/NerveScene'
import { NerveSection, TYPE_COLOR } from './NerveSection'

const webglOk = () => {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

/** The nerve inside the cuff: a 3D segment with travelling spikes, or the cross-section. */
export function NervePanel({ nerve, rec, config, stale }: { nerve: Nerve; rec: Recruitment | null; config: Config; stale: boolean }) {
  const [webgl] = useState(webglOk)
  const [view, setView] = useState<'3d' | 'section'>(webgl ? '3d' : 'section')
  const [failed, setFailed] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<NerveScene | null>(null)
  const show3d = view === '3d' && webgl && !failed

  // The latest inputs, for a scene that finishes loading after they were set.
  const latest = useRef({ nerve, rec, config })
  latest.current = { nerve, rec, config }
  const [ready, setReady] = useState(false)

  // Three.js loads only when the 3D view is first shown, so the lab opens quickly.
  useEffect(() => {
    if (!show3d || !host.current) return
    let cancelled = false
    const el = host.current
    import('../three/NerveScene')
      .then(({ NerveScene }) => {
        if (cancelled) return
        scene.current = new NerveScene(el)
        const { nerve, rec, config } = latest.current
        scene.current.update(nerve, rec, config)
        setReady(true)
      })
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
      scene.current?.dispose()
      scene.current = null
      setReady(false)
    }
  }, [show3d])
  useEffect(() => {
    if (ready) scene.current?.update(nerve, rec, config)
  }, [ready, nerve, rec, config])

  return (
    <section className="card section-card" aria-labelledby="sec-h">
      <div className="card-head">
        <div className="card-title">
          <span className="icon-tile">
            <Activity size={17} />
          </span>
          <h2 id="sec-h">Inside the cuff</h2>
        </div>
        {webgl && !failed && (
          <div className="seg" role="group" aria-label="Nerve view">
            <button type="button" aria-pressed={view === '3d'} onClick={() => setView('3d')}>
              3D
            </button>
            <button type="button" aria-pressed={view === 'section'} onClick={() => setView('section')}>
              Cross-section
            </button>
          </div>
        )}
      </div>
      <div className="card-body">
        {show3d ? (
          <div className="nerve3d">
            <div className="nerve-host" ref={host} data-ready={ready || undefined} role="img" aria-label="3D nerve segment inside the cuff. Spikes leave the cathode; blocked spikes fade where they are stopped." style={{ opacity: stale ? 0.6 : 1 }} />
            <span className="end-label left">← toward brain</span>
            <span className="end-label right">toward organs →</span>
            <div className="nerve-tools">
              <button type="button" className="btn small" onClick={() => scene.current?.pulse()}>
                <Zap size={14} /> Replay pulse
              </button>
              <button type="button" className="icon-btn" aria-label="Reset view" onClick={() => scene.current?.resetView()}>
                <RotateCcw size={15} />
              </button>
            </div>
          </div>
        ) : (
          <NerveSection nerve={nerve} rec={rec} stale={stale} />
        )}
        {show3d && (
          <div className="section-key">
            <span>
              <i className="swatch" style={{ background: 'var(--stim)' }} /> cathode
            </span>
            <span>
              <i className="swatch" style={{ background: '#6b7fd7' }} /> anode
            </span>
            <span>
              <i className="swatch" style={{ background: 'var(--muted)' }} /> unused contact
            </span>
          </div>
        )}
        <p className="note">
          {nerve.fascicles.length} fascicles, {(nerve.radius * 20).toFixed(1)} mm across. Each fiber stands for many of its type: <b style={{ color: TYPE_COLOR.A }}>A</b> (laryngeal motor and sensory),{' '}
          <b style={{ color: TYPE_COLOR.B }}>B</b> (cardiac) and <b style={{ color: TYPE_COLOR.C }}>C</b> (sensory, about 80% of the nerve).
          {show3d && ' In 3D the cross-section is drawn 3× wider than life, and spike speeds are compressed so all three types fit on screen (real A spikes are about 80 times faster than C). Drag to turn the nerve.'}
        </p>
      </div>
    </section>
  )
}
