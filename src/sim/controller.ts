import { createDrone, distXZ, horizSpeed, stepDrone } from './physics'
import type { DroneState, Env, SimInput } from './physics'
import type { Action } from './input'
import type { Ctx, Exercise, MsgKind, Text, Tree } from './exercises'
import { makeEnv } from './exercises'

export type CameraMode = 'chase' | 'observer' | 'camera'
export const CAMERA_MODES: CameraMode[] = ['chase', 'observer', 'camera']
export type Status = 'intro' | 'running' | 'paused' | 'done' | 'failed'

export type Message = { id: number; text: Text; kind: MsgKind; at: number }

export type Result = {
  time: number
  penalties: Text[]
  touchdown: number | null
  accuracy: number | null
  stars: number
  failed: Text | null
}

export type HudSnapshot = {
  status: Status
  step: number
  stepProgress: number
  stepCount: string | null
  alt: number
  dist: number
  hSpeed: number
  vSpeed: number
  heading: number
  battery: number
  mode: DroneState['mode']
  armed: boolean
  onGround: boolean
  sticks: SimInput
  guide: Ctx['guide']
  messages: Message[]
  time: number
  camera: CameraMode
  result: Result | null
  pos: { x: number; z: number }
  yaw: number
  wind: { x: number; z: number }
  lineDist: number | null
  gatesPassed: number
  photosTaken: number[]
  flash: number
}

const BEST_KEY = 'dronecourse.sim.best'
export function loadBest(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(BEST_KEY) || '{}') } catch { return {} }
}
function saveBest(id: string, stars: number) {
  try {
    const all = loadBest()
    if (!all[id] || all[id] < stars) { all[id] = stars; localStorage.setItem(BEST_KEY, JSON.stringify(all)) }
  } catch { /* storage unavailable */ }
}

export class SimController {
  ex: Exercise
  trees: Tree[]
  env!: Env
  s!: DroneState
  step = 0
  stepProgress = 0
  stepCount: string | null = null
  mem: Ctx['mem'] = {}
  guide: Ctx['guide'] = null
  status: Status = 'intro'
  time = 0
  messages: Message[] = []
  penalties: Text[] = []
  gatesPassed = 0
  photosTaken: number[] = []
  photoRequest = false
  camera: CameraMode = 'chase'
  result: Result | null = null
  sticks: SimInput = { throttle: 0, yaw: 0, pitch: 0, roll: 0 }
  flash = 0
  private msgId = 0

  constructor(ex: Exercise, trees: Tree[]) {
    this.ex = ex
    this.trees = trees
    this.reset()
  }

  reset() {
    this.env = makeEnv(this.ex, this.trees)
    this.s = createDrone({ x: 0, y: 0, z: 0 }, this.ex.spawnYaw ?? 0)
    this.step = 0; this.stepProgress = 0; this.stepCount = null
    this.mem = {}; this.guide = null; this.time = 0
    this.messages = []; this.penalties = []; this.gatesPassed = 0; this.photosTaken = []
    this.result = null; this.flash = 0
    if (this.status !== 'intro') this.status = 'running'
  }

  say(text: Text, kind: MsgKind = 'info') {
    this.messages = [...this.messages.filter((m) => this.time - m.at < 6).slice(-2), { id: ++this.msgId, text, kind, at: this.time }]
  }

  start() { this.status = 'running' }

  action(a: Action) {
    if (a === 'help') return
    if (a === 'restart') { this.status = 'running'; this.reset(); return }
    if (a === 'pause') {
      if (this.status === 'running') this.status = 'paused'
      else if (this.status === 'paused') this.status = 'running'
      return
    }
    if (this.status !== 'running') return
    const s = this.s
    if (a === 'arm') {
      if (s.onGround) {
        s.armed = !s.armed
        this.say(s.armed ? { kk: 'Моторлар іске қосылды', ru: 'Моторы запущены' } : { kk: 'Моторлар сөндірілді', ru: 'Моторы выключены' }, 'info')
      } else {
        this.say({ kk: 'Ауада моторларды сөндіруге болмайды — алдымен қоныңыз', ru: 'В воздухе моторы выключать нельзя — сначала приземлитесь' }, 'warn')
      }
    }
    if (a === 'rth') {
      if (s.onGround) return
      if (s.mode === 'ATTI') { this.say({ kk: 'GPS жоқ: автоматты оралу жұмыс істемейді', ru: 'Нет GPS: автовозврат не работает' }, 'danger'); return }
      if (s.mode === 'RTH') { s.mode = 'GPS'; this.say({ kk: 'Автоматты оралу тоқтатылды', ru: 'Автовозврат отменен' }, 'info') }
      else { s.mode = 'RTH'; this.say({ kk: 'Үйге автоматты оралу (RTH) қосылды', ru: 'Включен автоматический возврат домой (RTH)' }, 'info') }
    }
    if (a === 'camera') this.camera = CAMERA_MODES[(CAMERA_MODES.indexOf(this.camera) + 1) % CAMERA_MODES.length]
    if (a === 'photo') { this.photoRequest = true; this.flash = 1 }
  }

  tick(dt: number, sticks: SimInput) {
    this.sticks = sticks
    this.flash = Math.max(0, this.flash - dt * 3)
    if (this.status !== 'running') return
    this.time += dt
    // any stick movement cancels automatic return, as on real drones
    if (this.s.mode === 'RTH' && Object.values(sticks).some((v) => Math.abs(v) > 0.5)) {
      this.s.mode = 'GPS'; this.say({ kk: 'Басқару сізде: автоматты оралу тоқтатылды', ru: 'Управление у вас: автовозврат отменен' }, 'info')
    }
    stepDrone(this.s, sticks, this.env, dt, this.time)

    if (this.s.crashed) {
      const reason: Text = this.s.crashReason === 'tree'
        ? { kk: 'Дрон ағашқа соғылды', ru: 'Дрон врезался в дерево' }
        : { kk: 'Дрон жерге қатты соғылды (тым жылдам түсті)', ru: 'Дрон ударился о землю (слишком быстрое снижение)' }
      this.finish(reason)
      return
    }
    if (this.s.battery <= 0 && this.s.onGround && this.step < this.ex.steps.length - 1) {
      this.finish({ kk: 'Батарея толық таусылды — дрон мәжбүрлі түрде қонды', ru: 'Батарея полностью разряжена — вынужденная посадка' })
      return
    }

    const ctx: Ctx = {
      s: this.s, env: this.env, dt, time: this.time, mem: this.mem,
      say: (t, k) => this.say(t, k),
      penalty: (t) => { this.penalties.push(t); this.say(t, 'warn') },
      guide: this.guide, photo: this.photoRequest,
      gatesPassed: this.gatesPassed, photosTaken: this.photosTaken,
    }
    if (this.photoRequest && this.ex.id !== 'photo') this.say({ kk: 'Сурет түсірілді', ru: 'Снимок сделан' }, 'info')
    const current = this.ex.steps[this.step]
    const res = current.update(ctx)
    this.guide = ctx.guide
    this.gatesPassed = ctx.gatesPassed
    this.photoRequest = false
    this.stepProgress = Math.max(0, Math.min(1, res.progress ?? 0))
    this.stepCount = res.count ?? null
    if (res.done) {
      this.step += 1
      this.stepProgress = 0; this.stepCount = null
      if (this.step >= this.ex.steps.length) this.finish(null)
      else this.say(this.ex.steps[this.step].text, 'success')
    }
  }

  private finish(failed: Text | null) {
    const pathTime = this.mem.pathTime as number | undefined
    const accuracy = this.ex.usesAccuracy && pathTime ? Math.round(100 * ((this.mem.onLine as number) || 0) / pathTime) : null
    let stars = 0
    if (!failed) {
      stars = 3
      if (this.penalties.length >= 1) stars = 2
      if (this.penalties.length >= 3) stars = 1
      if (accuracy !== null) stars = Math.min(stars, accuracy >= 85 ? 3 : accuracy >= 65 ? 2 : 1)
      saveBest(this.ex.id, stars)
    }
    this.result = {
      time: this.time, penalties: this.penalties,
      touchdown: (this.mem.touchdown as number | undefined) ?? null,
      accuracy, stars, failed,
    }
    this.status = failed ? 'failed' : 'done'
  }

  snapshot(): HudSnapshot {
    const s = this.s
    return {
      status: this.status, step: this.step, stepProgress: this.stepProgress, stepCount: this.stepCount,
      alt: s.pos.y, dist: distXZ(s.pos, this.env.home), hSpeed: horizSpeed(s), vSpeed: s.vel.y,
      heading: ((-s.yaw * 180 / Math.PI) % 360 + 360) % 360,
      battery: s.battery, mode: s.mode, armed: s.armed, onGround: s.onGround,
      sticks: { ...this.sticks }, guide: this.guide ? { ...this.guide } : null,
      messages: this.messages.filter((m) => this.time - m.at < 6 || this.status !== 'running'),
      time: this.time, camera: this.camera, result: this.result,
      pos: { x: s.pos.x, z: s.pos.z }, yaw: s.yaw,
      wind: { x: this.env.wind.x, z: this.env.wind.z },
      lineDist: (this.mem.lineDist as number | undefined) ?? null,
      gatesPassed: this.gatesPassed, photosTaken: [...this.photosTaken], flash: this.flash,
    }
  }
}
