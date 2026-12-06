import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Sky } from '@react-three/drei'
import * as THREE from 'three'
import { DroneModel } from '../components/scene/DroneModel'
import type { SimController } from './controller'
import type { Exercise, Tree } from './exercises'
import { pathSamples, rng } from './exercises'
import { forwardVec } from './physics'
import type { SimInput } from './physics'

const DRONE_SCALE = 0.2
const FEET = 0.68 * DRONE_SCALE

/* ---------- canvas textures ---------- */

function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D, size: number) => void, repeat = 1) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  draw(g, size)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  if (repeat !== 1) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(repeat, repeat) }
  tex.anisotropy = 8
  return tex
}

function grassTexture(repeat: number, base: string, seed: number) {
  return canvasTexture(256, (g, n) => {
    g.fillStyle = base; g.fillRect(0, 0, n, n)
    const rand = rng(seed)
    for (let i = 0; i < 2600; i++) {
      const x = rand() * n, y = rand() * n
      const l = 28 + rand() * 22
      g.fillStyle = `hsla(${88 + rand() * 30}, ${38 + rand() * 20}%, ${l}%, ${0.35 + rand() * 0.4})`
      g.fillRect(x, y, 1 + rand() * 2, 2 + rand() * 4)
    }
  }, repeat)
}

export function labelTexture(text: string, bg = '#ffffff', fg = '#16324a') {
  return canvasTexture(128, (g, n) => {
    g.fillStyle = bg; g.beginPath(); g.arc(n / 2, n / 2, n / 2 - 4, 0, Math.PI * 2); g.fill()
    g.lineWidth = 6; g.strokeStyle = fg; g.stroke()
    g.fillStyle = fg; g.font = `800 ${text.length > 1 ? 50 : 64}px Inter, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText(text, n / 2, n / 2 + 3)
  })
}

function padTexture() {
  return canvasTexture(256, (g, n) => {
    g.fillStyle = '#3d4650'; g.beginPath(); g.arc(n / 2, n / 2, n / 2 - 2, 0, Math.PI * 2); g.fill()
    g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.beginPath(); g.arc(n / 2, n / 2, n / 2 - 22, 0, Math.PI * 2); g.stroke()
    g.fillStyle = '#ffffff'; g.font = '900 120px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText('H', n / 2, n / 2 + 6)
  })
}

function crossTexture() {
  return canvasTexture(256, (g, n) => {
    g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, n, n)
    g.strokeStyle = '#d62f2f'; g.lineWidth = 34; g.lineCap = 'round'
    g.beginPath(); g.moveTo(50, 50); g.lineTo(n - 50, n - 50); g.moveTo(n - 50, 50); g.lineTo(50, n - 50); g.stroke()
    g.strokeStyle = '#1f2a33'; g.lineWidth = 10; g.strokeRect(8, 8, n - 16, n - 16)
  })
}

/* ---------- static world ---------- */

function Ground() {
  const meadow = useMemo(() => grassTexture(90, '#5f8f3e', 7), [])
  const field = useMemo(() => grassTexture(18, '#7aa64c', 11), [])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[900, 900]} />
        <meshStandardMaterial map={meadow} roughness={1} />
      </mesh>
      {/* mown training field */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -18]} receiveShadow>
        <circleGeometry args={[58, 96]} />
        <meshStandardMaterial map={field} roughness={1} />
      </mesh>
      {/* gravel path from the pilot spot to the pad */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 6]}>
        <planeGeometry args={[1.6, 10]} />
        <meshStandardMaterial color="#b9ab8b" roughness={1} />
      </mesh>
    </group>
  )
}

function Hills() {
  const hills = useMemo(() => {
    const rand = rng(99)
    return Array.from({ length: 14 }, () => {
      const a = rand() * Math.PI * 2, d = 260 + rand() * 120
      return { x: Math.cos(a) * d, z: Math.sin(a) * d, s: 60 + rand() * 70, h: 18 + rand() * 30, c: rand() }
    })
  }, [])
  return <group>{hills.map((h, i) => (
    <mesh key={i} position={[h.x, -h.h * 0.35, h.z]} scale={[h.s, h.h, h.s * 0.8]}>
      <sphereGeometry args={[1, 24, 12]} />
      <meshStandardMaterial color={h.c > 0.5 ? '#6b8f52' : '#7d9b5e'} roughness={1} />
    </mesh>
  ))}</group>
}

function Forest({ trees }: { trees: Tree[] }) {
  const trunks = useRef<THREE.InstancedMesh>(null)
  const cones = useRef<THREE.InstancedMesh>(null)
  const crowns = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3()
    let ci = 0, ri = 0
    trees.forEach((t, i) => {
      p.set(t.x, t.h * 0.2, t.z); sc.set(t.r * 0.18, t.h * 0.4, t.r * 0.18); m.compose(p, q, sc); trunks.current!.setMatrixAt(i, m)
      if (t.kind === 0) { p.set(t.x, t.h * 0.58, t.z); sc.set(t.r, t.h * 0.8, t.r); m.compose(p, q, sc); cones.current!.setMatrixAt(ci++, m) }
      else { p.set(t.x, t.h * 0.62, t.z); sc.set(t.r * 1.1, t.h * 0.42, t.r * 1.1); m.compose(p, q, sc); crowns.current!.setMatrixAt(ri++, m) }
    })
    trunks.current!.count = trees.length; cones.current!.count = ci; crowns.current!.count = ri
    ;[trunks, cones, crowns].forEach((r) => { r.current!.instanceMatrix.needsUpdate = true })
  }, [trees])
  return (
    <group>
      <instancedMesh ref={trunks} args={[undefined, undefined, trees.length]} castShadow>
        <cylinderGeometry args={[1, 1.2, 1, 7]} />
        <meshStandardMaterial color="#6b4a2f" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={cones} args={[undefined, undefined, trees.length]} castShadow>
        <coneGeometry args={[1, 1, 9]} />
        <meshStandardMaterial color="#2f6b3a" roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={crowns} args={[undefined, undefined, trees.length]} castShadow>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#4c8a3c" roughness={0.95} flatShading />
      </instancedMesh>
    </group>
  )
}

function Clouds() {
  const clouds = useMemo(() => {
    const rand = rng(5)
    return Array.from({ length: 12 }, () => ({ x: (rand() - 0.5) * 600, y: 90 + rand() * 50, z: -100 - rand() * 300, s: 10 + rand() * 14 }))
  }, [])
  return <group>{clouds.map((c, i) => (
    <group key={i} position={[c.x, c.y, c.z]}>
      {[[-1, 0, 0, 1], [0.6, 0.25, 0.2, 1.25], [1.8, -0.1, 0, 0.9], [0.3, -0.3, 0.8, 1]].map(([x, y, z, k], j) => (
        <mesh key={j} position={[x * c.s, y * c.s, z * c.s]} scale={c.s * k}>
          <sphereGeometry args={[1, 12, 8]} />
          <meshLambertMaterial color="#ffffff" emissive="#dfe9f2" emissiveIntensity={0.55} transparent opacity={0.95} />
        </mesh>
      ))}
    </group>
  ))}</group>
}

function Pad() {
  const tex = useMemo(() => padTexture(), [])
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} receiveShadow>
        <circleGeometry args={[1.6, 48]} />
        <meshStandardMaterial map={tex} roughness={0.8} />
      </mesh>
      {/* pilot spot marker */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 10]}>
        <ringGeometry args={[0.45, 0.6, 32]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
    </group>
  )
}

/* ---------- exercise markers ---------- */

function Sprite({ tex, position, scale = 1.2 }: { tex: THREE.Texture; position: [number, number, number]; scale?: number }) {
  return <sprite position={position} scale={[scale, scale, scale]}><spriteMaterial map={tex} depthTest={false} transparent /></sprite>
}

function Column({ x, z, h, color, opacity = 0.18, r = 0.6 }: { x: number; z: number; h: number; color: string; opacity?: number; r?: number }) {
  return (
    <mesh position={[x, h / 2, z]}>
      <cylinderGeometry args={[r, r, h, 24, 1, true]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  )
}

function GroundRing({ x, z, r, color, width = 0.18 }: { x: number; z: number; r: number; color: string; width?: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.04, z]}>
      <ringGeometry args={[r - width, r, 64]} />
      <meshBasicMaterial color={color} />
    </mesh>
  )
}

function Gates({ ctrl, ex }: { ctrl: SimController; ex: Exercise }) {
  const gates = ex.scene.gates || []
  const labels = useMemo(() => gates.map((_, i) => labelTexture(String(i + 1), '#ffffff', '#e0761b')), [gates])
  const mats = useRef<(THREE.MeshStandardMaterial | null)[]>([])
  useFrame(({ clock }) => {
    gates.forEach((_, i) => {
      const m = mats.current[i]
      if (!m) return
      const passed = i < ctrl.gatesPassed, next = i === ctrl.gatesPassed
      m.color.set(passed ? '#3fbf6f' : next ? '#ff8a1f' : '#c9d2d9')
      m.emissive.set(next ? '#ff8a1f' : '#000000')
      m.emissiveIntensity = next ? 0.35 + Math.sin(clock.elapsedTime * 5) * 0.25 : 0
    })
  })
  return <group>{gates.map((g, i) => (
    <group key={i}>
      <mesh position={[g.x, g.y, g.z]} rotation={[0, g.yaw, 0]}>
        <torusGeometry args={[g.r, 0.16, 12, 48]} />
        <meshStandardMaterial ref={(m) => { mats.current[i] = m }} color="#ff8a1f" />
      </mesh>
      <mesh position={[g.x, (g.y - g.r) / 2, g.z]}>
        <cylinderGeometry args={[0.07, 0.07, Math.max(0.1, g.y - g.r), 8]} />
        <meshStandardMaterial color="#8a96a0" />
      </mesh>
      <Sprite tex={labels[i]} position={[g.x, g.y + g.r + 1, g.z]} />
    </group>
  ))}</group>
}

function Tractor({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]} rotation={[0, 0.6, 0]}>
      <mesh position={[0, 0.9, 0]} castShadow><boxGeometry args={[1.6, 1, 3]} /><meshStandardMaterial color="#c8362b" /></mesh>
      <mesh position={[0, 1.8, 0.5]} castShadow><boxGeometry args={[1.4, 1.1, 1.3]} /><meshStandardMaterial color="#d9e5ec" /></mesh>
      {[[-0.9, 0.8, 0.8], [0.9, 0.8, 0.8], [-0.85, 0.5, -1], [0.85, 0.5, -1]].map(([wx, r, wz], i) => (
        <mesh key={i} position={[wx, r, wz]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[r, r, 0.4, 16]} /><meshStandardMaterial color="#1f2328" /></mesh>
      ))}
    </group>
  )
}
function House({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]} rotation={[0, -0.4, 0]}>
      <mesh position={[0, 1.5, 0]} castShadow><boxGeometry args={[6, 3, 4.5]} /><meshStandardMaterial color="#efe6d3" /></mesh>
      <mesh position={[0, 3.9, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[4.6, 1.8, 4]} /><meshStandardMaterial color="#2f6fa3" /></mesh>
      <mesh position={[1.2, 1, 2.26]}><boxGeometry args={[1, 2, 0.05]} /><meshStandardMaterial color="#6b4a2f" /></mesh>
    </group>
  )
}

function PhotoTargets({ ctrl, ex }: { ctrl: SimController; ex: Exercise }) {
  const targets = ex.scene.photoTargets || []
  const cross = useMemo(() => crossTexture(), [])
  const labels = useMemo(() => targets.map((_, i) => labelTexture(String(i + 1), '#ffffff', '#2563a8')), [targets])
  const done = useMemo(() => labelTexture('✓', '#3fbf6f', '#ffffff'), [])
  const sprites = useRef<(THREE.SpriteMaterial | null)[]>([])
  useFrame(() => targets.forEach((_, i) => {
    const m = sprites.current[i]; if (!m) return
    m.opacity = ctrl.camera === 'camera' ? 0 : 1
    const want = ctrl.photosTaken.includes(i) ? done : labels[i]
    if (m.map !== want) { m.map = want; m.needsUpdate = true }
  }))
  return <group>{targets.map((t, i) => (
    <group key={i}>
      {t.kind === 'tractor' && <Tractor x={t.x} z={t.z} />}
      {t.kind === 'house' && <House x={t.x} z={t.z} />}
      {t.kind === 'cross' && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[t.x, 0.05, t.z]}><planeGeometry args={[4, 4]} /><meshStandardMaterial map={cross} /></mesh>}
      <GroundRing x={t.x} z={t.z} r={3.5} color="#2f7fd1" width={0.22} />
      <sprite position={[t.x, 8, t.z]} scale={[1.8, 1.8, 1.8]}><spriteMaterial ref={(m) => { sprites.current[i] = m }} map={labels[i]} depthTest={false} transparent /></sprite>
    </group>
  ))}</group>
}

function PathRibbon({ ex }: { ex: Exercise }) {
  const path = ex.scene.path!
  const geo = useMemo(() => {
    const pts = pathSamples(path)
    const w = 0.22
    const pos: number[] = [], idx: number[] = []
    pts.forEach(([x, z], i) => {
      const [px, pz] = pts[Math.max(0, i - 1)], [nx, nz] = pts[Math.min(pts.length - 1, i + 1)]
      let dx = nx - px, dz = nz - pz
      const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l
      pos.push(x - dz * w, 0.05, z + dx * w, x + dz * w, 0.05, z - dx * w)
      if (i > 0) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
    return g
  }, [path])
  const chevrons = useMemo(() => {
    const pts = pathSamples(path), out: { x: number; z: number; a: number }[] = []
    for (let i = 6; i < pts.length - 1; i += 12) {
      const [x, z] = pts[i], [nx, nz] = pts[i + 1]
      out.push({ x, z, a: Math.atan2(nx - x, nz - z) })
    }
    return out
  }, [path])
  const start = path.points[0]
  const startTex = useMemo(() => labelTexture('▶', '#2fb56a', '#ffffff'), [])
  return (
    <group>
      <mesh geometry={geo}><meshBasicMaterial color="#ffd53d" side={THREE.DoubleSide} /></mesh>
      {chevrons.map((c, i) => (
        <mesh key={i} position={[c.x, 0.07, c.z]} rotation={[-Math.PI / 2, 0, c.a + Math.PI]}>
          <circleGeometry args={[0.55, 3]} />
          <meshBasicMaterial color="#ff9d1c" />
        </mesh>
      ))}
      <GroundRing x={start[0]} z={start[1]} r={1.3} color="#2fb56a" width={0.25} />
      <Sprite tex={startTex} position={[start[0], 3.5, start[1]]} scale={1.1} />
      {(path.cones || []).map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.35, 0]} castShadow><coneGeometry args={[0.3, 0.7, 16]} /><meshStandardMaterial color="#ff7a1a" /></mesh>
          <mesh position={[0, 0.38, 0]}><cylinderGeometry args={[0.19, 0.23, 0.12, 16]} /><meshStandardMaterial color="#ffffff" /></mesh>
        </group>
      ))}
    </group>
  )
}

function ExerciseMarkers({ ctrl, ex }: { ctrl: SimController; ex: Exercise }) {
  const sc = ex.scene
  return (
    <group>
      {sc.altitudeMarker && (
        <group>
          <Column x={0} z={0} h={sc.altitudeMarker.band[1]} color="#2fb3d6" opacity={0.08} r={1.6} />
          <mesh position={[0, sc.altitudeMarker.y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.6, 0.05, 8, 64]} /><meshBasicMaterial color="#2fb3d6" /></mesh>
          {sc.altitudeMarker.band.map((y) => (
            <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.6, 0.02, 6, 64]} /><meshBasicMaterial color="#9fdcee" /></mesh>
          ))}
        </group>
      )}
      {sc.hoverZone && (
        <group>
          <GroundRing x={sc.hoverZone.x} z={sc.hoverZone.z} r={sc.hoverZone.r} color="#ffcf2e" width={0.2} />
          <Column x={sc.hoverZone.x} z={sc.hoverZone.z} h={sc.hoverZone.y + 1} color="#ffcf2e" opacity={0.12} r={sc.hoverZone.r} />
          <mesh position={[sc.hoverZone.x, sc.hoverZone.y, sc.hoverZone.z]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[sc.hoverZone.r, 0.05, 8, 48]} /><meshBasicMaterial color="#ffb800" /></mesh>
        </group>
      )}
      {sc.waypoint && (
        <group>
          <GroundRing x={sc.waypoint.x} z={sc.waypoint.z} r={3} color="#e2513c" width={0.25} />
          <Column x={sc.waypoint.x} z={sc.waypoint.z} h={14} color="#e2513c" opacity={0.15} r={0.5} />
        </group>
      )}
      {sc.gates && <Gates ctrl={ctrl} ex={ex} />}
      {sc.photoTargets && <PhotoTargets ctrl={ctrl} ex={ex} />}
      {sc.path && <PathRibbon ex={ex} />}
    </group>
  )
}

/* ---------- drone, guide arrow, cameras ---------- */

function SimDrone({ ctrl }: { ctrl: SimController }) {
  const group = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const shadow = useRef<THREE.Mesh>(null)
  const props = useRef({ speed: 0 })
  useFrame(() => {
    const s = ctrl.s
    if (!group.current || !body.current || !shadow.current) return
    group.current.position.set(s.pos.x, s.pos.y + FEET, s.pos.z)
    group.current.rotation.set(0, s.yaw, 0)
    body.current.rotation.set(s.tiltPitch, 0, s.tiltRoll)
    if (s.crashed) body.current.rotation.set(0.2, 0, 1.2)
    props.current.speed = s.motor * 90
    const h = s.pos.y
    shadow.current.position.set(s.pos.x, 0.06, s.pos.z)
    const k = Math.max(0.35, 1 - h / 40)
    shadow.current.scale.setScalar(0.9 * (1 + h / 30));
    (shadow.current.material as THREE.MeshBasicMaterial).opacity = 0.45 * k
  })
  return (
    <group>
      <group ref={group}>
        <group ref={body}>
          <DroneModelLive ctrl={ctrl} />
        </group>
      </group>
      <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.45, 32]} />
        <meshBasicMaterial color="#0b1a10" transparent opacity={0.45} depthWrite={false} />
      </mesh>
    </group>
  )
}

/** Re-renders the propellers only when the motor level changes noticeably. */
function DroneModelLive({ ctrl }: { ctrl: SimController }) {
  const [level, setLevel] = useState(0)
  const last = useRef(0)
  useFrame(() => {
    const l = Math.round(ctrl.s.motor * 10)
    if (l !== last.current) { last.current = l; setLevel(l) }
  })
  return <DroneModel scale={DRONE_SCALE} animatePropellers={level > 0} propellerSpeed={10 + level * 8} />
}

function GuideArrow({ ctrl }: { ctrl: SimController }) {
  const arrow = useRef<THREE.Group>(null)
  const beacon = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const g = ctrl.guide, s = ctrl.s
    if (!arrow.current || !beacon.current) return
    const show = !!g && ctrl.status === 'running' && Math.hypot(g.x - s.pos.x, g.z - s.pos.z) > 2.5
    arrow.current.visible = show && ctrl.camera !== 'camera'
    beacon.current.visible = !!g && ctrl.status === 'running' && Math.hypot(g.x, g.z) > 0.5 && ctrl.camera !== 'camera'
    if (!g) return
    arrow.current.position.set(s.pos.x, s.pos.y + 0.75, s.pos.z)
    arrow.current.rotation.set(0, Math.atan2(g.x - s.pos.x, g.z - s.pos.z), 0)
    beacon.current.position.set(g.x, 0, g.z)
    beacon.current.scale.y = 1 + Math.sin(clock.elapsedTime * 3) * 0.04
  })
  return (
    <group>
      <group ref={arrow}>
        <mesh position={[0, 0, 0.9]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.22, 0.5, 3]} />
          <meshBasicMaterial color="#ff8a1f" depthTest={false} transparent opacity={0.95} />
        </mesh>
        <mesh position={[0, 0, 0.5]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.5, 6]} />
          <meshBasicMaterial color="#ff8a1f" depthTest={false} transparent opacity={0.95} />
        </mesh>
      </group>
      <group ref={beacon}>
        <mesh position={[0, 15, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 30, 8, 1, true]} />
          <meshBasicMaterial color="#ff8a1f" transparent opacity={0.35} depthWrite={false} />
        </mesh>
      </group>
    </group>
  )
}

function CameraRig({ ctrl, ex }: { ctrl: SimController; ex: Exercise }) {
  const { camera } = useThree()
  const look = useRef(new THREE.Vector3(0, 1, -4))
  const pos = useRef(new THREE.Vector3(0, 3, 7))
  useFrame((_, dt) => {
    const s = ctrl.s
    const cam = camera as THREE.PerspectiveCamera
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 5)
    const f = forwardVec(s.yaw)
    if (ctrl.camera === 'chase') {
      const target = new THREE.Vector3(s.pos.x - f.x * 5.5, s.pos.y + 2.4, s.pos.z - f.z * 5.5)
      target.y = Math.max(target.y, 0.6)
      pos.current.lerp(target, k)
      look.current.lerp(new THREE.Vector3(s.pos.x + f.x * 3, s.pos.y + 0.4, s.pos.z + f.z * 3), k)
      cam.position.copy(pos.current); cam.lookAt(look.current)
      if (cam.fov !== 60) { cam.fov = 60; cam.updateProjectionMatrix() }
    } else if (ctrl.camera === 'observer') {
      // the pilot stands behind the pad, as in a real visual-line-of-sight flight
      cam.position.set(0, 1.7, 10)
      look.current.lerp(new THREE.Vector3(s.pos.x, s.pos.y + 0.2, s.pos.z), k)
      cam.lookAt(look.current)
      const d = Math.hypot(s.pos.x, s.pos.y - 1.7, s.pos.z - 10)
      const fov = Math.max(18, Math.min(60, 60 - (d - 12) * 0.6))
      if (Math.abs(cam.fov - fov) > 0.3) { cam.fov = fov; cam.updateProjectionMatrix() }
    } else {
      // gimbal camera under the drone; looks straight down for the photo exercise
      const pitch = ex.id === 'photo' ? -Math.PI / 2 + 0.001 : -0.35
      cam.position.set(s.pos.x + f.x * 0.15, s.pos.y + FEET - 0.08, s.pos.z + f.z * 0.15)
      const dir = new THREE.Vector3(f.x * Math.cos(pitch), Math.sin(pitch), f.z * Math.cos(pitch))
      cam.up.set(f.x, 0, f.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0)
      if (ex.id !== 'photo') cam.up.set(0, 1, 0)
      cam.lookAt(cam.position.clone().add(dir))
      if (cam.fov !== 72) { cam.fov = 72; cam.updateProjectionMatrix() }
      pos.current.copy(cam.position)
    }
    if (ctrl.camera !== 'camera') camera.up.set(0, 1, 0)
  })
  return null
}

/* ---------- loop ---------- */

export function SimLoop({ ctrl, readInput }: { ctrl: SimController; readInput: (dt: number) => SimInput }) {
  useFrame((_, delta) => {
    let dt = Math.min(delta, 0.1)
    const sticks = readInput(dt)
    // fixed sub-steps keep the physics stable on slow computers
    while (dt > 0) { const h = Math.min(dt, 1 / 60); ctrl.tick(h, sticks); dt -= h }
  })
  return null
}

export function SimWorld({ ctrl, ex, trees }: { ctrl: SimController; ex: Exercise; trees: Tree[] }) {
  return (
    <>
      <Sky distance={4500} sunPosition={[120, 60, -80]} turbidity={6} rayleigh={1.4} mieCoefficient={0.004} mieDirectionalG={0.82} />
      <fog attach="fog" args={['#cfe3ef', 140, 520]} />
      <hemisphereLight args={['#dcefff', '#4d6b35', 1.6]} />
      <directionalLight position={[60, 90, -40]} intensity={2.4} color="#fff6e5" />
      <ambientLight intensity={0.35} />
      <Ground />
      <Hills />
      <Forest trees={trees} />
      <Clouds />
      <Pad />
      <ExerciseMarkers ctrl={ctrl} ex={ex} />
      <SimDrone ctrl={ctrl} />
      <GuideArrow ctrl={ctrl} />
      <CameraRig ctrl={ctrl} ex={ex} />
    </>
  )
}
