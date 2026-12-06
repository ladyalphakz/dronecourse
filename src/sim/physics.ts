/**
 * Simple multirotor model in "position" (GPS) mode, like a DJI-style camera drone
 * flown in Mode 2: sticks command velocities, the drone responds with inertia.
 * Units: metres, seconds, radians. World axes: X east, Y up, Z south (-Z = north).
 * At yaw = 0 the nose points to -Z.
 */
export type Vec3 = { x: number; y: number; z: number }

export type SimInput = {
  throttle: number // -1..1  (W / S)
  yaw: number      // -1..1  (A / D)   positive = turn right
  pitch: number    // -1..1  (↑ / ↓)   positive = forward
  roll: number     // -1..1  (← / →)   positive = right
}

export type FlightMode = 'GPS' | 'ATTI' | 'RTH'

export type DroneState = {
  pos: Vec3
  vel: Vec3
  yaw: number
  yawRate: number
  armed: boolean
  motor: number          // 0..1 spin-up level, for sound/visuals
  onGround: boolean
  crashed: boolean
  crashReason: string | null
  battery: number        // percent
  mode: FlightMode
  tiltPitch: number      // visual tilt (rad)
  tiltRoll: number
  lastTouchdownSpeed: number | null // vertical speed at the last touchdown (m/s)
  touchdowns: number
  airTime: number
}

export type Obstacle = { x: number; z: number; r: number; h: number }

export type Env = {
  wind: Vec3             // steady wind (m/s)
  gust: number           // gust amplitude (m/s)
  obstacles: Obstacle[]
  home: Vec3
  batteryDrain: number   // multiplier
  boundary: number       // radius of the training area (m)
  ceiling: number        // max altitude of the training area (m)
}

export const LIMITS = {
  maxH: 6,        // horizontal speed (m/s)
  maxUp: 3,       // climb (m/s)
  maxDown: 2,     // descent (m/s)
  maxYaw: 1.6,    // rad/s (~90°/s)
  tauH: 0.55,
  tauV: 0.22,
  tauAtti: 1.4,
  crashSpeed: 2.6, // vertical speed above which touching the ground is a crash
}

export function createDrone(home: Vec3, yaw = 0): DroneState {
  return {
    pos: { ...home }, vel: { x: 0, y: 0, z: 0 }, yaw, yawRate: 0,
    armed: false, motor: 0, onGround: true, crashed: false, crashReason: null,
    battery: 100, mode: 'GPS', tiltPitch: 0, tiltRoll: 0,
    lastTouchdownSpeed: null, touchdowns: 0, airTime: 0,
  }
}

const approach = (value: number, target: number, dt: number, tau: number) =>
  value + (target - value) * (1 - Math.exp(-dt / tau))

export function forwardVec(yaw: number) { return { x: -Math.sin(yaw), z: -Math.cos(yaw) } }
export function rightVec(yaw: number) { return { x: Math.cos(yaw), z: -Math.sin(yaw) } }

/** Automatic return-to-home: climb to a safe height, fly home, descend. */
function rthInput(s: DroneState, env: Env): SimInput {
  const dx = env.home.x - s.pos.x, dz = env.home.z - s.pos.z
  const dist = Math.hypot(dx, dz)
  const safe = 12
  if (dist > 1.2 && s.pos.y < safe - 0.5) return { throttle: 1, yaw: 0, pitch: 0, roll: 0 }
  if (dist > 0.6) {
    const f = forwardVec(s.yaw), r = rightVec(s.yaw)
    const speed = Math.min(1, dist / 8)
    return { throttle: 0, yaw: 0, pitch: (dx * f.x + dz * f.z) / dist * speed, roll: (dx * r.x + dz * r.z) / dist * speed }
  }
  return { throttle: s.pos.y > 3 ? -1 : -0.35, yaw: 0, pitch: 0, roll: 0 }
}

export function stepDrone(s: DroneState, raw: SimInput, env: Env, dt: number, time: number) {
  if (s.crashed) return
  const input = { ...(s.mode === 'RTH' ? rthInput(s, env) : raw) }

  // motors spin up / down
  s.motor = approach(s.motor, s.armed ? (s.onGround ? 0.35 + Math.max(0, input.throttle) * 0.4 : 0.75 + input.throttle * 0.2) : 0, dt, 0.25)

  // battery
  if (s.armed) s.battery = Math.max(0, s.battery - dt * env.batteryDrain * (s.onGround ? 0.05 : 0.2 + Math.max(0, input.throttle) * 0.08))
  if (s.battery <= 0 && !s.onGround) {
    // forced descent when the battery is empty
    input.throttle = -0.6
  }

  if (!s.armed) {
    // gravity only (e.g. disarmed in the air would fall; we only allow disarm on the ground)
    s.vel.x = approach(s.vel.x, 0, dt, 0.2); s.vel.z = approach(s.vel.z, 0, dt, 0.2)
    s.yawRate = 0
    s.tiltPitch = approach(s.tiltPitch, 0, dt, 0.2); s.tiltRoll = approach(s.tiltRoll, 0, dt, 0.2)
    return
  }

  // yaw
  s.yawRate = approach(s.yawRate, -input.yaw * LIMITS.maxYaw, dt, 0.15)
  if (!s.onGround) s.yaw += s.yawRate * dt

  // horizontal target velocity in world frame
  const f = forwardVec(s.yaw), r = rightVec(s.yaw)
  const gust = env.gust * (Math.sin(time * 0.7) * 0.6 + Math.sin(time * 1.9 + 1.3) * 0.4)
  const windLen = Math.hypot(env.wind.x, env.wind.z) || 1
  const wx = env.wind.x + gust * env.wind.x / windLen
  const wz = env.wind.z + gust * env.wind.z / windLen
  let tx = (f.x * input.pitch + r.x * input.roll) * LIMITS.maxH
  let tz = (f.z * input.pitch + r.z * input.roll) * LIMITS.maxH
  let tau = LIMITS.tauH
  if (s.mode === 'ATTI') {
    // no satellite positioning: the drone drifts with the wind unless the pilot counters it
    tx += wx; tz += wz; tau = LIMITS.tauAtti
  } else {
    // GPS holds position; only a little drift remains in gusts
    tx += gust * 0.08; tz += gust * 0.05
  }
  if (s.onGround) { tx = 0; tz = 0 }
  s.vel.x = approach(s.vel.x, tx, dt, tau)
  s.vel.z = approach(s.vel.z, tz, dt, tau)

  // vertical
  const ty = input.throttle >= 0 ? input.throttle * LIMITS.maxUp : input.throttle * LIMITS.maxDown
  if (s.onGround) {
    if (input.throttle > 0.15 && s.motor > 0.3) { s.onGround = false; s.vel.y = 0.5 }
    else { s.vel.y = 0 }
  }
  if (!s.onGround) s.vel.y = approach(s.vel.y, ty, dt, LIMITS.tauV)

  // integrate
  s.pos.x += s.vel.x * dt
  s.pos.z += s.vel.z * dt
  s.pos.y += s.vel.y * dt
  if (!s.onGround) s.airTime += dt

  // training-area ceiling and boundary (soft)
  if (s.pos.y > env.ceiling) { s.pos.y = env.ceiling; s.vel.y = Math.min(0, s.vel.y) }
  const fromHome = Math.hypot(s.pos.x - env.home.x, s.pos.z - env.home.z)
  if (fromHome > env.boundary) {
    const k = env.boundary / fromHome
    s.pos.x = env.home.x + (s.pos.x - env.home.x) * k
    s.pos.z = env.home.z + (s.pos.z - env.home.z) * k
  }

  // ground contact
  if (s.pos.y <= 0 && !s.onGround) {
    const impact = -s.vel.y
    s.pos.y = 0
    s.lastTouchdownSpeed = impact
    s.touchdowns += 1
    if (impact > LIMITS.crashSpeed) { s.crashed = true; s.crashReason = 'hard'; s.armed = false }
    s.onGround = true
    s.vel.x = 0; s.vel.y = 0; s.vel.z = 0
    if (s.mode === 'RTH') s.mode = 'GPS'
  }

  // obstacles (trees): cylinder test
  for (const o of env.obstacles) {
    if (s.pos.y < o.h && Math.hypot(s.pos.x - o.x, s.pos.z - o.z) < o.r + 0.35) {
      s.crashed = true; s.crashReason = 'tree'; s.armed = false; break
    }
  }

  // visual tilt follows the horizontal acceleration request, in the body frame
  const ax = (tx - s.vel.x), az = (tz - s.vel.z)
  const fwdAcc = ax * f.x + az * f.z
  const rightAcc = ax * r.x + az * r.z
  s.tiltPitch = approach(s.tiltPitch, s.onGround ? 0 : -Math.max(-0.45, Math.min(0.45, fwdAcc * 0.09 + input.pitch * 0.18)), dt, 0.12)
  s.tiltRoll = approach(s.tiltRoll, s.onGround ? 0 : -Math.max(-0.45, Math.min(0.45, rightAcc * 0.09 + input.roll * 0.18)), dt, 0.12)
}

export const horizSpeed = (s: DroneState) => Math.hypot(s.vel.x, s.vel.z)
export const distXZ = (a: Vec3, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)
