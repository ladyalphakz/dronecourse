import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { Header } from './components/layout/Header'
import { useLectures } from './hooks/useLectures'
import { HomePage } from './pages/HomePage'
import { AlertCircle, LoaderCircle } from 'lucide-react'
import { useI18n } from './i18n'

// The lecture page pulls in the PDF viewer; load it only when a lecture is opened.
const LecturePage = lazy(() => import('./pages/LecturePage').then((m) => ({ default: m.LecturePage })))
const LabPage = lazy(() => import('./pages/LabPage').then((m) => ({ default: m.LabPage })))
const SimulatorPage = lazy(() => import('./pages/SimulatorPage').then((m) => ({ default: m.SimulatorPage })))

export default function App() {
  const { data, loading, error } = useLectures()
  const { t } = useI18n()
  const spinner = <div className="app-loading"><span className="brand-mini">IDSAI <b>Drone Center</b></span><LoaderCircle className="spinning" size={25}/><p>{t('app.loading')}</p></div>
  if (loading) return spinner
  if (!data || error) return <div className="app-loading"><AlertCircle size={29}/><h2>{t('app.loadError')}</h2>
    <p>{error || t('app.noData')}</p><p>{t('app.checkData')}</p></div>
  return <><Header/><Suspense fallback={spinner}><Routes><Route path="/" element={<HomePage database={data}/>}/>
    <Route path="/lecture/:id" element={<LecturePage database={data}/>}/>
    <Route path="/lab" element={<LabPage/>}/>
    <Route path="/sim/:id" element={<SimulatorPage/>}/>
    <Route path="*" element={<HomePage database={data}/>}/></Routes></Suspense></>
}
