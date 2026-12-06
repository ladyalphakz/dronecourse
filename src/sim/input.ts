import { useEffect, useRef } from 'react'
import type { SimInput } from './physics'

/** One-shot actions the pilot can trigger. */
export type Action = 'arm' | 'rth' | 'camera' | 'photo' | 'restart' | 'help' | 'pause'

/**
 * Key codes (event.code) are layout-independent, so the controls work the same with a
 * Kazakh, Russian or English keyboard layout.
 * Mode 2: left stick = W/S (throttle) + A/D (yaw); right stick = arrows (pitch / roll).
 */
const AXES: Record<string, [keyof SimInput, number]> = {
  KeyW: ['throttle', 1], KeyS: ['throttle', -1],
  KeyA: ['yaw', -1], KeyD: ['yaw', 1],
  ArrowUp: ['pitch', 1], ArrowDown: ['pitch', -1],
  ArrowLeft: ['roll', -1], ArrowRight: ['roll', 1],
  // alternative right stick for keyboards without convenient arrows
  KeyI: ['pitch', 1], KeyK: ['pitch', -1], KeyJ: ['roll', -1], KeyL: ['roll', 1],
}
const ACTIONS: Record<string, Action> = {
  Enter: 'arm', NumpadEnter: 'arm', KeyH: 'rth', KeyV: 'camera', KeyF: 'photo',
  KeyR: 'restart', Slash: 'help', F1: 'help', Escape: 'pause', KeyP: 'pause',
}

const DEADZONE = 0.08
const dz = (v: number) => (Math.abs(v) < DEADZONE ? 0 : (v - Math.sign(v) * DEADZONE) / (1 - DEADZONE))

export type InputSource = 'keyboard' | 'gamepad'

export type InputState = {
  /** smoothed stick values used by the physics */
  sticks: SimInput
  source: InputSource
  gamepadName: string | null
  precision: boolean
}

/**
 * Keyboard keys are on/off, so each axis ramps toward its key value instead of jumping:
 * holding W for a moment gives a gentle climb, holding longer gives full throttle.
 */
export function useSimInput(onAction: (action: Action) => void, enabled: boolean) {
  const held = useRef(new Set<string>())
  const state = useRef<InputState>({ sticks: { throttle: 0, yaw: 0, pitch: 0, roll: 0 }, source: 'keyboard', gamepadName: null, precision: false })
  const actionRef = useRef(onAction)
  actionRef.current = onAction
  const prevButtons = useRef<boolean[]>([])

  useEffect(() => {
    if (!enabled) return
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (AXES[e.code] || e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault()
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') state.current.precision = true
      if (AXES[e.code]) { held.current.add(e.code); state.current.source = 'keyboard' }
      const action = ACTIONS[e.code]
      if (action && !e.repeat) { e.preventDefault(); actionRef.current(action) }
    }
    const up = (e: KeyboardEvent) => {
      held.current.delete(e.code)
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') state.current.precision = false
    }
    const blur = () => held.current.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur) }
  }, [enabled])

  /** Call once per frame. */
  const update = (dt: number) => {
    const s = state.current
    // Gamepad / USB joystick (an Arduino Leonardo / Pro Micro shows up as one)
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : []
    const pad = Array.from(pads || []).find((p) => p && p.connected) || null
    s.gamepadName = pad ? pad.id : null
    let padValues: SimInput | null = null
    if (pad && pad.axes.length >= 4) {
      padValues = { yaw: dz(pad.axes[0]), throttle: -dz(pad.axes[1]), roll: dz(pad.axes[2]), pitch: -dz(pad.axes[3]) }
      const moving = Object.values(padValues).some((v) => Math.abs(v) > 0.05)
      if (moving) s.source = 'gamepad'
      // buttons: A/1 = arm, Y/4 = RTH, X/3 = photo, B/2 = camera, Start = pause
      const map: [number, Action][] = [[0, 'arm'], [3, 'rth'], [2, 'photo'], [1, 'camera'], [9, 'pause']]
      for (const [i, action] of map) {
        const pressed = !!pad.buttons[i]?.pressed
        if (pressed && !prevButtons.current[i]) actionRef.current(action)
        prevButtons.current[i] = pressed
      }
    }
    if (s.source === 'gamepad' && padValues) { s.sticks = padValues; return s }

    const target: SimInput = { throttle: 0, yaw: 0, pitch: 0, roll: 0 }
    for (const code of held.current) {
      const axis = AXES[code]
      if (axis) target[axis[0]] = Math.max(-1, Math.min(1, target[axis[0]] + axis[1]))
    }
    const scale = s.precision ? 0.4 : 1
    for (const key of Object.keys(target) as (keyof SimInput)[]) {
      const goal = target[key] * scale
      const cur = s.sticks[key]
      const rate = goal === 0 ? 7 : 3.2 // ramp up in ~0.3 s, release faster
      const step = rate * dt
      s.sticks[key] = Math.abs(goal - cur) <= step ? goal : cur + Math.sign(goal - cur) * step
    }
    return s
  }

  return { state, update }
}
