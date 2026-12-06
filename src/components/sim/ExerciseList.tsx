import { Link } from 'react-router-dom'
import { ArrowUpRight, Keyboard, Star } from 'lucide-react'
import { useI18n } from '../../i18n'
import { EXERCISES } from '../../sim/exercises'
import { loadBest } from '../../sim/controller'
import { simText } from '../../sim/strings'

export function ExerciseList() {
  const { lang } = useI18n()
  const t = simText(lang)
  const best = loadBest()
  const groups: ('basic' | 'line')[] = ['basic', 'line']
  return (
    <div className="ex-list">
      <div className="ex-keys"><Keyboard size={20} />
        <div>
          <b>{t.keysTitle}</b>
          <p><kbd>Enter</kbd> {t.k_arm} · <kbd>W</kbd><kbd>S</kbd> {t.k_throttle} · <kbd>A</kbd><kbd>D</kbd> {t.k_yaw} · <kbd>↑</kbd><kbd>↓</kbd> {t.k_pitch} · <kbd>←</kbd><kbd>→</kbd> {t.k_roll} · <kbd>V</kbd> {t.k_cam} · <kbd>?</kbd> {t.k_help}</p>
        </div>
      </div>
      {groups.map((g) => (
        <section key={g} className="ex-group">
          <h3>{g === 'basic' ? t.basic : t.line}</h3>
          <div className="ex-grid">
            {EXERCISES.filter((e) => e.group === g).map((e) => (
              <Link key={e.id} to={`/sim/${e.id}`} className="ex-card">
                <span className="ex-icon">{e.icon}</span>
                <span className="ex-body"><strong>{e.title[lang]}</strong><small>{e.goal[lang]}</small></span>
                <span className="ex-foot">
                  <span className="ex-stars" aria-label={t.best}>{[1, 2, 3].map((n) => <Star key={n} size={14} className={n <= (best[e.id] || 0) ? 'on' : ''} />)}</span>
                  <span className="ex-open">{t.openSim} <ArrowUpRight size={15} /></span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
