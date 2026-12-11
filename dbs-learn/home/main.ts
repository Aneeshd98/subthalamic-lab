import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import '@fontsource/jetbrains-mono/500.css'
import './home.css'
import { startFieldFiber } from './fieldFiber'
import { readDone, summarize } from './progress'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

const stn = __SUBTHALAMIC__
$('stn-size').textContent = `${stn.modules} modules, ${stn.lessons.length} lessons`

// Returning learners pick up where they left off.
const p = summarize(readDone(), stn)
if (p.count > 0) {
  const href = p.next ? `subthalamic/#/lesson/${p.next.id}` : 'subthalamic/'
  $('stn-progress').hidden = false
  $<HTMLSpanElement>('stn-bar').style.width = `${(100 * p.count) / p.total}%`
  $('stn-count').textContent = `${p.count} of ${p.total} lessons`
  const cta = $<HTMLAnchorElement>('stn-cta')
  cta.href = href
  cta.textContent = p.next ? 'Continue the lab' : 'Review the lab'
  const hero = $<HTMLAnchorElement>('hero-cta')
  hero.href = href
  hero.textContent = p.next ? 'Continue Subthalamic Lab' : 'Review Subthalamic Lab'
  const note = $('hero-note')
  note.hidden = false
  note.textContent = p.next ? `Next up: ${p.next.title} · ${p.count} of ${p.total} lessons done` : `All ${p.total} lessons done.`
}

startFieldFiber($<HTMLCanvasElement>('field-fiber'))
