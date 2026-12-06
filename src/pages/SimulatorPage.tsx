import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { Canvas } from '@react-three/fiber'
import { useI18n } from '../i18n'
import { EXERCISES, findExercise, makeTrees } from '../sim/exercises'
import { SimController } from '../sim/controller'
import type { HudSnapshot } from '../sim/controller'
import { useSimInput } from '../sim/input'
import type { Action } from '../sim/input'
import { SimLoop, SimWorld } from '../sim/SimScene'
import { CameraFrame, HelpOverlay, IntroOverlay, Messages, MiniMap, PauseOverlay, ResultOverlay, Sticks, StepsPanel, Telemetry, TopBar } from '../sim/Hud'
import '../sim/sim.css'

export function SimulatorPage() {
  const { id } = useParams<{ id: string }>()
  const ex = findExercise(id)
  if (!ex) return <Navigate to="/lecture/10" replace />
  return <Simulator key={ex.id} exId={ex.id} />
}

function Simulator({ exId }: { exId: string }) {
  const ex = findExercise(exId)!
  const { lang } = useI18n()
  const trees = useMemo(() => makeTrees(), [])
  const ctrl = useMemo(() => new SimController(ex, trees), [ex, trees])
  const [hud, setHud] = useState<HudSnapshot>(() => ctrl.snapshot())
  // test hook: lets an automated check read the simulator state (enabled via localStorage)
  useEffect(() => {
    try { if (localStorage.getItem('dronecourse.debug') === '1') Object.assign(window, { __sim: ctrl, __SimController: SimController, __exercises: EXERCISES, __trees: trees }) } catch { /* ignore */ }
  }, [ctrl, trees])
  const [help, setHelp] = useState(false)
  const helpRef = useRef(help)
  helpRef.current = help

  const onAction = useCallback((a: Action) => {
    if (a === 'help') { setHelp((h) => !h); return }
    if (helpRef.current && a === 'pause') { setHelp(false); return }
    if (ctrl.status === 'intro') return
    if ((ctrl.status === 'done' || ctrl.status === 'failed') && a !== 'restart') return
    ctrl.action(a)
  }, [ctrl])
  const input = useSimInput(onAction, true)
  const readInput = useCallback((dt: number) => {
    const s = input.update(dt)
    return helpRef.current ? { throttle: 0, yaw: 0, pitch: 0, roll: 0 } : s.sticks
  }, [input])

  // pause while the help window is open, and resume when it closes
  const pausedByHelp = useRef(false)
  useEffect(() => {
    if (help && ctrl.status === 'running') { ctrl.status = 'paused'; pausedByHelp.current = true }
    if (!help && pausedByHelp.current) { pausedByHelp.current = false; if (ctrl.status === 'paused') ctrl.status = 'running' }
  }, [help, ctrl])

  useEffect(() => {
    const id = window.setInterval(() => setHud(ctrl.snapshot()), 90)
    return () => window.clearInterval(id)
  }, [ctrl])

  useEffect(() => {
    document.body.classList.add('sim-open')
    return () => document.body.classList.remove('sim-open')
  }, [])

  const gamepad = input.state.current.gamepadName
  return (
    <div className="sim-root">
      <Canvas className="sim-canvas" dpr={[1, 1.5]} camera={{ position: [0, 3, 7], fov: 60, near: 0.05, far: 2000 }} gl={{ antialias: true }}>
        <SimLoop ctrl={ctrl} readInput={readInput} />
        <SimWorld ctrl={ctrl} ex={ex} trees={trees} />
      </Canvas>
      <CameraFrame show={hud.camera === 'camera'} />
      {hud.flash > 0 && <div className="sim-flash" style={{ opacity: hud.flash }} />}
      <TopBar ex={ex} lang={lang} hud={hud} gamepad={gamepad}
        onHelp={() => setHelp(true)} onRestart={() => ctrl.action('restart')} onPause={() => ctrl.action('pause')} />
      <StepsPanel ex={ex} lang={lang} hud={hud} />
      <Telemetry lang={lang} hud={hud} />
      <Sticks lang={lang} hud={hud} />
      <MiniMap ex={ex} hud={hud} trees={trees} lang={lang} />
      <Messages lang={lang} hud={hud} />
      {hud.status === 'intro' && !help && <IntroOverlay ex={ex} lang={lang} onStart={() => ctrl.start()} onHelp={() => setHelp(true)} />}
      {hud.status === 'paused' && !help && <PauseOverlay lang={lang} onResume={() => ctrl.action('pause')} />}
      {(hud.status === 'done' || hud.status === 'failed') && hud.result && <ResultOverlay ex={ex} lang={lang} hud={hud} onAgain={() => ctrl.action('restart')} />}
      {help && <HelpOverlay lang={lang} onClose={() => setHelp(false)} />}
    </div>
  )
}
