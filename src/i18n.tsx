import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Lecture, LectureDatabase, Material } from './types/lecture'

export type Lang = 'kk' | 'ru'
export const LANGS: { id: Lang; label: string }[] = [
  { id: 'kk', label: 'ҚАЗ' },
  { id: 'ru', label: 'РУС' },
]

const kk = {
  'app.loading': 'Оқу платформасы ашылуда...',
  'app.loadError': 'Оқу материалдарын жүктеу мүмкін болмады',
  'app.noData': 'Мәліметтер файлы табылмады.',
  'app.checkData': 'public/data/lectures.json файлын және сайттың BASE_URL параметрін тексеріңіз.',

  'nav.home': 'Басты бет',
  'nav.lectures': 'Дәрістер',
  'nav.lab': '3D зертхана',
  'nav.sources': 'Ақпарат көздері',
  'nav.contact': 'Байланыс',
  'nav.start': 'Оқуды бастау',
  'nav.homeAria': 'IDSAI Drone Center — басты бет',
  'nav.mainAria': 'Негізгі навигация',
  'nav.open': 'Мәзірді ашу',
  'nav.close': 'Мәзірді жабу',
  'nav.lang': 'Тілді таңдау',

  'hero.course': 'Ұшқышсыз авиациялық жүйелерінің операторы (категория 1)',
  'hero.kicker': '36 сағат · {n} модуль · Тренажер',
  'hero.text': 'Дрондардың құрылысын зерттеңіз, ұшу қағидаларын меңгеріңіз және интерактивті ортада практикалық дағдыларыңызды дамытыңыз.',
  'hero.cta': 'Дәрістерді қарау',
  'hero.modules': '{n} оқу модулі',
  'hero.scroll': 'ТӨМЕН ЖЫЛЖЫТЫҢЫЗ',

  'lectures.eyebrow': 'КУРС ҚҰРЫЛЫМЫ',
  'lectures.section': '01 / БІЛІМ БЕРУ',
  'lectures.title1': 'Оқу ',
  'lectures.title2': 'материалдары',
  'lectures.subtitle': '«Ұшқышсыз авиациялық жүйелерінің операторы (категория 1)» курсының дәрістері мен практикалық материалдары',
  'lectures.aside': '{n} модуль',
  'lectures.asideSub': 'Бір цифрлық орта',
  'lectures.note': 'Дәріс слайдтары жарияланды',

  'sources.eyebrow': 'АҚПАРАТ КӨЗДЕРІ',
  'sources.section': '02 / НОРМАТИВТІК БАЗА',
  'sources.title1': 'Ақпарат ',
  'sources.title2': 'көздері',
  'sources.subtitle': 'Курс бағдарламасында көрсетілген заңдар, қағидалар және халықаралық құжаттар',

  'card.lecture': '{n}-ДӘРІС',
  'card.practice': 'ПРАКТИКА',
  'card.ready': 'Материал бар',
  'card.soon': 'Әзірленуде',
  'card.openAria': '{n}-модульді ашу: {title}',

  'about.eyebrow': 'БІЗ ТУРАЛЫ',
  'about.title1': 'Білім мен',
  'about.title2': 'технология тоғысқан орта.',
  'about.text': 'IDSAI Drone Center — ұшқышсыз авиациялық жүйелерді оқытуға арналған интерактивті цифрлық оқу платформасы.',
  'about.university': 'УНИВЕРСИТЕТ',
  'about.location': 'ОРНАЛАСҚАН ЖЕРІ',
  'about.city': 'Астана, Қазақстан',
  'about.contact': 'БАЙЛАНЫС',
  'footer.rights': '© 2026 IDSAI Drone Center. Барлық құқықтар қорғалған.',
  'footer.top': 'Жоғарыға',

  'lecture.notFound': 'Дәріс табылмады',
  'lecture.backAll': 'Барлық дәрістерге қайту',
  'lecture.list': 'Дәрістер тізімі',
  'lecture.crumb': '{n}-дәріс',
  'lecture.crumbPractice': 'Практика',
  'lecture.module': 'ОҚУ МОДУЛІ',
  'lecture.tag': '{n}-дәріс',
  'lecture.ready': 'Материалдар жарияланған',
  'lecture.soon': 'Материалдар толықтырылады',
  'lecture.content': 'Дәріс мазмұны',
  'lecture.contentPractice': 'Жаттығулар',
  'lecture.outcomes': 'Оқу нәтижелері',
  'lecture.empty': 'Бұл модульдің материалдары (симулятор және практикалық тапсырмалар) жақында осы бетте пайда болады.',
  'lecture.end': 'Оқу материалдары жаңартылған сайын осы бетте пайда болады.',
  'lecture.back': 'Дәрістерге қайту',

  'sec.presentations': 'Презентация',
  'sec.presentationsSub': 'Дәріс слайдтары және теориялық материалдар',
  'sec.videos': 'Бейнематериалдар',
  'sec.videosSub': 'Оқыту видеолары және YouTube дәрістері',
  'sec.models': 'Интерактивті 3D материалдар',
  'sec.modelsSub': 'Виртуалды модельдер мен зерттеу ортасы',
  'sec.virtualTours': 'Виртуалды турлар',
  'sec.virtualToursSub': 'Үшөлшемді кеңістіктер мен онлайн симуляторлар',
  'sec.practices': 'Практикалық тапсырмалар',
  'sec.practicesSub': 'Зертханалық және өздік жұмыс материалдары',
  'sec.additional': 'Нормативтік құжаттар және қосымша ресурстар',
  'sec.additionalSub': 'Заңдар, қағидалар және анықтамалықтар',

  'mat.noLink': '«{title}» материалының сілтемесі көрсетілмеген.',
  'mat.openSeparate': 'Жеке ашу',
  'mat.openYoutube': 'YouTube-та ашу',
  'mat.openPage': 'Жеке бетте ашу',
  'mat.noMp4': 'Браузер MP4 бейнесін көрсете алмады.',
  'mat.iframeHint': 'Сайт iframe көрсетуге тыйым салса, сыртқы сілтемені пайдаланыңыз.',
  'mat.downloadPptx': 'PPTX файлын жүктеу',
  'mat.open': 'Материалды ашу',

  'pdf.viewOnly': 'Тек қарау режимі',
  'pdf.loading': 'Презентация жүктелуде...',
  'pdf.error': 'PDF презентациясын ашу мүмкін болмады.',
  'pdf.slideLoading': 'Слайд ашылуда...',
  'pdf.prev': '← Алдыңғы',
  'pdf.next': 'Келесі →',
  'pdf.watermark': 'ОҚУ МАТЕРИАЛЫ',
  'pdf.notice': '© IDSAI Drone Center. Авторлық құқық қорғалған. Материал оқу мақсатында қарауға арналған. Автордың рұқсатынсыз таратуға болмайды.',

  'lab.loading': '3D модель жүктелуде...',
  'lab.noWebgl': 'Бұл құрылғыда WebGL қолжетімсіз.',
  'lab.drag': 'Модельді айналдыру үшін тінтуірмен сүйреңіз',
  'lab.kicker': 'ВИРТУАЛДЫ ЗЕРТХАНА',
  'lab.title': 'Квадрокоптердің 3D құрылысы',
  'lab.text': 'Модельді айналдырып зерттеңіз. Винттердің жұмысын бақылап, айналу жылдамдығын өзгертіңіз.',
  'lab.speed': 'Винт жылдамдығы',
  'lab.speedAria': 'Винттердің айналу жылдамдығы',
  'lab.pause': 'Тоқтату',
  'lab.resume': 'Жалғастыру',
  'lab.reset': 'Бастапқы көрініс',
  'lab.notice': 'Оқу демонстрациясы. Бұл модель нақты ұшу физикасын есептемейді.',

  'lab.page.eyebrow': 'ИНТЕРАКТИВТІ МАТЕРИАЛДАР',
  'lab.page.intro': 'Дронның құрылысын 3D модельде зерттеңіз, ал интерактивті презентациядан дрон түрлері, негізгі бөліктері және қолданылу салалары туралы біліңіз.',
  'lab.page.presTitle': 'Интерактивті 3D презентация',
  'lab.page.presSub': 'Дрон түрлері, құрылымы және ПАЖ-дың қолданылуы',
  'lab.page.presName': 'ПАЖ туралы кіріспе — 3D презентация',
  'lab.page.fullscreen': 'Толық экранда ашу',

  'model.error': '3D модель ашылмады',
  'model.errorHint': 'Файлдың жолын және GLB/GLTF форматын тексеріңіз.',
  'model.resetCamera': 'Камераны қалпына келтіру',
  'model.noWebgl': 'Бұл құрылғыда WebGL жұмыс істемейді.',
  'model.help': 'Айналдыру: сүйреу · Масштабтау: тінтуір дөңгелегі',

  'scene.aria': 'Үш дронның 3D ұшу анимациясы',
  'scene.loading': '3D дрондар жүктелуде...',
  'scene.live': 'Нақты уақыттағы 3D көрініс',
  'scene.fallbackAria': '3D көрсетуді қолдамайтын құрылғыға арналған дрон белгісі',
  'scene.fallback': '3D көрініс құрылғыңызда қолжетімсіз',
  'scene.needWebgl': 'WebGL қолдауы қажет',
}

type Key = keyof typeof kk

const ru: Record<Key, string> = {
  'app.loading': 'Учебная платформа загружается...',
  'app.loadError': 'Не удалось загрузить учебные материалы',
  'app.noData': 'Файл данных не найден.',
  'app.checkData': 'Проверьте файл public/data/lectures.json и параметр BASE_URL сайта.',

  'nav.home': 'Главная',
  'nav.lectures': 'Лекции',
  'nav.lab': '3D-лаборатория',
  'nav.sources': 'Источники',
  'nav.contact': 'Контакты',
  'nav.start': 'Начать обучение',
  'nav.homeAria': 'IDSAI Drone Center — главная',
  'nav.mainAria': 'Основная навигация',
  'nav.open': 'Открыть меню',
  'nav.close': 'Закрыть меню',
  'nav.lang': 'Выбор языка',

  'hero.course': 'Оператор беспилотных авиационных систем (Категория 1)',
  'hero.kicker': '36 часов · {n} модулей · Тренажер',
  'hero.text': 'Изучите устройство дронов, освойте правила полетов и развивайте практические навыки в интерактивной среде.',
  'hero.cta': 'Смотреть лекции',
  'hero.modules': '{n} учебных модулей',
  'hero.scroll': 'ПРОКРУТИТЕ ВНИЗ',

  'lectures.eyebrow': 'СТРУКТУРА КУРСА',
  'lectures.section': '01 / ОБУЧЕНИЕ',
  'lectures.title1': 'Учебные ',
  'lectures.title2': 'материалы',
  'lectures.subtitle': 'Лекции и практические материалы курса «Оператор беспилотных авиационных систем (Категория 1)»',
  'lectures.aside': '{n} модулей',
  'lectures.asideSub': 'Единая цифровая среда',
  'lectures.note': 'Слайды лекций опубликованы',

  'sources.eyebrow': 'ИСТОЧНИКИ ИНФОРМАЦИИ',
  'sources.section': '02 / НОРМАТИВНАЯ БАЗА',
  'sources.title1': 'Источники ',
  'sources.title2': 'информации',
  'sources.subtitle': 'Законы, правила и международные документы, указанные в программе курса',

  'card.lecture': 'ЛЕКЦИЯ {n}',
  'card.practice': 'ПРАКТИКА',
  'card.ready': 'Материалы есть',
  'card.soon': 'В разработке',
  'card.openAria': 'Открыть модуль {n}: {title}',

  'about.eyebrow': 'О НАС',
  'about.title1': 'Среда, где встречаются',
  'about.title2': 'знания и технологии.',
  'about.text': 'IDSAI Drone Center — интерактивная цифровая учебная платформа для обучения работе с беспилотными авиационными системами.',
  'about.university': 'УНИВЕРСИТЕТ',
  'about.location': 'МЕСТОПОЛОЖЕНИЕ',
  'about.city': 'Астана, Казахстан',
  'about.contact': 'КОНТАКТЫ',
  'footer.rights': '© 2026 IDSAI Drone Center. Все права защищены.',
  'footer.top': 'Наверх',

  'lecture.notFound': 'Лекция не найдена',
  'lecture.backAll': 'Вернуться ко всем лекциям',
  'lecture.list': 'Список лекций',
  'lecture.crumb': 'Лекция {n}',
  'lecture.crumbPractice': 'Практика',
  'lecture.module': 'УЧЕБНЫЙ МОДУЛЬ',
  'lecture.tag': 'Лекция {n}',
  'lecture.ready': 'Материалы опубликованы',
  'lecture.soon': 'Материалы дополняются',
  'lecture.content': 'Содержание лекции',
  'lecture.contentPractice': 'Упражнения',
  'lecture.outcomes': 'Результаты обучения',
  'lecture.empty': 'Материалы этого модуля (симулятор и практические задания) скоро появятся на этой странице.',
  'lecture.end': 'Учебные материалы появляются на этой странице по мере обновления.',
  'lecture.back': 'Вернуться к лекциям',

  'sec.presentations': 'Презентация',
  'sec.presentationsSub': 'Слайды лекции и теоретические материалы',
  'sec.videos': 'Видеоматериалы',
  'sec.videosSub': 'Обучающие видео и лекции на YouTube',
  'sec.models': 'Интерактивные 3D-материалы',
  'sec.modelsSub': 'Виртуальные модели и среда для изучения',
  'sec.virtualTours': 'Виртуальные туры',
  'sec.virtualToursSub': 'Трехмерные пространства и онлайн-симуляторы',
  'sec.practices': 'Практические задания',
  'sec.practicesSub': 'Материалы для лабораторной и самостоятельной работы',
  'sec.additional': 'Нормативные документы и дополнительные ресурсы',
  'sec.additionalSub': 'Законы, правила и справочные материалы',

  'mat.noLink': 'Для материала «{title}» не указана ссылка.',
  'mat.openSeparate': 'Открыть отдельно',
  'mat.openYoutube': 'Открыть на YouTube',
  'mat.openPage': 'Открыть на отдельной странице',
  'mat.noMp4': 'Браузер не смог воспроизвести видео MP4.',
  'mat.iframeHint': 'Если сайт запрещает показ во фрейме, воспользуйтесь внешней ссылкой.',
  'mat.downloadPptx': 'Скачать файл PPTX',
  'mat.open': 'Открыть материал',

  'pdf.viewOnly': 'Только просмотр',
  'pdf.loading': 'Презентация загружается...',
  'pdf.error': 'Не удалось открыть PDF-презентацию.',
  'pdf.slideLoading': 'Слайд открывается...',
  'pdf.prev': '← Назад',
  'pdf.next': 'Далее →',
  'pdf.watermark': 'УЧЕБНЫЙ МАТЕРИАЛ',
  'pdf.notice': '© IDSAI Drone Center. Авторские права защищены. Материал предназначен для просмотра в учебных целях. Распространение без разрешения автора запрещено.',

  'lab.loading': '3D-модель загружается...',
  'lab.noWebgl': 'На этом устройстве WebGL недоступен.',
  'lab.drag': 'Чтобы вращать модель, перетаскивайте ее мышью',
  'lab.kicker': 'ВИРТУАЛЬНАЯ ЛАБОРАТОРИЯ',
  'lab.title': '3D-устройство квадрокоптера',
  'lab.text': 'Вращайте и изучайте модель. Наблюдайте за работой винтов и меняйте скорость их вращения.',
  'lab.speed': 'Скорость винтов',
  'lab.speedAria': 'Скорость вращения винтов',
  'lab.pause': 'Остановить',
  'lab.resume': 'Продолжить',
  'lab.reset': 'Исходный вид',
  'lab.notice': 'Учебная демонстрация. Эта модель не рассчитывает реальную физику полета.',

  'lab.page.eyebrow': 'ИНТЕРАКТИВНЫЕ МАТЕРИАЛЫ',
  'lab.page.intro': 'Изучите устройство дрона на 3D-модели, а в интерактивной презентации узнайте о типах дронов, основных компонентах и сферах применения.',
  'lab.page.presTitle': 'Интерактивная 3D-презентация',
  'lab.page.presSub': 'Типы дронов, устройство и применение БАС (на казахском языке)',
  'lab.page.presName': 'Введение в БАС — 3D-презентация',
  'lab.page.fullscreen': 'Открыть на весь экран',

  'model.error': 'Не удалось открыть 3D-модель',
  'model.errorHint': 'Проверьте путь к файлу и формат GLB/GLTF.',
  'model.resetCamera': 'Сбросить камеру',
  'model.noWebgl': 'На этом устройстве WebGL не работает.',
  'model.help': 'Вращение: перетаскивание · Масштаб: колесо мыши',

  'scene.aria': '3D-анимация полета трех дронов',
  'scene.loading': '3D-дроны загружаются...',
  'scene.live': '3D-вид в реальном времени',
  'scene.fallbackAria': 'Значок дрона для устройств без поддержки 3D',
  'scene.fallback': '3D-вид недоступен на вашем устройстве',
  'scene.needWebgl': 'Требуется поддержка WebGL',
}

const dict: Record<Lang, Record<Key, string>> = { kk, ru }
const STORAGE_KEY = 'dronecourse.lang'

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'kk' || saved === 'ru') return saved
  } catch { /* storage unavailable */ }
  return 'kk'
}

type Ctx = { lang: Lang; setLang: (lang: Lang) => void; t: (key: Key, vars?: Record<string, string | number>) => string }
const I18nContext = createContext<Ctx | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang)
  const setLang = useCallback((next: Lang) => {
    setLangState(next)
    try { localStorage.setItem(STORAGE_KEY, next) } catch { /* ignore */ }
  }, [])
  useEffect(() => {
    document.documentElement.lang = lang
    document.title = lang === 'ru'
      ? 'IDSAI Drone Center | Беспилотные авиационные системы'
      : 'IDSAI Drone Center | Ұшқышсыз авиациялық жүйелер'
  }, [lang])
  const t = useCallback((key: Key, vars?: Record<string, string | number>) => {
    let text = dict[lang][key] ?? dict.kk[key] ?? key
    if (vars) for (const [name, value] of Object.entries(vars)) text = text.split(`{${name}}`).join(String(value))
    return text
  }, [lang])
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider')
  return ctx
}

/** Returns the lecture with its Russian fields applied when lang is ru. */
export function localizeLecture(lecture: Lecture, lang: Lang): Lecture {
  if (lang === 'kk' || !lecture.ru) return lecture
  return { ...lecture, ...lecture.ru }
}

export function localizeMaterial(material: Material, lang: Lang): Material {
  if (lang === 'kk' || !material.ru) return material
  return { ...material, ...material.ru }
}

export function localizeDatabase(db: LectureDatabase, lang: Lang) {
  return {
    courseTitle: lang === 'ru' && db.ru?.courseTitle ? db.ru.courseTitle : db.courseTitle,
    university: lang === 'ru' && db.ru?.university ? db.ru.university : db.university,
  }
}
