import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, ArrowUpRight, BookOpen, CheckCircle2, ClipboardList, Clock3, FileText, Layers3 } from 'lucide-react'
import type { LectureDatabase, MaterialGroups } from '../types/lecture'
import { MaterialSection } from '../components/viewers/MaterialSections'
import { DroneLabPreview } from '../components/scene/DroneLabPreview'
import { hasMaterials } from '../lib/assets'
import { localizeLecture, useI18n } from '../i18n'

const sections: { kind: keyof MaterialGroups; title: 'sec.presentations' | 'sec.videos' | 'sec.models' | 'sec.virtualTours' | 'sec.practices' | 'sec.additional'; sub: 'sec.presentationsSub' | 'sec.videosSub' | 'sec.modelsSub' | 'sec.virtualToursSub' | 'sec.practicesSub' | 'sec.additionalSub' }[] = [
  { kind: 'presentations', title: 'sec.presentations', sub: 'sec.presentationsSub' },
  { kind: 'videos', title: 'sec.videos', sub: 'sec.videosSub' },
  { kind: 'models', title: 'sec.models', sub: 'sec.modelsSub' },
  { kind: 'virtualTours', title: 'sec.virtualTours', sub: 'sec.virtualToursSub' },
  { kind: 'practices', title: 'sec.practices', sub: 'sec.practicesSub' },
  { kind: 'additional', title: 'sec.additional', sub: 'sec.additionalSub' },
]

export function LecturePage({ database }: { database: LectureDatabase }) {
  const { id } = useParams<{ id: string }>()
  const { lang, t } = useI18n()
  const source = database.lectures.find((item) => item.id === id)
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'auto' }) }, [id])
  if (!source) return <main className="not-found container"><h1>{t('lecture.notFound')}</h1><Link to="/?section=lectures"><ArrowLeft size={16} /> {t('lecture.backAll')}</Link></main>
  const lecture = localizeLecture(source, lang)
  const ready = hasMaterials(lecture.materials)
  const practice = lecture.kind === 'practice'
  const showLab = lecture.number === 1
  const visible = sections.filter((s) => lecture.materials[s.kind]?.length || (s.kind === 'models' && showLab))
  return <main className="lecture-page">
    <div className="container lecture-breadcrumb"><Link to="/?section=lectures"><ArrowLeft size={16}/> {t('lecture.list')}</Link><span>/</span><span>{practice ? t('lecture.crumbPractice') : t('lecture.crumb', { n: String(lecture.number).padStart(2,'0') })}</span></div>
    <div className="lecture-header-area"><div className="container lecture-header-grid">
      <motion.div initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} transition={{duration:.5}}>
        <div className="section-eyebrow"><span className="small-dash"/> {String(lecture.number).padStart(2,'0')} / {String(database.lectures.length).padStart(2,'0')} · {t('lecture.module')}</div>
        <h1>{lecture.title}</h1><p>{lecture.introduction}</p>
        <div className="lecture-header-tags"><span><BookOpen size={16}/> {practice ? t('card.practice') : t('lecture.tag', { n: lecture.number })}</span><span className={ready ? 'tag-ready' : ''}><Layers3 size={15}/>{ready ? t('lecture.ready') : t('lecture.soon')}</span></div>
      </motion.div>
      <div className="lecture-hero-mark" aria-hidden="true"><div className="lecture-mark-ring"><span>{String(lecture.number).padStart(2,'0')}</span></div><small>IDSAI · DRONE CENTER</small></div>
    </div></div>
    <div className="container lecture-content-container">
      <div className="lecture-overview-grid">
        <section className="overview-card"><div className="overview-icon"><ClipboardList size={21}/></div><h2>{practice ? t('lecture.contentPractice') : t('lecture.content')}</h2><ul className="topic-list">{lecture.topics.map((topic,i) => <li key={i}><span>{String(i+1).padStart(2,'0')}</span>{topic}</li>)}</ul></section>
        <section className="overview-card"><div className="overview-icon"><CheckCircle2 size={21}/></div><h2>{t('lecture.outcomes')}</h2><ul className="outcome-list">{lecture.outcomes.map((outcome,i) => <li key={i}><CheckCircle2 size={17}/>{outcome}</li>)}</ul></section>
      </div>
      {visible.map((s) => (
        <MaterialSection key={s.kind} title={t(s.title)} subtitle={t(s.sub)} kind={s.kind} materials={lecture.materials[s.kind]}>
          {s.kind === 'models' && showLab ? <DroneLabPreview /> : undefined}
        </MaterialSection>
      ))}
      {!ready && <div className="empty-material"><div className="empty-material-icon"><Clock3 size={21} /></div><div><strong>{t('card.soon')}</strong><p>{t('lecture.empty')}</p></div></div>}
      <div className="lecture-page-end"><div><FileText size={21}/><span>{t('lecture.end')}</span></div>
        <Link to="/?section=lectures">{t('lecture.back')} <ArrowUpRight size={17}/></Link>
      </div>
    </div>
  </main>
}
