import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Box, ExternalLink, Presentation } from 'lucide-react'
import { DroneLabPreview } from '../components/scene/DroneLabPreview'
import { assetUrl } from '../lib/assets'
import { useI18n } from '../i18n'

const PRESENTATION = 'content/lecture-01/index.html'

export function LabPage() {
  const { t } = useI18n()
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'auto' }) }, [])
  const url = assetUrl(PRESENTATION)
  return <main className="lecture-page">
    <div className="container lecture-breadcrumb"><Link to="/?section=home"><ArrowLeft size={16}/> {t('nav.home')}</Link><span>/</span><span>{t('nav.lab')}</span></div>
    <div className="lecture-header-area"><div className="container lecture-header-grid">
      <motion.div initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} transition={{duration:.5}}>
        <div className="section-eyebrow"><span className="small-dash"/> {t('lab.page.eyebrow')}</div>
        <h1>{t('nav.lab')}</h1><p>{t('lab.page.intro')}</p>
      </motion.div>
      <div className="lecture-hero-mark" aria-hidden="true"><div className="lecture-mark-ring"><span>3D</span></div><small>IDSAI · DRONE CENTER</small></div>
    </div></div>
    <div className="container lecture-content-container">
      <section className="detail-content-section">
        <div className="detail-section-heading"><div className="detail-section-icon"><Box size={20}/></div>
          <div><h2>{t('lab.title')}</h2><p>{t('lab.text')}</p></div></div>
        <DroneLabPreview />
      </section>
      <section className="detail-content-section">
        <div className="detail-section-heading"><div className="detail-section-icon"><Presentation size={20}/></div>
          <div><h2>{t('lab.page.presTitle')}</h2><p>{t('lab.page.presSub')}</p></div></div>
        <div className="resource-detail">
          <div className="resource-head"><div><Presentation size={18}/><strong>{t('lab.page.presName')}</strong></div>
            <a href={url} target="_blank" rel="noopener noreferrer">{t('lab.page.fullscreen')} <ExternalLink size={15}/></a></div>
          <iframe className="lab-presentation-frame" src={url} title={t('lab.page.presName')} loading="lazy" />
        </div>
      </section>
    </div>
  </main>
}
