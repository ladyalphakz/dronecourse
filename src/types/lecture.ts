export type Material = {
  title: string
  description?: string
  path?: string
  url?: string
  type?: 'pdf' | 'pptx' | 'mp4' | 'youtube' | 'glb' | 'gltf' | 'link'
  embeddable?: boolean
  /** Russian overrides: any field here replaces the Kazakh one when the site is in Russian. */
  ru?: Partial<Pick<Material, 'title' | 'description' | 'path' | 'url'>>
}
export type MaterialGroups = {
  presentations: Material[]
  videos: Material[]
  models: Material[]
  virtualTours: Material[]
  practices: Material[]
  additional: Material[]
}
export type Lecture = {
  id: string
  number: number
  /** "practice" marks the hands-on simulator module. */
  kind?: 'lecture' | 'practice'
  title: string
  icon: string
  introduction: string
  topics: string[]
  outcomes: string[]
  materials: MaterialGroups
  ru?: Partial<Pick<Lecture, 'title' | 'introduction' | 'topics' | 'outcomes'>>
}
export type SourceItem = {
  title: string
  url?: string
  ru?: { title?: string; url?: string }
}
export type SourceGroup = {
  title: string
  note?: string
  ru?: { title?: string; note?: string }
  items: SourceItem[]
}
export type LectureDatabase = {
  courseTitle: string
  university: string
  contactEmail: string
  ru?: { courseTitle?: string; university?: string }
  /** Course-wide information sources (the program's «Ақпарат көздері»). */
  sources?: SourceGroup[]
  lectures: Lecture[]
}
