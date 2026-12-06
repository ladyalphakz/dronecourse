import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Camera, CheckCircle2, Circle, Gamepad2, HelpCircle, Pause, Play, RotateCcw, Star, X } from 'lucide-react'
import type { Lang } from '../i18n'
import type { Exercise } from './exercises'
import { EXERCISES, pathSamples } from './exercises'
import type { HudSnapshot } from './controller'
import type { SimKey } from './strings'
import { simText } from './strings'

const tx = (lang: Lang, t: { kk: string; ru: string }) => t[lang]
const fmt = (n: number, d = 1) => n.toFixed(d)
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

function Key({ k, active }: { k: string; active?: boolean }) {
  return <kbd className={`sim-key ${active ? 'on' : ''}`}>{k}</kbd>
}

/* ---------- top bar ---------- */
export function TopBar({ ex, lang, hud, onHelp, onRestart, onPause, gamepad }: {
  ex: Exercise; lang: Lang; hud: HudSnapshot; onHelp: () => void; onRestart: () => void; onPause: () => void; gamepad: string | null
}) {
  const t = simText(lang)
  return (
    <div className="sim-topbar">
      <Link to="/lecture/10" className="sim-btn ghost"><ArrowLeft size={16} /> {t.back}</Link>
      <div className="sim-title"><span className="sim-badge">{ex.icon}</span>{tx(lang, ex.title)}</div>
      <div className="sim-top-actions">
        {gamepad && <span className="sim-chip ok" title={gamepad}><Gamepad2 size={14} /> {t.gamepadOn}</span>}
        <span className="sim-chip"><Camera size={14} /> {t[`cam_${hud.camera}` as SimKey]} <Key k="V" /></span>
        <button className="sim-btn" onClick={onPause} type="button">{hud.status === 'paused' ? <Play size={15} /> : <Pause size={15} />} <Key k="Esc" /></button>
        <button className="sim-btn" onClick={onRestart} type="button"><RotateCcw size={15} /> {t.restart} <Key k="R" /></button>
        <button className="sim-btn primary" onClick={onHelp} type="button"><HelpCircle size={15} /> {t.help} <Key k="?" /></button>
      </div>
    </div>
  )
}

/* ---------- steps ---------- */
export function StepsPanel({ ex, lang, hud }: { ex: Exercise; lang: Lang; hud: HudSnapshot }) {
  const t = simText(lang)
  const cur = ex.steps[Math.min(hud.step, ex.steps.length - 1)]
  return (
    <div className="sim-panel sim-steps">
      <div className="sim-panel-title">{t.steps}</div>
      <ol>
        {ex.steps.map((s, i) => (
          <li key={i} className={i < hud.step ? 'done' : i === hud.step ? 'current' : ''}>
            {i < hud.step ? <CheckCircle2 size={15} /> : <Circle size={15} />}
            <span>{tx(lang, s.text)}{i === hud.step && hud.stepCount ? <b> · {hud.stepCount}</b> : null}</span>
          </li>
        ))}
      </ol>
      {hud.status === 'running' && cur && (
        <div className="sim-current">
          {cur.hint && <p>{tx(lang, cur.hint)}</p>}
          <div className="sim-progress"><span style={{ width: `${Math.round(hud.stepProgress * 100)}%` }} /></div>
        </div>
      )}
    </div>
  )
}

/* ---------- telemetry ---------- */
export function Telemetry({ lang, hud }: { lang: Lang; hud: HudSnapshot }) {
  const t = simText(lang)
  const g = hud.guide
  let vert: { cls: string; text: string } | null = null
  if (g && g.y !== undefined && hud.armed) {
    const d = g.y - hud.alt
    if (Math.abs(d) < 0.6) vert = { cls: 'ok', text: `✓ ${t.altOk}` }
    else vert = d > 0 ? { cls: 'up', text: `↑ ${t.up} ${fmt(d)} ${t.m}` } : { cls: 'down', text: `↓ ${t.down} ${fmt(-d)} ${t.m}` }
  }
  const batt = Math.round(hud.battery)
  return (
    <div className="sim-panel sim-tele">
      <div className="sim-tele-grid">
        <div><small>{t.alt}</small><strong>{fmt(Math.max(0, hud.alt))}<em>{t.m}</em></strong></div>
        <div><small>{t.dist}</small><strong>{fmt(hud.dist, 0)}<em>{t.m}</em></strong></div>
        <div><small>{t.hs}</small><strong>{fmt(hud.hSpeed)}<em>{t.ms}</em></strong></div>
        <div><small>{t.vs}</small><strong>{fmt(hud.vSpeed)}<em>{t.ms}</em></strong></div>
      </div>
      <div className="sim-batt"><small>{t.battery}</small><div className={`bar ${batt < 20 ? 'low' : batt < 35 ? 'mid' : ''}`}><span style={{ width: `${batt}%` }} /></div><b>{batt}%</b></div>
      <div className="sim-tele-row">
        <span className={`sim-mode ${hud.mode.toLowerCase()}`}>{hud.mode}</span>
        <span className={`sim-motors ${hud.armed ? 'on' : ''}`}>{t.motors}: {hud.armed ? t.motorsOn : t.motorsOff}</span>
        <span className="sim-time">{mmss(hud.time)}</span>
      </div>
      {vert && <div className={`sim-vert ${vert.cls}`}>{vert.text}</div>}
      {hud.lineDist !== null && hud.status === 'running' && (
        <div className={`sim-vert ${hud.lineDist <= 1.5 ? 'ok' : 'down'}`}>{t.toLine}: {fmt(hud.lineDist)} {t.m}</div>
      )}
    </div>
  )
}

/* ---------- sticks ---------- */
function Stick({ x, y }: { x: number; y: number }) {
  return <div className="sim-stick"><span className="cross" /><i style={{ left: `${50 + x * 40}%`, top: `${50 - y * 40}%` }} /></div>
}
export function Sticks({ lang, hud }: { lang: Lang; hud: HudSnapshot }) {
  const t = simText(lang)
  const s = hud.sticks
  const on = (v: number, sign: number) => v * sign > 0.1
  return (
    <div className="sim-panel sim-sticks">
      <div className="sim-stick-col">
        <small>{t.leftStick}</small>
        <Stick x={s.yaw} y={s.throttle} />
        <div className="sim-keypad">
          <span /><Key k="W" active={on(s.throttle, 1)} /><span />
          <Key k="A" active={on(s.yaw, -1)} /><Key k="S" active={on(s.throttle, -1)} /><Key k="D" active={on(s.yaw, 1)} />
        </div>
        <p>W/S — {t.throttle}<br />A/D — {t.yaw}</p>
      </div>
      <div className="sim-stick-col">
        <small>{t.rightStick}</small>
        <Stick x={s.roll} y={s.pitch} />
        <div className="sim-keypad">
          <span /><Key k="↑" active={on(s.pitch, 1)} /><span />
          <Key k="←" active={on(s.roll, -1)} /><Key k="↓" active={on(s.pitch, -1)} /><Key k="→" active={on(s.roll, 1)} />
        </div>
        <p>↑/↓ — {t.pitch}<br />←/→ — {t.roll}</p>
      </div>
    </div>
  )
}

/* ---------- minimap ---------- */
export function MiniMap({ ex, hud, trees, lang }: { ex: Exercise; hud: HudSnapshot; trees: { x: number; z: number; r: number }[]; lang: Lang }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const pathPts = useRef<[number, number][] | null>(null)
  if (ex.scene.path && !pathPts.current) pathPts.current = pathSamples(ex.scene.path)
  const t = simText(lang)
  useEffect(() => {
    const c = ref.current; if (!c) return
    const g = c.getContext('2d')!; const N = c.width, half = N / 2
    const range = 55 // metres from centre to edge
    const k = half / range
    const cx = hud.pos.x, cz = hud.pos.z
    const P = (x: number, z: number): [number, number] => [half + (x - cx) * k, half + (z - cz) * k]
    g.clearRect(0, 0, N, N)
    g.fillStyle = 'rgba(52,86,40,.88)'; g.beginPath(); g.arc(half, half, half, 0, Math.PI * 2); g.fill()
    g.save(); g.beginPath(); g.arc(half, half, half - 1, 0, Math.PI * 2); g.clip()
    g.fillStyle = 'rgba(122,166,76,.55)'; const [fx, fz] = P(0, -18); g.beginPath(); g.arc(fx, fz, 58 * k, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#1f4d28'
    for (const tr of trees) { const [x, z] = P(tr.x, tr.z); if (x > -10 && x < N + 10 && z > -10 && z < N + 10) { g.beginPath(); g.arc(x, z, Math.max(2, tr.r * k), 0, Math.PI * 2); g.fill() } }
    if (pathPts.current) {
      g.strokeStyle = '#ffd53d'; g.lineWidth = 2.5; g.beginPath()
      pathPts.current.forEach(([x, z], i) => { const [a, b] = P(x, z); if (i) g.lineTo(a, b); else g.moveTo(a, b) }); g.stroke()
    }
    const sc = ex.scene
    if (sc.hoverZone) { const [x, z] = P(sc.hoverZone.x, sc.hoverZone.z); g.strokeStyle = '#ffcf2e'; g.lineWidth = 2; g.beginPath(); g.arc(x, z, Math.max(3, sc.hoverZone.r * k), 0, Math.PI * 2); g.stroke() }
    if (sc.waypoint) { const [x, z] = P(sc.waypoint.x, sc.waypoint.z); g.fillStyle = '#e2513c'; g.beginPath(); g.arc(x, z, 4, 0, Math.PI * 2); g.fill() }
    sc.gates?.forEach((gt, i) => {
      const [x, z] = P(gt.x, gt.z); g.fillStyle = i < hud.gatesPassed ? '#3fbf6f' : i === hud.gatesPassed ? '#ff8a1f' : '#c9d2d9'
      g.beginPath(); g.arc(x, z, 5, 0, Math.PI * 2); g.fill(); g.fillStyle = '#17324a'; g.font = '700 8px Inter, Arial'; g.textAlign = 'center'; g.fillText(String(i + 1), x, z + 3)
    })
    sc.photoTargets?.forEach((pt, i) => {
      const [x, z] = P(pt.x, pt.z); g.fillStyle = hud.photosTaken.includes(i) ? '#3fbf6f' : '#2f7fd1'
      g.fillRect(x - 4, z - 4, 8, 8)
    })
    const [hx, hz] = P(0, 0); g.fillStyle = '#ffffff'; g.font = '800 10px Inter, Arial'; g.textAlign = 'center'; g.fillText('H', hx, hz + 4)
    if (hud.guide) { const [x, z] = P(hud.guide.x, hud.guide.z); g.strokeStyle = '#ff8a1f'; g.lineWidth = 2; g.beginPath(); g.arc(x, z, 6, 0, Math.PI * 2); g.stroke() }
    g.restore()
    // drone triangle (nose = forward)
    g.save(); g.translate(half, half); g.rotate(-hud.yaw)
    g.fillStyle = '#28d0f5'; g.strokeStyle = '#ffffff'; g.lineWidth = 1.5
    g.beginPath(); g.moveTo(0, -8); g.lineTo(6, 6); g.lineTo(0, 3); g.lineTo(-6, 6); g.closePath(); g.fill(); g.stroke(); g.restore()
    // north
    g.fillStyle = '#ffffff'; g.font = '800 10px Inter, Arial'; g.textAlign = 'center'; g.fillText('N', half, 12)
    // wind arrow
    const wl = Math.hypot(hud.wind.x, hud.wind.z)
    if (wl > 0.2) {
      g.save(); g.translate(N - 18, N - 18); g.rotate(Math.atan2(hud.wind.x, -hud.wind.z))
      g.strokeStyle = '#bfe8ff'; g.fillStyle = '#bfe8ff'; g.lineWidth = 2
      g.beginPath(); g.moveTo(0, 8); g.lineTo(0, -6); g.stroke(); g.beginPath(); g.moveTo(0, -9); g.lineTo(4, -3); g.lineTo(-4, -3); g.fill(); g.restore()
    }
  })
  const wl = Math.hypot(hud.wind.x, hud.wind.z)
  return (
    <div className="sim-panel sim-map">
      <canvas ref={ref} width={180} height={180} />
      {wl > 0.2 && <small>{t.wind}: {fmt(wl)} {t.ms}</small>}
    </div>
  )
}

/* ---------- messages ---------- */
export function Messages({ lang, hud }: { lang: Lang; hud: HudSnapshot }) {
  return <div className="sim-msgs">{hud.messages.map((m) => <div key={m.id} className={`sim-msg ${m.kind}`}>{tx(lang, m.text)}</div>)}</div>
}

/* ---------- overlays ---------- */
export function HelpOverlay({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const t = simText(lang)
  const rows: [string[], SimKey][] = [
    [['Enter'], 'k_arm'], [['W', 'S'], 'k_throttle'], [['A', 'D'], 'k_yaw'],
    [['↑', '↓'], 'k_pitch'], [['←', '→'], 'k_roll'], [['I', 'K', 'J', 'L'], 'k_alt'], [['Shift'], 'k_shift'],
    [['H'], 'k_rth'], [['V'], 'k_cam'], [['F'], 'k_photo'], [['R'], 'k_restart'], [['Esc'], 'k_pause'], [['?'], 'k_help'],
  ]
  return (
    <div className="sim-overlay" onClick={onClose}>
      <div className="sim-modal wide" onClick={(e) => e.stopPropagation()}>
        <button className="sim-close" onClick={onClose} type="button" aria-label={t.close}><X size={18} /></button>
        <h2>{t.keysTitle}</h2>
        <p className="sim-note">{t.keysNote}</p>
        <div className="sim-help-grid">
          <div className="sim-help-sticks">
            <div><b>{t.leftStick}</b><div className="sim-keypad big"><span /><Key k="W" /><span /><Key k="A" /><Key k="S" /><Key k="D" /></div><p>W ↑ / S ↓ — {t.throttle}<br />A ⟲ / D ⟳ — {t.yaw}</p></div>
            <div><b>{t.rightStick}</b><div className="sim-keypad big"><span /><Key k="↑" /><span /><Key k="←" /><Key k="↓" /><Key k="→" /></div><p>↑ / ↓ — {t.pitch}<br />← / → — {t.roll}</p></div>
          </div>
          <table className="sim-help-table"><tbody>
            {rows.map(([keys, label]) => <tr key={label}><td>{keys.map((k) => <Key key={k} k={k} />)}</td><td>{t[label]}</td></tr>)}
          </tbody></table>
        </div>
        <div className="sim-gamepad"><Gamepad2 size={18} /><div><b>{t.gamepadTitle}</b><p>{t.gamepadNote}</p></div></div>
      </div>
    </div>
  )
}

export function IntroOverlay({ ex, lang, onStart, onHelp }: { ex: Exercise; lang: Lang; onStart: () => void; onHelp: () => void }) {
  const t = simText(lang)
  const touch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
  return (
    <div className="sim-overlay">
      <div className="sim-modal">
        <div className="sim-intro-head"><span className="sim-badge big">{ex.icon}</span><h2>{tx(lang, ex.title)}</h2></div>
        <h4>{t.goal}</h4><p>{tx(lang, ex.goal)}</p>
        <h4>{t.steps}</h4>
        <ol className="sim-intro-steps">{ex.steps.map((s, i) => <li key={i}>{tx(lang, s.text)}</li>)}</ol>
        {ex.tips.length > 0 && <><h4>{t.tips}</h4><ul className="sim-tips">{ex.tips.map((tip, i) => <li key={i}>{tx(lang, tip)}</li>)}</ul></>}
        {touch && <p className="sim-warn">{t.touchWarn}</p>}
        <div className="sim-modal-actions">
          <button className="sim-btn" onClick={onHelp} type="button"><HelpCircle size={16} /> {t.help}</button>
          <button className="sim-btn primary big" onClick={onStart} type="button"><Play size={16} /> {t.start}</button>
        </div>
      </div>
    </div>
  )
}

export function PauseOverlay({ lang, onResume }: { lang: Lang; onResume: () => void }) {
  const t = simText(lang)
  return <div className="sim-overlay"><div className="sim-modal small"><h2>{t.paused}</h2>
    <div className="sim-modal-actions"><button className="sim-btn primary big" onClick={onResume} type="button"><Play size={16} /> {t.resume}</button></div></div></div>
}

export function ResultOverlay({ ex, lang, hud, onAgain }: { ex: Exercise; lang: Lang; hud: HudSnapshot; onAgain: () => void }) {
  const t = simText(lang)
  const r = hud.result!
  const idx = EXERCISES.findIndex((e) => e.id === ex.id)
  const next = EXERCISES[idx + 1]
  return (
    <div className="sim-overlay">
      <div className="sim-modal">
        <h2 className={r.failed ? 'bad' : 'good'}>{r.failed ? t.failed : t.done}</h2>
        {r.failed && <p className="sim-warn">{tx(lang, r.failed)}</p>}
        {!r.failed && <div className="sim-stars">{[1, 2, 3].map((n) => <Star key={n} size={34} className={n <= r.stars ? 'on' : ''} />)}</div>}
        <table className="sim-result"><tbody>
          <tr><td>{t.time}</td><td>{mmss(r.time)}</td></tr>
          {r.accuracy !== null && <tr><td>{t.accuracy}</td><td>{r.accuracy}%</td></tr>}
          {r.touchdown !== null && <tr><td>{t.touchdown}</td><td>{fmt(r.touchdown)} {t.ms}</td></tr>}
          <tr><td>{t.penalties}</td><td>{r.penalties.length ? r.penalties.map((p) => tx(lang, p)).join(', ') : t.none}</td></tr>
        </tbody></table>
        <div className="sim-modal-actions">
          <Link className="sim-btn" to="/lecture/10">{t.list}</Link>
          <button className="sim-btn" onClick={onAgain} type="button"><RotateCcw size={16} /> {t.again}</button>
          {next && !r.failed && <Link className="sim-btn primary" to={`/sim/${next.id}`}>{t.next} →</Link>}
        </div>
      </div>
    </div>
  )
}

export function CameraFrame({ show }: { show: boolean }) {
  if (!show) return null
  return <div className="sim-viewfinder"><span className="c tl" /><span className="c tr" /><span className="c bl" /><span className="c br" /><span className="center" /></div>
}
