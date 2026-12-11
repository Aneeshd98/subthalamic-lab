import { FlaskConical } from 'lucide-react'
import { FreeLab } from './FreeLab'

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

export default function App() {
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="./">
            <Mark />
            <span className="word">
              Vagus <b>Lab</b>
            </span>
          </a>
          <nav className="nav" aria-label="Main">
            <a href="./" aria-current="page">
              <FlaskConical size={16} />
              <span>Free lab</span>
            </a>
          </nav>
          <div className="topbar-right">
            <span className="preview-tag">Preview · lessons coming</span>
          </div>
        </div>
      </header>
      <main>
        <div className="hero">
          <div>
            <div className="eyebrow">Independent practice</div>
            <h1>Free lab</h1>
            <p>A cuff on a simulated cervical vagus nerve. Change the current, the pulse and the wiring, and see which fibers fire, which way their spikes travel, and what the recording and the organs show.</p>
          </div>
        </div>
        <FreeLab />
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
