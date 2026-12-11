import { useState } from 'react'
import { ArrowRight, BookOpen, Check, CheckCircle2, CircleAlert, ClipboardCheck, Eye, FlaskConical, GraduationCap, Lightbulb, ListTree, RotateCcw } from 'lucide-react'
import { lessons, modules, moduleOf, isPracticalLesson, type Lesson } from '../course/content'
import { practicals } from '../course/practicals'
import { responsesFor } from '../app/engine'
import { load, store } from '../app/progress'
import { FreeLab, type LabState } from './FreeLab'

const pad = (n: number) => String(n).padStart(2, '0')

function PredictCard({ lesson, onCommit }: { lesson: Lesson; onCommit: () => void }) {
  const p = lesson.predict!
  const [made, setMade] = useState<number | undefined>(() => load<Record<string, number>>('predictions', {})[lesson.id])
  const [shown, setShown] = useState(false)
  const choose = (i: number) => {
    store('predictions', { ...load<Record<string, number>>('predictions', {}), [lesson.id]: i })
    setMade(i)
    onCommit()
  }
  return (
    <div className="predict" aria-label="Prediction">
      <div className="eyebrow plain">
        <Lightbulb size={14} /> Predict first
      </div>
      <p className="predict-q">{p.question}</p>
      {made === undefined ? (
        <>
          <div className="answers compact">
            {p.options.map((o, i) => (
              <button key={o} onClick={() => choose(i)}>
                <span>{String.fromCharCode(65 + i)}</span>
                {o}
              </button>
            ))}
          </div>
          <button className="btn ghost small" onClick={onCommit}>
            Skip prediction
          </button>
        </>
      ) : !shown ? (
        <div className="predict-made">
          <span>
            Your prediction: <b>{p.options[made]}</b>. Run the experiment below, then compare.
          </span>
          <button className="btn small" onClick={() => setShown(true)}>
            <Eye size={14} /> Show what happened
          </button>
        </div>
      ) : (
        <div className={'feedback ' + (made === p.answer ? '' : 'retry')} role="status">
          {made === p.answer ? <CheckCircle2 size={20} /> : <CircleAlert size={20} />}
          <div>
            <b>{made === p.answer ? 'Your prediction held' : `You predicted: ${p.options[made]}`}</b>
            <p>{p.reveal}</p>
          </div>
        </div>
      )}
    </div>
  )
}

function PracticalPanel({ lesson, lab, passed, onPass }: { lesson: Lesson; lab: LabState | null; passed: boolean; onPass: () => void }) {
  const module = moduleOf(lesson.id)
  const p = practicals[module.id]
  const inputs = 'inputs' in p ? p.inputs : undefined
  const [values, setValues] = useState<Record<string, string>>({})
  const [status, setStatus] = useState<{ pass: boolean; message: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const ready = !!lab?.responses && (!inputs || inputs.every((i) => Number(values[i.id]) > 0))
  const verify = async () => {
    if (!lab?.responses) return
    setBusy(true)
    setStatus(null)
    const nums = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Number(v)]))
    const { nerve } = lab
    const r = await p.grade({ nerve, settings: lab.settings, responses: lab.responses, values: nums, table: (c, w) => responsesFor(nerve, c, w) })
    setBusy(false)
    setStatus(r)
    if (r.pass) onPass()
  }
  return (
    <section className={'card practical vpractical' + (passed ? ' passed' : '')} aria-label="Module practical">
      <div className="eyebrow plain">
        {passed ? <CheckCircle2 size={14} /> : <FlaskConical size={14} />} Module practical{passed ? ' · passed' : ' · graded against the simulation'}
      </div>
      <h3>{p.title}</h3>
      <p>{p.brief}</p>
      <ol className="steps">
        {p.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      {inputs && (
        <div className="vinputs">
          {inputs.map((i) => (
            <label key={i.id}>
              {i.label}
              <span className="vinput">
                <input type="number" inputMode="decimal" step="any" min="0" value={values[i.id] ?? ''} onChange={(e) => (setValues((v) => ({ ...v, [i.id]: e.target.value })), setStatus(null))} />
                <span>{i.unit}</span>
              </span>
            </label>
          ))}
        </div>
      )}
      <div className="row">
        <button className="btn primary" disabled={!ready || busy} onClick={verify}>
          <ClipboardCheck size={15} /> {busy ? 'Checking…' : 'Verify practical'}
        </button>
        {!lab?.responses && <span className="note">Waiting for the simulation…</span>}
      </div>
      {status && (
        <div className={'feedback ' + (status.pass ? '' : 'retry')} role="status">
          {status.pass ? <CheckCircle2 size={20} /> : <CircleAlert size={20} />}
          <div>
            <b>{status.pass ? 'Practical passed' : 'Not yet'}</b>
            <p>{status.message}</p>
          </div>
        </div>
      )}
    </section>
  )
}

/** The lab for a lesson: its own starting setting, or the module practical's hidden subject. */
function Experiment({ lesson, passed, onPass }: { lesson: Lesson; passed: boolean; onPass: () => void }) {
  const practicalHere = isPracticalLesson(lesson)
  const [mode, setMode] = useState<'explore' | 'practical'>('explore')
  const [committed, setCommitted] = useState(() => !lesson.predict || load<Record<string, number>>('predictions', {})[lesson.id] !== undefined)
  const [lab, setLab] = useState<LabState | null>(null)
  const [round, setRound] = useState(0)
  const module = moduleOf(lesson.id)
  const p = practicals[module.id]
  const key = mode === 'practical' ? 'vagus-lab.practical.' + module.id : 'vagus-lab.lesson.' + lesson.id
  const reset = () => {
    try {
      localStorage.removeItem(key)
    } catch {
      // nothing stored
    }
    setLab(null)
    setRound((r) => r + 1)
  }
  return (
    <section className="vexperiment" aria-label="Experiment">
      <div className="vexp-head">
        <h2>
          <FlaskConical size={18} /> Experiment
        </h2>
        {practicalHere && (
          <div className="seg" role="group" aria-label="Lab mode">
            <button type="button" aria-pressed={mode === 'explore'} onClick={() => (setMode('explore'), setLab(null))}>
              Explore
            </button>
            <button type="button" aria-pressed={mode === 'practical'} onClick={() => (setMode('practical'), setLab(null))}>
              Practical{passed ? ' ✓' : ''}
            </button>
          </div>
        )}
        <button className="btn ghost small" onClick={reset}>
          <RotateCcw size={14} /> Reset lab
        </button>
      </div>
      {lesson.predict && mode === 'explore' && <PredictCard lesson={lesson} onCommit={() => setCommitted(true)} />}
      {mode === 'practical' && <PracticalPanel key={module.id} lesson={lesson} lab={lab} passed={passed} onPass={onPass} />}
      {(committed || mode === 'practical') &&
        (mode === 'practical' ? (
          <FreeLab key={key + round} storageKey={key} preset={p.preset} hide={p.hide} onState={setLab} />
        ) : (
          <FreeLab key={key + round} storageKey={key} preset={lesson.lab} />
        ))}
    </section>
  )
}

export function LessonView({ lesson, doneIds, passed, onComplete, onPass }: { lesson: Lesson; doneIds: string[]; passed: boolean; onComplete: () => void; onPass: () => void }) {
  const done = doneIds.includes(lesson.id)
  const [pane, setPane] = useState<'Guide' | 'Checkpoint'>('Guide')
  const [choice, setChoice] = useState<number | null>(null)
  const [checked, setChecked] = useState(false)
  const practicalHere = isPracticalLesson(lesson)
  const correct = checked && choice === lesson.correct
  const next = lessons[lessons.indexOf(lesson) + 1]
  return (
    <>
      <div className="learning">
        <section className="card lesson" aria-label="Lesson">
          <div className="tabs" role="tablist">
            {(['Guide', 'Checkpoint'] as const).map((p) => {
              const Icon = p === 'Guide' ? BookOpen : GraduationCap
              return (
                <button key={p} role="tab" id={"tab-" + p} aria-controls="lesson-pane" aria-selected={pane === p} onClick={() => setPane(p)}>
                  <Icon size={16} />
                  {p}
                </button>
              )
            })}
          </div>
          {pane === 'Guide' ? (
            <div className="pane" role="tabpanel" id="lesson-pane" aria-labelledby={"tab-" + pane}>
              <div className="concept">
                <h4>Why it happens</h4>
                {lesson.explain.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
              <h4>In the lab below</h4>
              <ol className="steps">
                {lesson.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
              <div className="row">
                <button className="btn" onClick={() => setPane('Checkpoint')}>
                  <GraduationCap size={15} /> Go to checkpoint
                </button>
              </div>
              <details className="reading">
                <summary>Sources</summary>
                <ul>
                  {lesson.sources.map((s) => (
                    <li key={s.url}>
                      <a href={s.url} target="_blank" rel="noreferrer">
                        {s.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          ) : (
            <div className="pane" role="tabpanel" id="lesson-pane" aria-labelledby={"tab-" + pane}>
              <div className="eyebrow">Knowledge check</div>
              <h3 className="question">{lesson.task}</h3>
              <div className="answers">
                {lesson.options.map((o, i) => (
                  <button key={o} aria-pressed={choice === i} onClick={() => (setChoice(i), setChecked(false))}>
                    <span>{String.fromCharCode(65 + i)}</span>
                    {o}
                  </button>
                ))}
              </div>
              <button className="btn" disabled={choice === null} onClick={() => setChecked(true)}>
                Check answer
              </button>
              {checked && (
                <div className={'feedback ' + (correct ? '' : 'retry')} role="status">
                  {correct ? <CheckCircle2 size={20} /> : <CircleAlert size={20} />}
                  <div>
                    <b>{correct ? 'Correct' : 'Not quite'}</b>
                    {correct ? (
                      <p>{lesson.feedback}</p>
                    ) : (
                      <>
                        <p>{lesson.why[choice!]}</p>
                        <p className="hint">Hint: {lesson.hint}</p>
                      </>
                    )}
                  </div>
                </div>
              )}
              {practicalHere && !passed && <p className="note">This lesson completes once the module practical is passed. Open Practical in the experiment below.</p>}
              <div className="row">
                {done ? (
                  <>
                    <span className="done-chip">
                      <CheckCircle2 size={17} /> Lesson complete
                    </span>
                    <a className="btn primary" href={next ? '#/lesson/' + next.id : '#/'}>
                      {next ? 'Next lesson' : 'Course map'} <ArrowRight size={15} />
                    </a>
                  </>
                ) : (
                  <button className="btn primary" disabled={!correct || (practicalHere && !passed)} onClick={onComplete}>
                    <Check size={15} /> Complete lesson
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
        <Outline lesson={lesson} done={doneIds} />
      </div>
      <Experiment lesson={lesson} passed={passed} onPass={onPass} />
    </>
  )
}

export function Outline({ lesson, done }: { lesson: Lesson; done: string[] }) {
  const module = moduleOf(lesson.id)
  return (
    <aside className="card outline" aria-label="Module outline">
      <header className="card-head">
        <div className="card-title">
          <span className="icon-tile">
            <ListTree size={16} />
          </span>
          <h2>Module outline</h2>
        </div>
        <span className="tag">
          {pad(modules.indexOf(module) + 1)} / {pad(modules.length)}
        </span>
      </header>
      <h3 className="module-name">{module.title}</h3>
      <p className="module-sum">{module.summary}</p>
      <ol>
        {module.lessons.map((s, i) => (
          <li key={s.id}>
            <a href={'#/lesson/' + s.id} aria-current={s === lesson ? 'step' : undefined}>
              <span className={'node' + (done.includes(s.id) ? ' done' : '')}>{done.includes(s.id) ? <Check size={13} /> : i + 1}</span>
              {s.title}
            </a>
          </li>
        ))}
      </ol>
    </aside>
  )
}
