import { ExternalLink, FileText, Library } from 'lucide-react'
import type { SourceGroup } from '../../types/lecture'
import { safeExternal } from '../../lib/assets'
import { useI18n } from '../../i18n'

export function SourcesSection({ groups }: { groups: SourceGroup[] }) {
  const { lang, t } = useI18n()
  const ru = lang === 'ru'
  return (
    <section id="sources" className="sources-section">
      <div className="container">
        <div className="lectures-topline"><div className="section-eyebrow"><span className="small-dash" /> {t('sources.eyebrow')}</div><span className="section-number">{t('sources.section')}</span></div>
        <div className="section-title-row"><div><h2>{t('sources.title1')}<span>{t('sources.title2')}</span></h2><p>{t('sources.subtitle')}</p></div>
          <div className="section-title-aside"><Library size={24} /></div>
        </div>
        <div className="sources-groups">
          {groups.map((group, gi) => (
            <div className="sources-group" key={gi}>
              <h3>{(ru && group.ru?.title) || group.title}</h3>
              {group.note && <p className="sources-note">{(ru && group.ru?.note) || group.note}</p>}
              <ul>
                {group.items.map((item, i) => {
                  const title = (ru && item.ru?.title) || item.title
                  const url = safeExternal((ru && item.ru?.url) || item.url)
                  return <li key={i}>
                    {url
                      ? <a className="source-item" href={url} target="_blank" rel="noopener noreferrer"><span className="source-num">{String(i + 1).padStart(2, '0')}</span><span className="source-title">{title}</span><ExternalLink size={16} /></a>
                      : <div className="source-item"><span className="source-num">{String(i + 1).padStart(2, '0')}</span><span className="source-title">{title}</span><FileText size={16} /></div>}
                  </li>
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
