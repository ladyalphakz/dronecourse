
import type { ReactNode } from 'react'

import {
  Download,
  ExternalLink,
  Film,
  Box,
  NotebookPen,
  Link2,
  Presentation,
  PlayCircle
} from 'lucide-react'

import type {
  Material,
  MaterialGroups
} from '../../types/lecture'

import {
  assetUrl,
  safeExternal,
  youtubeEmbed
} from '../../lib/assets'

import { ModelViewer } from './ModelViewer'
import { ProtectedPdfViewer } from './ProtectedPdfViewer'
import { localizeMaterial, useI18n } from '../../i18n'

function materialLink(material: Material) {
  return material.path
    ? assetUrl(material.path)
    : safeExternal(material.url)
}

function materialType(material: Material): string {
  if (material.type) return material.type

  if (material.url && youtubeEmbed(material.url)) {
    return 'youtube'
  }

  const path = (material.path || material.url || '')
    .split('?')[0]
    .toLowerCase()

  if (path.endsWith('.pdf')) return 'pdf'
  if (path.endsWith('.pptx')) return 'pptx'
  if (path.endsWith('.mp4')) return 'mp4'
  if (path.endsWith('.glb')) return 'glb'
  if (path.endsWith('.gltf')) return 'gltf'

  return 'link'
}

function SingleMaterial({
  material: source
}: {
  material: Material
}) {
  const { lang, t } = useI18n()
  const material = localizeMaterial(source, lang)
  const url = materialLink(material)
  const type = materialType(material)

  if (!url) {
    return (
      <div className="invalid-material">
        {t('mat.noLink', { title: material.title })}
      </div>
    )
  }

  // PDF - тек қарауға арналған интерфейс
  if (type === 'pdf') {
    return (
      <ProtectedPdfViewer
        url={url}
        title={material.title}
        description={material.description}
      />
    )
  }

  // 3D модельдер
  if (type === 'glb' || type === 'gltf') {
    return (
      <ModelViewer
        url={url}
        title={material.title}
      />
    )
  }

  // MP4 видеолар
  if (type === 'mp4') {
    return (
      <div className="resource-detail">
        <div className="resource-head">
          <div>
            <Film size={18} />
            <strong>{material.title}</strong>
          </div>

          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t('mat.openSeparate')}
            <ExternalLink size={15} />
          </a>
        </div>

        <video
          className="video-frame"
          controls
          playsInline
          preload="metadata"
        >
          <source src={url} type="video/mp4" />
          {t('mat.noMp4')}
        </video>

        {material.description && (
          <div className="resource-hint">
            {material.description}
          </div>
        )}
      </div>
    )
  }

  // YouTube материалдары
  if (type === 'youtube') {
    const embed = youtubeEmbed(material.url || '')

    return embed ? (
      <div className="resource-detail">
        <div className="resource-head">
          <div>
            <PlayCircle size={18} />
            <strong>{material.title}</strong>
          </div>

          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t('mat.openYoutube')}
            <ExternalLink size={15} />
          </a>
        </div>

        <iframe
          title={material.title}
          className="video-frame"
          src={embed}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
    ) : (
      <ResourceLink
        url={url}
        material={material}
      />
    )
  }

  // Сыртқы интерактивті материалдар
  if (
    material.embeddable &&
    material.url &&
    safeExternal(material.url)
  ) {
    return (
      <div className="resource-detail">
        <div className="resource-head">
          <div>
            <ExternalLink size={18} />
            <strong>{material.title}</strong>
          </div>

          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t('mat.openPage')}
            <ExternalLink size={15} />
          </a>
        </div>

        <iframe
          className="video-frame"
          src={url}
          title={material.title}
          loading="lazy"
          allowFullScreen
        />

        <div className="resource-hint">
          {t('mat.iframeHint')}
        </div>
      </div>
    )
  }

  return (
    <ResourceLink
      url={url}
      material={material}
      download={type === 'pptx'}
    />
  )
}

function ResourceLink({
  url,
  material,
  download = false
}: {
  url: string
  material: Material
  download?: boolean
}) {
  const { t } = useI18n()
  const Icon = download ? Download : ExternalLink

  return (
    <a
      className="resource-link"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      download={download ? '' : undefined}
    >
      <span className="resource-link-icon">
        {download ? (
          <Presentation size={21} />
        ) : (
          <Link2 size={21} />
        )}
      </span>

      <span className="resource-link-copy">
        <strong>{material.title}</strong>
        <small>
          {material.description ||
            (download
              ? t('mat.downloadPptx')
              : t('mat.open'))}
        </small>
      </span>

      <Icon size={17} />
    </a>
  )
}

export function MaterialSection({
  title,
  subtitle,
  kind,
  materials,
  children
}: {
  title: string
  subtitle: string
  kind: keyof MaterialGroups
  materials: Material[]
  children?: ReactNode
}) {
  const Icon = {
    presentations: Presentation,
    videos: Film,
    models: Box,
    virtualTours: Box,
    practices: NotebookPen,
    additional: Link2
  }[kind]

  return (
    <section
      className="detail-content-section"
      aria-label={title}
    >
      <div className="detail-section-heading">
        <div className="detail-section-icon">
          <Icon size={20} />
        </div>

        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
      </div>

      {children}

      {materials?.length ? (
        <div className="material-stack">
          {materials.map((material, index) => (
            <SingleMaterial
              key={`${material.path || material.url || material.title}-${index}`}
              material={material}
            />
          ))}
        </div>
      ) : null}
    </section>
  )
}
