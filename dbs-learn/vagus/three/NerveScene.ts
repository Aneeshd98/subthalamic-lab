import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CONTACT_Z, contacts, type Config } from '../sim/electrode'
import { velocity } from '../sim/fibers'
import type { Nerve } from '../sim/nerve'
import type { Recruitment } from '../sim/population'

/**
 * A stretch of the nerve inside its cuff, drawn in millimetres. The nerve runs along the scene's x
 * axis: the brain is to the left (−x), the organs to the right (+x). Each sampled fiber is a thin
 * line; when the stimulus fires it, a spike leaves the cathode both ways. A spike that is blocked
 * shrinks and fades where it is stopped (at an anode, or at the virtual anode beside a strong
 * cathode); one that gets out carries on off the end of the segment.
 *
 * Speeds are compressed so every type is watchable: real A spikes are about 80 times faster than C.
 */

const HALF = 12 // mm of nerve shown each side of the middle contact
/** The cross-section is drawn this many times wider than life, so fascicles and fibers can be told apart. */
export const RADIAL = 3
const PERIOD = 4.5 // s between pulses in the animation
const TRAIL = 4 // spheres per spike, head first
const VIRTUAL_ANODE = 1.6 // mm from the cathode where cathodal block stops a spike, without a real anode on that side

/** Display speed, mm/s, from real conduction velocity (m/s): compressed so A and C both fit a cycle. */
export const displaySpeed = (v: number) => 4 * v ** 0.4

const css = (name: string, fallback: string) => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return v || fallback
}

export interface Spike {
  fiber: number
  type: 'A' | 'B' | 'C'
  /** Start (the cathode), end where it stops, ±1 direction along x, speed (mm/s). */
  x0: number
  x1: number
  dir: number
  speed: number
  y: number
  z: number
  blocked: boolean
}

/** Scene x (mm) of a position along the nerve (cm, + toward the brain). */
export const sceneX = (zCm: number) => -zCm * 10

/**
 * Where each fired fiber's spikes start, where they stop and how fast they go. A spike starts at the
 * cathode; one that gets out runs off the end of the segment; a blocked one stops at the nearest anode
 * on its side, or at the virtual anode just beyond the cathode when there is none.
 */
export function planSpikes(nerve: Nerve, rec: Recruitment | null, config: Config): Spike[] {
  const spikes: Spike[] = []
  if (!rec) return spikes
  const cs = contacts(config)
  const cathode = sceneX(cs.reduce((a, b) => (b.weight > a.weight ? b : a)).z)
  const anodes = cs.filter((k) => k.weight < 0).map((k) => sceneX(k.z))
  nerve.fibers.forEach((f, i) => {
    const o = rec.fibers[i]
    if (!o.up && !o.down) return
    const speed = displaySpeed(velocity({ kind: f.kind, diameter: f.diameter }))
    for (const [dir, out] of [
      [-1, o.up],
      [1, o.down],
    ] as const) {
      const side = anodes.filter((a) => (a - cathode) * dir > 0).sort((a, b) => Math.abs(a - cathode) - Math.abs(b - cathode))[0]
      const stop = side ?? cathode + dir * VIRTUAL_ANODE
      spikes.push({ fiber: i, type: f.type, x0: cathode, x1: out ? dir * (HALF + 1) : stop, dir, speed, y: f.y * 10 * RADIAL, z: f.x * 10 * RADIAL, blocked: !out })
    }
  })
  return spikes
}

export class NerveScene {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(34, 1, 0.1, 400)
  private controls: OrbitControls
  private static = new THREE.Group()
  private fibers = new THREE.Group()
  private contactsGroup = new THREE.Group()
  private dots: Record<'A' | 'B' | 'C', THREE.InstancedMesh> | null = null
  private spikes: Spike[] = []
  private nerveKey = ''
  private frame = 0
  private visible = true
  private dirty = true
  private start = performance.now()
  private resizer: ResizeObserver
  private observer: IntersectionObserver
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  private colors = this.readColors()
  private scheme = matchMedia('(prefers-color-scheme: dark)')

  constructor(private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
    this.renderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1))
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.domElement.className = 'nerve-canvas'
    host.appendChild(this.renderer.domElement)
    this.scene.add(new THREE.HemisphereLight(0xeef3ff, 0x39425a, 1.4))
    const key = new THREE.DirectionalLight(0xffffff, 1.3)
    key.position.set(-6, 10, 12)
    this.scene.add(key)
    this.scene.add(this.static, this.fibers, this.contactsGroup)
    this.camera.position.set(-5, 8, 21)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.08
    this.controls.minDistance = 6
    this.controls.maxDistance = 80
    this.controls.enablePan = false
    this.controls.addEventListener('change', () => (this.dirty = true))
    this.resizer = new ResizeObserver(() => this.resize())
    this.resizer.observe(host)
    this.observer = new IntersectionObserver(([e]) => (this.visible = e.isIntersecting))
    this.observer.observe(host)
    this.scheme.addEventListener('change', this.recolor)
    this.resize()
    this.loop()
  }

  private readColors() {
    return {
      A: new THREE.Color(css('--primary', '#3550d6')),
      B: new THREE.Color(css('--sense', '#0b9e9e')),
      C: new THREE.Color(css('--beta', '#e0457b')),
      cathode: new THREE.Color(css('--stim', '#e98a00')),
      anode: new THREE.Color('#6b7fd7'),
      idle: new THREE.Color(css('--muted', '#69748d')),
      tissue: new THREE.Color(css('--ink-2', '#39445e')),
    }
  }

  private recolor = () => {
    this.colors = this.readColors()
    this.nerveKey = ''
    this.dirty = true
  }

  private resize() {
    const w = Math.max(1, this.host.clientWidth),
      h = Math.max(1, this.host.clientHeight)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    // Keep the whole segment in view on narrow screens by backing the camera off.
    const fit = Math.max(1, 1.7 / this.camera.aspect)
    this.camera.position.setLength(27 * fit)
    this.camera.updateProjectionMatrix()
    this.dirty = true
  }

  /** Rebuilds the tissue and fibers for a new subject. */
  private buildNerve(nerve: Nerve) {
    const clear = (g: THREE.Group) => {
      g.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Line || o instanceof THREE.InstancedMesh) {
          o.geometry.dispose()
          ;(Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose())
        }
      })
      g.clear()
    }
    clear(this.static)
    clear(this.fibers)
    const c = this.colors
    const R = nerve.radius * 10 * RADIAL
    const cuffR = nerve.cuffRadius * 10 * RADIAL
    const along = (geo: THREE.BufferGeometry) => geo.rotateZ(Math.PI / 2) // cylinders along x
    // Epineurium: a faint glass tube, open so the fibers show.
    const epi = new THREE.Mesh(
      along(new THREE.CylinderGeometry(R, R, 2 * HALF, 48, 1, true)),
      new THREE.MeshStandardMaterial({ color: c.tissue, transparent: true, opacity: 0.08, roughness: 0.6, side: THREE.DoubleSide, depthWrite: false }),
    )
    this.static.add(epi)
    for (const f of nerve.fascicles) {
      const m = new THREE.Mesh(
        along(new THREE.CylinderGeometry(f.radius * 10 * RADIAL, f.radius * 10 * RADIAL, 2 * HALF, 28, 1, true)),
        new THREE.MeshStandardMaterial({ color: c.tissue, transparent: true, opacity: 0.06, roughness: 0.7, side: THREE.DoubleSide, depthWrite: false }),
      )
      m.position.set(0, f.y * 10 * RADIAL, f.x * 10 * RADIAL)
      this.static.add(m)
    }
    // The cuff: a translucent sleeve over the contacts.
    const sleeve = new THREE.Mesh(
      along(new THREE.CylinderGeometry(cuffR + 0.35, cuffR + 0.35, 8, 48, 1, true)),
      new THREE.MeshStandardMaterial({ color: 0xdfe5f2, transparent: true, opacity: 0.16, roughness: 0.3, side: THREE.DoubleSide, depthWrite: false }),
    )
    this.static.add(sleeve)
    // Fibers: thin lines, coloured by type.
    for (const f of nerve.fibers) {
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-HALF, f.y * 10 * RADIAL, f.x * 10 * RADIAL), new THREE.Vector3(HALF, f.y * 10 * RADIAL, f.x * 10 * RADIAL)])
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: c[f.type], transparent: true, opacity: f.type === 'C' ? 0.35 : 0.55 }))
      this.fibers.add(line)
    }
    // Spike dots, one instanced mesh per type.
    if (this.dots) Object.values(this.dots).forEach((m) => (this.scene.remove(m), m.geometry.dispose(), (m.material as THREE.Material).dispose()))
    const n = { A: 0, B: 0, C: 0 }
    nerve.fibers.forEach((f) => n[f.type]++)
    const size = { A: 0.34, B: 0.27, C: 0.2 }
    const make = (t: 'A' | 'B' | 'C') => {
      const m = new THREE.InstancedMesh(new THREE.SphereGeometry(size[t], 12, 8), new THREE.MeshBasicMaterial({ color: c[t], transparent: true, depthWrite: false }), Math.max(1, n[t] * 2 * TRAIL))
      m.count = 0
      m.frustumCulled = false
      this.scene.add(m)
      return m
    }
    this.dots = { A: make('A'), B: make('B'), C: make('C') }
  }

  private buildContacts(config: Config, nerve: Nerve) {
    this.contactsGroup.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose()
        ;(o.material as THREE.Material).dispose()
      }
    })
    this.contactsGroup.clear()
    const w = new Map(contacts(config).map((k) => [k.z, k.weight]))
    const cuffR = nerve.cuffRadius * 10 * RADIAL
    for (const z of Object.values(CONTACT_Z)) {
      const weight = w.get(z) ?? 0
      const color = weight > 0 ? this.colors.cathode : weight < 0 ? this.colors.anode : this.colors.idle
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(cuffR + 0.12, cuffR + 0.12, 1, 48, 1, true).rotateZ(Math.PI / 2),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: weight ? 0.35 : 0, metalness: 0.4, roughness: 0.35, side: THREE.DoubleSide, transparent: true, opacity: weight ? 0.85 : 0.45 }),
      )
      ring.position.x = sceneX(z)
      this.contactsGroup.add(ring)
    }
  }

  update(nerve: Nerve, rec: Recruitment | null, config: Config) {
    const key = String(nerve.seed)
    if (key !== this.nerveKey) {
      this.nerveKey = key
      this.buildNerve(nerve)
    }
    this.buildContacts(config, nerve)
    this.spikes = planSpikes(nerve, rec, config)
    this.start = performance.now()
    this.dirty = true
  }

  /** Restart the pulse cycle now. */
  pulse() {
    this.start = performance.now()
    this.dirty = true
  }

  resetView() {
    this.camera.position.set(-5, 8, 21)
    this.controls.target.set(0, 0, 0)
    this.resize()
  }

  private placeDots(t: number) {
    if (!this.dots) return
    const count = { A: 0, B: 0, C: 0 }
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const p = new THREE.Vector3()
    const s = new THREE.Vector3()
    for (const sp of this.spikes) {
      const length = Math.abs(sp.x1 - sp.x0)
      for (let k = 0; k < TRAIL; k++) {
        // Trail spheres sit a little behind the head, smaller.
        // With reduced motion each spike holds still part-way along its own path (t < 0 asks for that).
        const d = (t < 0 ? (sp.blocked ? 0.85 : 0.55) * length : sp.speed * t) - k * 0.35
        if (d < 0) continue
        let scale = 1 - k * 0.22
        if (d > length) {
          if (!sp.blocked) continue
          // A blocked spike collapses where it is stopped, over a short moment.
          const over = (d - length) / (sp.speed * 0.25 + 0.6)
          if (over > 1) continue
          scale *= 1 - over
        }
        const x = sp.x0 + sp.dir * Math.min(d, length)
        p.set(x, sp.y, sp.z)
        s.setScalar(Math.max(0.01, scale))
        m.compose(p, q, s)
        this.dots[sp.type].setMatrixAt(count[sp.type]++, m)
      }
    }
    for (const t of ['A', 'B', 'C'] as const) {
      this.dots[t].count = count[t]
      this.dots[t].instanceMatrix.needsUpdate = true
    }
  }

  private loop = () => {
    this.frame = requestAnimationFrame(this.loop)
    if (!this.visible || document.hidden) return
    const moving = this.controls.update()
    // With reduced motion the spikes hold still part-way along, so the picture still shows who fired.
    const t = this.reduced ? -1 : ((performance.now() - this.start) / 1000) % PERIOD
    if (!this.reduced || this.dirty || moving) {
      this.placeDots(t)
      this.renderer.render(this.scene, this.camera)
      this.dirty = false
    }
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.resizer.disconnect()
    this.observer.disconnect()
    this.scheme.removeEventListener('change', this.recolor)
    this.controls.dispose()
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Line) {
        o.geometry.dispose()
        ;(Array.isArray(o.material) ? o.material : [o.material]).forEach((x) => x.dispose())
      }
    })
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
