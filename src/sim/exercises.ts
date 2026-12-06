import type { DroneState, Env, Obstacle, Vec3 } from './physics'
import { distXZ, horizSpeed } from './physics'

export type Text = { kk: string; ru: string }
export type MsgKind = 'info' | 'warn' | 'danger' | 'success'

export type Gate = { x: number; y: number; z: number; yaw: number; r: number }
export type PhotoTarget = { x: number; z: number; kind: 'tractor' | 'house' | 'cross' }
export type PathDef = { points: [number, number][]; cones?: [number, number][]; band: [number, number]; corridor: number }

/** What the 3D world needs to draw for an exercise. */
export type Scene = {
  altitudeMarker?: { y: number; band: [number, number] }
  hoverZone?: { x: number; z: number; y: number; r: number }
  waypoint?: { x: number; z: number }
  gates?: Gate[]
  photoTargets?: PhotoTarget[]
  path?: PathDef
}

export type Ctx = {
  s: DroneState
  env: Env
  dt: number
  time: number
  mem: Record<string, number | boolean | string>
  say: (text: Text, kind?: MsgKind) => void
  penalty: (text: Text) => void
  /** where the guidance arrow points (horizontal) and the altitude the pilot should aim for */
  guide: { x: number; z: number; y?: number } | null
  photo: boolean // F pressed this frame
  gatesPassed: number
  photosTaken: number[]
}

export type StepResult = { done: boolean; progress?: number; count?: string }
export type Step = { text: Text; hint?: Text; update: (c: Ctx) => StepResult }

export type Exercise = {
  id: string
  group: 'basic' | 'line'
  icon: string
  title: Text
  goal: Text
  tips: Text[]
  env?: Partial<Env>
  spawnYaw?: number
  scene: Scene
  steps: Step[]
  /** extra result rows */
  usesAccuracy?: boolean
}

const T = (kk: string, ru: string): Text => ({ kk, ru })
const HOME = { x: 0, z: 0 }
const PAD_R = 1.6

/* ---------------- reusable steps ---------------- */

function armStep(): Step {
  return {
    text: T('Моторларды іске қосыңыз', 'Запустите моторы'),
    hint: T('Enter пернесін басыңыз. Винттер айнала бастайды.', 'Нажмите Enter. Винты начнут вращаться.'),
    update: (c) => { c.guide = null; return { done: c.s.armed } },
  }
}

function disarmStep(): Step {
  return {
    text: T('Моторларды сөндіріңіз', 'Выключите моторы'),
    hint: T('Дрон жерде тұрғанда Enter басыңыз.', 'Когда дрон на земле, нажмите Enter.'),
    update: (c) => { c.guide = null; return { done: !c.s.armed && c.s.onGround } },
  }
}

function climbStep(alt: number, band: [number, number]): Step {
  return {
    text: T(`${alt} м биіктікке көтеріліңіз`, `Поднимитесь на высоту ${alt} м`),
    hint: T('W пернесін басып тұрыңыз — дрон көтеріледі. Қажетті биіктікке жеткенде W-ны жіберіңіз.', 'Удерживайте W — дрон поднимается. На нужной высоте отпустите W.'),
    update: (c) => {
      c.guide = { x: c.s.pos.x, z: c.s.pos.z, y: alt }
      return { done: !c.s.onGround && c.s.pos.y >= band[0] && c.s.pos.y <= band[1], progress: Math.min(1, c.s.pos.y / alt) }
    },
  }
}

function holdAltStep(alt: number, band: [number, number], seconds: number): Step {
  return {
    text: T(`Биіктікті ${seconds} секунд ұстаңыз`, `Удерживайте высоту ${seconds} секунд`),
    hint: T(`Биіктік ${band[0]}–${band[1]} м аралығында болуы керек. Пернелерді жіберсеңіз, дрон орнында қалықтайды.`, `Высота должна быть в пределах ${band[0]}–${band[1]} м. Если отпустить клавиши, дрон зависнет на месте.`),
    update: (c) => {
      c.guide = { x: c.s.pos.x, z: c.s.pos.z, y: alt }
      const key = `hold${alt}`
      const t = (c.mem[key] as number) || 0
      const inside = c.s.pos.y >= band[0] && c.s.pos.y <= band[1] && !c.s.onGround
      const next = inside ? t + c.dt : 0
      c.mem[key] = next
      return { done: next >= seconds, progress: next / seconds }
    },
  }
}

function landStep(text?: Text): Step {
  return {
    text: text || T('Алаңға қоныңыз', 'Приземлитесь на площадку'),
    hint: T('Алаңның (H белгісі) үстіне келіп, S пернесімен баяу түсіріңіз. Жерге жақындағанда жылдамдықты азайтыңыз.', 'Встаньте над площадкой (знак H) и плавно снижайтесь клавишей S. У земли уменьшите скорость.'),
    update: (c) => {
      c.guide = { x: HOME.x, z: HOME.z, y: 0 }
      const td = c.s.touchdowns
      const seen = (c.mem.landSeen as number) ?? td
      if (c.mem.landSeen === undefined) c.mem.landSeen = td
      if (c.s.onGround && td > seen) {
        c.mem.landSeen = td
        const speed = c.s.lastTouchdownSpeed || 0
        c.mem.touchdown = speed
        if (speed > 1.3) c.penalty(T('Қатты қону', 'Жесткая посадка'))
        if (distXZ(c.s.pos, HOME) > PAD_R) {
          c.say(T('Алаңнан тыс қондыңыз. Қайта көтеріліп, H белгісінің үстіне қоныңыз.', 'Посадка вне площадки. Поднимитесь и сядьте на знак H.'), 'warn')
          return { done: false }
        }
        return { done: true }
      }
      const d = distXZ(c.s.pos, HOME)
      return { done: false, progress: c.s.onGround ? 0 : Math.max(0, 1 - Math.min(1, d / 30)) * 0.5 + Math.max(0, 1 - c.s.pos.y / 10) * 0.5 }
    },
  }
}

function flyToStep(x: number, z: number, radius: number, text: Text, alt?: number): Step {
  return {
    text,
    hint: T('Көрсеткіш бағытымен ұшыңыз: ↑ — алға, ← → — жанға, A/D — дронды бұру.', 'Летите по стрелке: ↑ — вперед, ← → — вбок, A/D — поворот дрона.'),
    update: (c) => {
      c.guide = { x, z, y: alt }
      const d = distXZ(c.s.pos, { x, z })
      const key = `start${x},${z}`
      if (c.mem[key] === undefined) c.mem[key] = Math.max(d, 1)
      return { done: d <= radius && !c.s.onGround, progress: 1 - Math.min(1, d / (c.mem[key] as number)) }
    },
  }
}

function hoverHoldStep(x: number, z: number, y: number, r: number, band: [number, number], seconds: number): Step {
  return {
    text: T(`Нүктенің үстінде ${seconds} секунд қалықтаңыз`, `Зависните над точкой ${seconds} секунд`),
    hint: T(`Дрон сары шеңбердің ішінде (${r} м) және ${band[0]}–${band[1]} м биіктікте тұруы керек. Жел ығыстырса, қарсы жаққа сәл басыңыз.`, `Дрон должен быть внутри желтого круга (${r} м) на высоте ${band[0]}–${band[1]} м. Если сносит ветром, слегка компенсируйте в обратную сторону.`),
    update: (c) => {
      c.guide = { x, z, y }
      const inside = distXZ(c.s.pos, { x, z }) <= r && c.s.pos.y >= band[0] && c.s.pos.y <= band[1]
      const t = (c.mem.hover as number) || 0
      // leaving the zone does not reset to zero, it slowly drains: fair but strict
      const next = inside ? t + c.dt : Math.max(0, t - c.dt * 0.5)
      if (!inside && t > 0.5 && !c.mem.hoverWarned) { c.say(T('Аймақтан шығып кеттіңіз — орныңызға оралыңыз', 'Вы вышли из зоны — вернитесь'), 'warn'); c.mem.hoverWarned = true }
      if (inside) c.mem.hoverWarned = false
      c.mem.hover = next
      return { done: next >= seconds, progress: next / seconds }
    },
  }
}

function gatesStep(gates: Gate[]): Step {
  return {
    text: T('Қақпалардан ретімен өтіңіз', 'Пролетите через ворота по порядку'),
    hint: T('Әр қақпа әртүрлі биіктікте. Қақпаның ортасынан өтіңіз: биіктікті W/S-пен реттеңіз.', 'Ворота на разной высоте. Пролетайте через центр, высоту регулируйте W/S.'),
    update: (c) => {
      const i = c.gatesPassed
      if (i >= gates.length) return { done: true, progress: 1, count: `${gates.length}/${gates.length}` }
      const g = gates[i]
      const dx = c.s.pos.x - g.x, dz = c.s.pos.z - g.z, dy = c.s.pos.y - g.y
      // gate plane normal = gate facing direction
      const nx = -Math.sin(g.yaw), nz = -Math.cos(g.yaw)
      const along = dx * nx + dz * nz
      const prevKey = `gate${i}`
      const prev = c.mem[prevKey] as number | undefined
      c.mem[prevKey] = along
      const lateral = Math.hypot(dx - along * nx, dz - along * nz)
      const offset = Math.hypot(lateral, dy)
      // aim at the gate centre; when close, aim a little beyond it so the arrow leads through
      const side = Math.sign(along) || -1
      const through = Math.hypot(dx, dz) < 5 && offset < g.r
      c.guide = through ? { x: g.x - nx * side * 4, z: g.z - nz * side * 4, y: g.y } : { x: g.x, z: g.z, y: g.y }
      const crossed = prev !== undefined && Math.sign(prev) !== Math.sign(along) && Math.abs(along) < 3
      const inside = Math.abs(along) < 0.5 && offset <= g.r * 0.85
      if (crossed || inside) {
        if (offset <= g.r) {
          c.gatesPassed += 1
          c.say(T(`${i + 1}-қақпа өтілді`, `Ворота ${i + 1} пройдены`), 'success')
        } else if (Math.hypot(lateral, dy) <= g.r + 4) {
          c.say(T('Қақпаның жанынан өтіп кеттіңіз — ортасынан өтіңіз', 'Вы пролетели мимо ворот — пролетите через центр'), 'warn')
        }
      }
      return { done: c.gatesPassed >= gates.length, progress: c.gatesPassed / gates.length, count: `${c.gatesPassed}/${gates.length}` }
    },
  }
}

function photoStep(targets: PhotoTarget[], band: [number, number]): Step {
  return {
    text: T('Нысандарды жоғарыдан суретке түсіріңіз', 'Сфотографируйте объекты сверху'),
    hint: T(`Нысанның дәл үстіне келіп, ${band[0]}–${band[1]} м биіктікте тоқтаңыз. V — камера көрінісі, F — суретке түсіру.`, `Встаньте точно над объектом на высоте ${band[0]}–${band[1]} м и остановитесь. V — вид с камеры, F — снимок.`),
    update: (c) => {
      const remaining = targets.map((t, i) => ({ t, i })).filter(({ i }) => !c.photosTaken.includes(i))
      if (!remaining.length) return { done: true, progress: 1, count: `${targets.length}/${targets.length}` }
      // guide to the nearest target not yet photographed
      remaining.sort((a, b) => distXZ(c.s.pos, a.t) - distXZ(c.s.pos, b.t))
      const next = remaining[0]
      c.guide = { x: next.t.x, z: next.t.z, y: (band[0] + band[1]) / 2 }
      if (c.photo) {
        const near = remaining.find(({ t }) => distXZ(c.s.pos, t) <= 3.5)
        if (!near) c.say(T('Кадрда нысан жоқ — оның дәл үстіне келіңіз', 'В кадре нет объекта — встаньте точно над ним'), 'warn')
        else if (c.s.pos.y < band[0]) c.say(T(`Тым төмен: кемінде ${band[0]} м болуы керек`, `Слишком низко: нужно не менее ${band[0]} м`), 'warn')
        else if (c.s.pos.y > band[1]) c.say(T(`Тым биік: ${band[1]} м-ден аспаңыз`, `Слишком высоко: не выше ${band[1]} м`), 'warn')
        else if (horizSpeed(c.s) > 1) { c.say(T('Сурет бұлыңғыр шықты — алдымен толық тоқтаңыз', 'Снимок смазан — сначала полностью остановитесь'), 'warn'); c.penalty(T('Бұлыңғыр сурет', 'Смазанный снимок')) }
        else { c.photosTaken.push(near.i); c.say(T(`Сурет сақталды (${c.photosTaken.length}/${targets.length})`, `Снимок сохранен (${c.photosTaken.length}/${targets.length})`), 'success') }
      }
      return { done: false, progress: c.photosTaken.length / targets.length, count: `${c.photosTaken.length}/${targets.length}` }
    },
  }
}

/* ---------------- path following ---------------- */

function resample(points: [number, number][], spacing = 0.5): [number, number][] {
  const out: [number, number][] = [points[0]]
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i]
    const len = Math.hypot(bx - ax, bz - az)
    const n = Math.max(1, Math.round(len / spacing))
    for (let k = 1; k <= n; k++) out.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n])
  }
  return out
}

export function pathSamples(path: PathDef) { return resample(path.points) }

function followPathStep(path: PathDef): Step {
  const pts = resample(path.points)
  const every = 8 // checkpoint every ~4 m
  const checkpoints = pts.filter((_, i) => i % every === 0 || i === pts.length - 1)
  return {
    text: T('Сызықтың үстімен ұшыңыз', 'Летите точно над линией'),
    hint: T(`Дронды сары сызықтың дәл үстінде ұстаңыз, биіктік ${path.band[0]}–${path.band[1]} м. Бұрылыста A/D-мен дронның тұмсығын бұрыңыз — сонда ↑ әрқашан сызық бойымен алға апарады.`, `Держите дрон точно над желтой линией на высоте ${path.band[0]}–${path.band[1]} м. На поворотах разворачивайте нос клавишами A/D — тогда ↑ всегда ведет вперед по линии.`),
    update: (c) => {
      const idx = (c.mem.cp as number) || 0
      if (idx >= checkpoints.length) return { done: true, progress: 1 }
      const cp = checkpoints[idx]
      c.guide = { x: cp[0], z: cp[1], y: (path.band[0] + path.band[1]) / 2 }
      // distance to the nearby part of the line
      const lo = Math.max(0, idx * every - 40), hi = Math.min(pts.length - 1, idx * every + 40)
      let best = Infinity
      for (let i = lo; i < hi; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1]
        const vx = bx - ax, vz = bz - az
        const t = Math.max(0, Math.min(1, ((c.s.pos.x - ax) * vx + (c.s.pos.z - az) * vz) / (vx * vx + vz * vz || 1)))
        best = Math.min(best, Math.hypot(c.s.pos.x - (ax + vx * t), c.s.pos.z - (az + vz * t)))
      }
      c.mem.lineDist = best
      const altOk = c.s.pos.y >= path.band[0] && c.s.pos.y <= path.band[1]
      if (idx > 0 && !c.s.onGround) {
        c.mem.pathTime = ((c.mem.pathTime as number) || 0) + c.dt
        if (best <= path.corridor && altOk) c.mem.onLine = ((c.mem.onLine as number) || 0) + c.dt
        if (best > path.corridor * 2.2 && !c.mem.offWarned) { c.say(T('Сызықтан алыстап кеттіңіз — қайта оралыңыз', 'Вы отклонились от линии — вернитесь'), 'warn'); c.mem.offWarned = true }
        if (best <= path.corridor) c.mem.offWarned = false
        if (!altOk && !c.mem.altWarned) { c.say(T(`Биіктікті ${path.band[0]}–${path.band[1]} м аралығында ұстаңыз`, `Держите высоту ${path.band[0]}–${path.band[1]} м`), 'warn'); c.mem.altWarned = true }
        if (altOk) c.mem.altWarned = false
      }
      if (Math.hypot(c.s.pos.x - cp[0], c.s.pos.z - cp[1]) <= 2.4 && !c.s.onGround) c.mem.cp = idx + 1
      const acc = (c.mem.pathTime as number) > 0 ? Math.round(100 * ((c.mem.onLine as number) || 0) / (c.mem.pathTime as number)) : 100
      return { done: (c.mem.cp as number) >= checkpoints.length, progress: ((c.mem.cp as number) || 0) / checkpoints.length, count: `${acc}%` }
    },
  }
}

/* ---------------- exercise list ---------------- */

const lineSteps = (path: PathDef): Step[] => [
  armStep(),
  climbStep(3, [2, 4.5]),
  flyToStep(path.points[0][0], path.points[0][1], 2.4, T('Сызықтың басына ұшыңыз', 'Подлетите к началу линии'), 3),
  followPathStep(path),
  landStep(T('Алаңға оралып, қоныңыз', 'Вернитесь и приземлитесь на площадку')),
  disarmStep(),
]

const lineTips = [
  T('Алдымен баяу ұшыңыз: Shift басып тұрсаңыз, басқару 2,5 есе нәзік болады.', 'Сначала летите медленно: с зажатым Shift управление в 2,5 раза мягче.'),
  T('V пернесімен «Бақылаушы» көрінісіне ауысып көріңіз — нақты ұшудағыдай жерден қарайсыз.', 'Переключитесь клавишей V на вид «Наблюдатель» — как при реальном полете с земли.'),
]

function circlePoints(cx: number, cz: number, r: number, n = 72): [number, number][] {
  const pts: [number, number][] = []
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; pts.push([cx + Math.sin(a) * r, cz + Math.cos(a) * r]) }
  return pts
}
function figureEight(cx: number, cz: number, a: number, b: number, n = 120): [number, number][] {
  const pts: [number, number][] = []
  for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI * 2; pts.push([cx + a * Math.sin(t), cz - b * Math.sin(2 * t)]) }
  return pts
}
function slalom(): { points: [number, number][]; cones: [number, number][] } {
  const pts: [number, number][] = []
  const z0 = -6, len = 48, amp = 4, wave = 16
  for (let d = 0; d <= len; d += 0.5) pts.push([amp * Math.sin((2 * Math.PI * d) / wave), z0 - d])
  const cones: [number, number][] = []
  for (let d = wave / 4; d < len; d += wave / 2) cones.push([0, z0 - d])
  return { points: pts, cones }
}

const gates: Gate[] = [
  { x: 0, y: 5, z: -16, yaw: 0, r: 2.2 },
  { x: 14, y: 10, z: -32, yaw: -Math.PI / 4, r: 2.2 },
  { x: 0, y: 15, z: -46, yaw: Math.PI / 2, r: 2.2 },
  { x: -16, y: 8, z: -30, yaw: Math.PI * 0.8, r: 2.2 },
]
const photoTargets: PhotoTarget[] = [
  { x: 24, z: -18, kind: 'tractor' },
  { x: -22, z: -30, kind: 'house' },
  { x: 6, z: -42, kind: 'cross' },
]
const slalomDef = slalom()

export const EXERCISES: Exercise[] = [
  {
    id: 'takeoff', group: 'basic', icon: '01',
    title: T('Ұшып көтерілу және қону', 'Взлет и посадка'),
    goal: T('Газды (тарту күшін) біртіндеп басқарып, 3 м биіктікке көтеріліңіз, биіктікті ұстап, алаңға жұмсақ қоныңыз.', 'Плавно управляя газом (тягой), поднимитесь на 3 м, удержите высоту и мягко приземлитесь на площадку.'),
    tips: [
      T('W-ны қысқа-қысқа басу — баяу көтерілу, ұзақ басу — жылдам көтерілу.', 'Короткие нажатия W — медленный подъем, долгое — быстрый.'),
      T('Жерге 1 м қалғанда S-ті қысқа басып түсіңіз: қону жылдамдығы 1 м/с-тан аз болсын.', 'За 1 м до земли снижайтесь короткими нажатиями S: скорость посадки меньше 1 м/с.'),
    ],
    scene: { altitudeMarker: { y: 3, band: [2.5, 3.5] } },
    steps: [armStep(), climbStep(3, [2.5, 3.5]), holdAltStep(3, [2.5, 3.5], 3), landStep(), disarmStep()],
  },
  {
    id: 'hover', group: 'basic', icon: '02',
    title: T('Қалықтау, орынды ұстап тұру', 'Зависание, удержание позиции'),
    goal: T('Сары шеңбердің үстіне ұшып барып, жел соғып тұрғанда 15 секунд бір орында қалықтаңыз.', 'Подлетите к желтому кругу и при ветре удерживайте позицию 15 секунд.'),
    tips: [
      T('Пернелерді жіберсеңіз, GPS режимінде дрон өзі тоқтайды. Түзетулерді қысқа басумен жасаңыз.', 'Если отпустить клавиши, в режиме GPS дрон сам остановится. Корректируйте короткими нажатиями.'),
      T('Дронның көлеңкесіне қараңыз — ол нақты орныңызды көрсетеді.', 'Смотрите на тень дрона — она показывает ваше точное положение.'),
    ],
    env: { wind: { x: 1.6, y: 0, z: 0.6 }, gust: 1.6 },
    scene: { hoverZone: { x: 0, z: -12, y: 5, r: 1.2 } },
    steps: [armStep(), climbStep(5, [4, 6]), flyToStep(0, -12, 2, T('Сары шеңбердің үстіне ұшыңыз', 'Подлетите к желтому кругу'), 5),
      hoverHoldStep(0, -12, 5, 1.2, [4, 6], 15), landStep(T('Алаңға оралып, қоныңыз', 'Вернитесь и приземлитесь на площадку')), disarmStep()],
  },
  {
    id: 'route', group: 'basic', icon: '03',
    title: T('Маршрут бойынша ұшу (биіктікті өзгерту)', 'Полет по маршруту (изменение высоты)'),
    goal: T('Әртүрлі биіктікте тұрған 4 қақпадан ретімен өтіп, алаңға оралыңыз.', 'Пролетите через 4 ворот на разной высоте по порядку и вернитесь на площадку.'),
    tips: [
      T('Қақпаға жақындамай тұрып, биіктікті алдын ала реттеп алыңыз.', 'Набирайте нужную высоту заранее, до подлета к воротам.'),
      T('Экрандағы көрсеткіш келесі қақпаны, ал оң жақтағы ↑/↓ белгісі қажетті биіктікті көрсетеді.', 'Стрелка на экране показывает следующие ворота, а значок ↑/↓ справа — нужную высоту.'),
    ],
    scene: { gates },
    steps: [armStep(), climbStep(5, [4, 7]), gatesStep(gates), landStep(T('Алаңға оралып, қоныңыз', 'Вернитесь и приземлитесь на площадку')), disarmStep()],
  },
  {
    id: 'photo', group: 'basic', icon: '04',
    title: T('Алғашқы аэрофототүсірілім', 'Первая аэрофотосъемка'),
    goal: T('Үш нысанды (трактор, үй, белгі) 15–30 м биіктіктен, дәл үстінен суретке түсіріңіз.', 'Сфотографируйте три объекта (трактор, дом, знак) точно сверху с высоты 15–30 м.'),
    tips: [
      T('V пернесімен «Камера» көрінісіне ауысыңыз: камера төмен қарайды, нысан кадрдың ортасында болсын.', 'Клавишей V включите вид «Камера»: она смотрит вниз, объект должен быть в центре кадра.'),
      T('Суретке түсірмес бұрын толық тоқтаңыз, әйтпесе сурет бұлыңғыр шығады.', 'Перед снимком полностью остановитесь, иначе снимок будет смазан.'),
    ],
    scene: { photoTargets },
    steps: [armStep(), climbStep(20, [15, 30]), photoStep(photoTargets, [15, 30]), landStep(T('Алаңға оралып, қоныңыз', 'Вернитесь и приземлитесь на площадку')), disarmStep()],
  },
  {
    id: 'safety', group: 'basic', icon: '05',
    title: T('Қауіпсіздік және қателерге әрекет ету', 'Безопасность и реакция на ошибки'),
    goal: T('Ұшу кезінде батарея азаяды және GPS сигналы жоғалады. Дұрыс әрекет етіп, дронды алаңға аман-есен қондырыңыз.', 'В полете сядет батарея и пропадет сигнал GPS. Действуйте правильно и благополучно посадите дрон на площадку.'),
    tips: [
      T('Батарея аз болса — бірден үйге оралыңыз. H пернесі автоматты түрде үйге оралу (RTH) режимін қосады.', 'При низком заряде сразу возвращайтесь. Клавиша H включает автоматический возврат домой (RTH).'),
      T('GPS жоғалса (ATTI режимі), дрон желмен ығысады: оны желге қарсы бағытта басқарып ұстаңыз.', 'Если пропал GPS (режим ATTI), дрон сносит ветром: удерживайте его, управляя против ветра.'),
    ],
    env: { wind: { x: 2.6, y: 0, z: 0 }, gust: 0.8 },
    scene: { waypoint: { x: 26, z: -26 } },
    steps: [
      armStep(),
      climbStep(10, [8, 14]),
      flyToStep(26, -26, 3, T('Белгіленген нүктеге ұшыңыз', 'Долетите до отмеченной точки'), 10),
      {
        text: T('Батарея аз! Үйге оралыңыз', 'Батарея разряжена! Возвращайтесь домой'),
        hint: T('Қолмен ұшып оралыңыз немесе H басып, автоматты оралуды (RTH) қосыңыз.', 'Вернитесь вручную или нажмите H, чтобы включить автоматический возврат (RTH).'),
        update: (c) => {
          if (!c.mem.lowBat) {
            c.mem.lowBat = true
            c.s.battery = Math.min(c.s.battery, 25); c.env.batteryDrain = 3
            c.say(T('Батарея заряды 25%! Бірден үйге оралыңыз.', 'Заряд батареи 25%! Немедленно возвращайтесь.'), 'danger')
          }
          c.guide = { x: HOME.x, z: HOME.z, y: 10 }
          const d = distXZ(c.s.pos, HOME)
          if (d < 18 && !c.mem.gpsLost) {
            c.mem.gpsLost = true; c.mem.gpsLostAt = c.time
            c.s.mode = 'ATTI'
            c.say(T('GPS сигналы жоғалды! ATTI режимі: дрон желмен ығысады, қолмен ұстаңыз.', 'Пропал сигнал GPS! Режим ATTI: дрон сносит ветром, удерживайте вручную.'), 'danger')
          }
          return { done: !!c.mem.gpsLost, progress: 1 - Math.min(1, d / 37) }
        },
      },
      {
        text: T('GPS жоқ: желге қарсы басқарып, алаңға жақындаңыз', 'Нет GPS: управляйте против ветра и подлетите к площадке'),
        hint: T('Жел дронды шығысқа ығыстырады, дрон өздігінен тоқтамайды. Желге қарсы бағытта басқарып, алаңға қарай ұшыңыз. Мини-картадағы көрсеткіш желдің бағытын көрсетеді. RTH бұл режимде жұмыс істемейді.', 'Ветер сносит дрон на восток, сам дрон не останавливается. Управляйте против ветра и ведите дрон к площадке. Стрелка на мини-карте показывает направление ветра. RTH в этом режиме не работает.'),
        update: (c) => {
          c.guide = { x: HOME.x, z: HOME.z, y: 6 }
          const elapsed = c.time - (c.mem.gpsLostAt as number)
          if (elapsed > 14 && c.s.mode === 'ATTI') { c.s.mode = 'GPS'; c.say(T('GPS сигналы қалпына келді.', 'Сигнал GPS восстановлен.'), 'success') }
          const d = distXZ(c.s.pos, HOME)
          return { done: c.s.mode === 'GPS' && d < 8, progress: Math.min(1, elapsed / 14) }
        },
      },
      landStep(T('Батарея таусылмай тұрып алаңға қоныңыз', 'Приземлитесь до полного разряда батареи')),
      disarmStep(),
    ],
  },
  {
    id: 'line', group: 'line', icon: 'L1',
    title: T('Түзу сызық: алға және кері', 'Прямая линия: туда и обратно'),
    goal: T('40 метрлік түзу сызықпен алға ұшып, бұрылып, сол сызықпен кері оралыңыз.', 'Пролетите 40 м вперед по прямой линии, развернитесь и вернитесь по ней же.'),
    tips: lineTips, usesAccuracy: true,
    scene: { path: { points: [[0, -6], [0, -46], [0.01, -6]], band: [1.5, 5], corridor: 1.5 } },
    steps: lineSteps({ points: [[0, -6], [0, -46], [0.01, -6]], band: [1.5, 5], corridor: 1.5 }),
  },
  {
    id: 'square', group: 'line', icon: 'L2',
    title: T('Шаршы', 'Квадрат'),
    goal: T('20×20 м шаршының сызығымен ұшып, әр бұрышта дронды 90° бұрыңыз.', 'Пролетите по линии квадрата 20×20 м, на каждом углу поворачивая дрон на 90°.'),
    tips: lineTips, usesAccuracy: true,
    scene: { path: { points: [[0, -6], [0, -26], [20, -26], [20, -6], [0, -6]], band: [1.5, 5], corridor: 1.5 } },
    steps: lineSteps({ points: [[0, -6], [0, -26], [20, -26], [20, -6], [0, -6]], band: [1.5, 5], corridor: 1.5 }),
  },
  {
    id: 'circle', group: 'line', icon: 'L3',
    title: T('Шеңбер', 'Круг'),
    goal: T('Радиусы 12 м шеңбердің сызығымен бір айналым жасаңыз.', 'Сделайте один круг по линии окружности радиусом 12 м.'),
    tips: [T('Шеңберде ↑ (алға) мен A/D (бұрылу) пернелерін бірге басыңыз — дрон біркелкі доғамен ұшады.', 'На круге нажимайте ↑ (вперед) и A/D (поворот) одновременно — дрон полетит ровной дугой.'), ...lineTips],
    usesAccuracy: true,
    scene: { path: { points: circlePoints(0, -20, 12), band: [1.5, 5], corridor: 1.5 } },
    steps: lineSteps({ points: circlePoints(0, -20, 12), band: [1.5, 5], corridor: 1.5 }),
  },
  {
    id: 'eight', group: 'line', icon: '∞',
    title: T('Шексіздік белгісі ∞', 'Знак бесконечности ∞'),
    goal: T('∞ пішінді сызықпен толық өтіңіз: ортада бағытты ауыстырып, екі ілмекті де айналыңыз.', 'Пролетите по линии в форме ∞: в центре смените направление и обойдите обе петли.'),
    tips: [T('Ортаңғы қиылыста бұрылу бағыты өзгереді: оң ілмекте D, сол ілмекте A.', 'На центральном перекрестке меняется направление поворота: в правой петле D, в левой A.'), ...lineTips],
    usesAccuracy: true,
    scene: { path: { points: figureEight(0, -22, 16, 8), band: [1.5, 5], corridor: 1.6 } },
    steps: lineSteps({ points: figureEight(0, -22, 16, 8), band: [1.5, 5], corridor: 1.6 }),
  },
  {
    id: 'slalom', group: 'line', icon: 'L5',
    title: T('Слалом', 'Слалом'),
    goal: T('Қызғылт сары конустарды кезекпен оң және сол жағынан айналып, ирек сызықпен ұшыңыз.', 'Огибайте оранжевые конусы поочередно справа и слева, следуя по извилистой линии.'),
    tips: [T('Слаломда тұмсықты бұрмай, тек ← → пернелерімен жанға жылжуға да болады.', 'В слаломе можно не поворачивать нос, а смещаться вбок клавишами ← →.'), ...lineTips],
    usesAccuracy: true,
    scene: { path: { points: slalomDef.points, cones: slalomDef.cones, band: [1.5, 5], corridor: 1.5 } },
    steps: lineSteps({ points: slalomDef.points, cones: slalomDef.cones, band: [1.5, 5], corridor: 1.5 }),
  },
]

export const findExercise = (id?: string) => EXERCISES.find((e) => e.id === id)

/* ---------------- environment ---------------- */

/** Deterministic pseudo-random numbers so every student sees the same forest. */
export function rng(seed: number) {
  let s = seed >>> 0
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
}

export type Tree = { x: number; z: number; h: number; r: number; kind: 0 | 1 }
export function makeTrees(): Tree[] {
  const rand = rng(42)
  const trees: Tree[] = []
  for (let i = 0; i < 260; i++) {
    const a = rand() * Math.PI * 2
    const d = 62 + rand() * 120
    trees.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, h: 6 + rand() * 7, r: 1.6 + rand() * 1.4, kind: rand() > 0.45 ? 0 : 1 })
  }
  // a small grove that is close enough to matter in the safety exercise
  for (const [x, z] of [[36, -8], [40, -14], [34, -18], [44, -4], [41, -22]]) trees.push({ x, z, h: 9, r: 2.2, kind: 0 })
  return trees
}

export function makeEnv(ex: Exercise, trees: Tree[]): Env {
  const obstacles: Obstacle[] = trees.map((t) => ({ x: t.x, z: t.z, r: t.r * 0.75, h: t.h }))
  return {
    wind: { x: 0, y: 0, z: 0 }, gust: 0, obstacles, home: { x: 0, y: 0, z: 0 } as Vec3,
    batteryDrain: 1, boundary: 140, ceiling: 60, ...ex.env,
  }
}
