import { useEffect, useState } from 'react'
import { ArrowRight, ChevronRight, CircleCheck, FlaskConical, GraduationCap, LayoutGrid } from 'lucide-react'
import { lessons, modules, moduleOf } from '../course/content'
import { CODE_FORMAT, useIdList } from '../app/progress'
import { ProgressCode } from '../../src/ui/ProgressCode'
import { FreeLab } from './FreeLab'
import { LessonView } from './Lesson'

function Mark() {
  return (
    <span className="brand-mark vagus-mark" aria-hidden="true">
      <svg width="20" height="20" viewBox="0 0 20 20">
        <rect x="1" y="8.6" width="18" height="2.8" rx="1.4" fill="#d6f5f3" />
        <rect x="7" y="5.5" width="6" height="9" rx="1.6" fill="none" stroke="#ffb020" strokeWidth="1.8" />
        <circle cx="16" cy="10" r="1.5" fill="#ffb020" />
      </svg>
    </span>
  )
}

const pad = (n: number) => String(n).padStart(2, '0')
const route = () => window.location.hash.replace(/^#\/?/, '').split('/')

function CourseMap({ done, passed, resume, onRestore }: { done: string[]; passed: string[]; resume: string; onRestore: (ids: string[]) => void }) {
  return (
    <>
      <div className="hero">
        <div>
          <div className="eyebrow">Learning path</div>
          <h1>Course map</h1>
          <p>Five modules on how a cuff on the vagus nerve chooses which fibers fire and which way their spikes travel. Each module ends with a practical on a subject you have not seen, graded against the simulation.</p>
        </div>
      </div>
      <div className="map-grid">
        <div className="modules">
          {modules.map((m, i) => {
            const n = m.lessons.filter((l) => done.includes(l.id)).length
            return (
              <article key={m.id} className="card module-card">
                <div className="module-top">
                  <span className="icon-tile mono">{pad(i + 1)}</span>
                  <div>
                    <small>
                      Module {pad(i + 1)} · {n}/{m.lessons.length} {passed.includes(m.id) && '· practical passed'}
                    </small>
                    <h2>{m.title}</h2>
                  </div>
                </div>
                <p>{m.summary}</p>
                <div className="bar">
                  <i style={{ width: (100 * n) / m.lessons.length + '%' }} />
                </div>
                <ol>
                  {m.lessons.map((l, j) => (
                    <li key={l.id}>
                      <a href={'#/lesson/' + l.id}>
                        <span className={'node' + (done.includes(l.id) ? ' done' : '')}>{done.includes(l.id) ? <CircleCheck size={13} /> : j + 1}</span>
                        {l.title}
                        <ChevronRight size={15} color="var(--muted)" />
                      </a>
                    </li>
                  ))}
                </ol>
              </article>
            )
          })}
        </div>
        <aside className="card record">
          <h2>Your progress</h2>
          <div className="metrics">
            <div className="metric">
              <small>Lessons</small>
              <b>
                {done.length}
                <em>/ {lessons.length}</em>
              </b>
            </div>
            <div className="metric">
              <small>Practicals</small>
              <b>
                {passed.length}
                <em>/ {modules.length}</em>
              </b>
            </div>
          </div>
          <a className="btn primary" href={'#/lesson/' + resume} style={{ width: '100%', justifyContent: 'center' }}>
            {done.length === 0 ? 'Start learning' : done.length === lessons.length ? 'Revisit lessons' : 'Resume learning'} <ArrowRight size={15} />
          </a>
          <a className="btn" href="#/lab" style={{ width: '100%', justifyContent: 'center' }}>
            <FlaskConical size={15} /> Open the free lab
          </a>
          <ProgressCode format={CODE_FORMAT} finished={[...done.map((id) => 'l:' + id), ...passed.map((id) => 'p:' + id)]} onRestore={onRestore} />
        </aside>
      </div>
    </>
  )
}

export default function App() {
  const [path, setPath] = useState(route)
  const [done, addDone] = useIdList('done')
  const [passed, addPassed] = useIdList('passed')
  useEffect(() => {
    const on = () => {
      setPath(route())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const lesson = path[0] === 'lesson' ? lessons.find((l) => l.id === path[1]) : undefined
  const page = lesson ? 'lesson' : path[0] === 'lab' ? 'lab' : 'map'
  const resume = (lessons.find((l) => !done.includes(l.id)) ?? lessons[0]).id
  const nav = [
    { id: 'map', label: 'Course', href: '#/', icon: LayoutGrid },
    { id: 'lab', label: 'Free lab', href: '#/lab', icon: FlaskConical },
  ]
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#/">
            <Mark />
            <span className="word">
              Vagus <b>Lab</b>
            </span>
          </a>
          <nav className="nav" aria-label="Main">
            {nav.map((n) => (
              <a key={n.id} href={n.href} aria-current={page === n.id ? 'page' : undefined}>
                <n.icon size={16} />
                <span>{n.label}</span>
              </a>
            ))}
          </nav>
          <div className="topbar-right">
            <div className="progress-mini">
              <GraduationCap size={16} />
              <b>
                {done.length}/{lessons.length}
              </b>
              lessons
            </div>
          </div>
        </div>
      </header>
      <main>
        {page === 'map' ? (
          <CourseMap
            done={done}
            passed={passed}
            resume={resume}
            onRestore={(ids) =>
              ids.forEach((id) => {
                if (id.startsWith('l:')) addDone(id.slice(2))
                else addPassed(id.slice(2))
              })
            }
          />
        ) : page === 'lab' ? (
          <>
            <div className="hero">
              <div>
                <div className="eyebrow">Independent practice</div>
                <h1>Free lab</h1>
                <p>A cuff on a simulated cervical vagus nerve. Change the current, the pulse and the wiring, and see which fibers fire, which way their spikes travel, and what the recording and the organs show.</p>
              </div>
            </div>
            <FreeLab />
          </>
        ) : (
          (() => {
            const l = lesson!
            const module = moduleOf(l.id)
            return (
              <>
                <nav className="crumbs" aria-label="Breadcrumb">
                  <a href="#/">Course</a>
                  <ChevronRight size={13} />
                  <span>{module.title}</span>
                  <ChevronRight size={13} />
                  <strong>Lesson {pad(module.lessons.indexOf(l) + 1)}</strong>
                </nav>
                <div className="hero">
                  <div>
                    <div className="eyebrow">
                      Module {pad(modules.indexOf(module) + 1)} · {module.title}
                    </div>
                    <h1>{l.title}</h1>
                    <p>{l.intro}</p>
                  </div>
                  <div className="hero-side">
                    <div className="bar-label">
                      Course progress
                      <b>
                        {done.length} / {lessons.length}
                      </b>
                    </div>
                    <div className="bar">
                      <i style={{ width: (100 * done.length) / lessons.length + '%' }} />
                    </div>
                  </div>
                </div>
                <LessonView key={l.id} lesson={l} doneIds={done} passed={passed.includes(module.id)} onComplete={() => addDone(l.id)} onPass={() => addPassed(module.id)} />
              </>
            )
          })()
        )}
      </main>
      <footer className="site-foot">
        <span>A teaching simulation of vagus nerve stimulation. Not a model of any device; not for clinical decisions or programming.</span>
        <span style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px' }}>
          <a href="../">All labs · Field &amp; Fiber</a>
        </span>
      </footer>
    </>
  )
}
