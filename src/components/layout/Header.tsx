import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Menu, X, ArrowUpRight } from 'lucide-react'
import { LANGS, useI18n } from '../../i18n'

const menu = [
  { id: 'home', key: 'nav.home' },
  { id: 'lectures', key: 'nav.lectures' },
  { id: 'lab', key: 'nav.lab' },
  { id: 'sources', key: 'nav.sources' },
  { id: 'contact', key: 'nav.contact' },
] as const

export function Header() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { lang, setLang, t } = useI18n()
  const go = (id: string) => {
    setOpen(false)
    if (id === 'lab') { navigate('/lab'); return }
    if (location.pathname !== '/') {
      navigate(`/?section=${id}`)
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }
  const switcher = (
    <div className="lang-switch" role="group" aria-label={t('nav.lang')}>
      {LANGS.map((item) => (
        <button key={item.id} type="button" aria-pressed={lang === item.id}
          className={lang === item.id ? 'active' : ''} onClick={() => setLang(item.id)}>{item.label}</button>
      ))}
    </div>
  )
  return (
    <header className="site-header">
      <div className="container header-inner">
        <button type="button" onClick={() => go('home')} className="brand" aria-label={t('nav.homeAria')}>
          <span className="brand-emblem"><span className="emblem-cross">✦</span></span>
          <span className="brand-label"><strong>IDSAI <em>Drone Center</em></strong><small>UAS EDUCATION PLATFORM</small></span>
        </button>
        <nav className={`site-nav ${open ? 'nav-open' : ''}`} aria-label={t('nav.mainAria')}>
          {menu.map(item => <button key={item.id} type="button" onClick={() => go(item.id)}>{t(item.key)}</button>)}
          {switcher}
          <button type="button" className="nav-cta" onClick={() => go('lectures')}>{t('nav.start')} <ArrowUpRight size={16} /></button>
        </nav>
        <div className="header-mobile-tools">
          {switcher}
          <button className="menu-toggle" type="button" aria-label={open ? t('nav.close') : t('nav.open')}
            aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={23} /> : <Menu size={23} />}</button>
        </div>
      </div>
    </header>
  )
}
