import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import type { Seat } from '../../../types/cinema'
import { aislesAfter } from './seatUtils'

/*
  A 3D model of the auditorium, built from the same seat data as the 2D map.
  Pick a seat and the camera flies to it, so you see the screen from where you'd sit.

  This file is loaded lazily (see SeatView3DPanel), so three.js is only downloaded
  by people who open the seat picker. The 2D SeatMap stays the accessible way to
  choose seats; this view is a visual companion to it.
*/

// ---------- Room layout (units are roughly metres) ----------
const SEAT_PITCH = 0.62 // distance between seat centres in a row
const AISLE_GAP = 0.8
const ROW_DEPTH = 1.0
const ROW_RISE = 0.32 // stadium seating: each row is higher than the one in front
const MIN_FIRST_ROW_Z = 4.5 // screen is at z = 0; row A sits at least this far back
const EYE_HEIGHT = 1.1 // seated eye height above the row's floor

const COLORS = {
  standard: '#3a3a44',
  vip: '#ff4b1f',
  accessible: '#3b9bd6',
  taken: '#151518',
  selected: '#f3efe6',
  floor: '#111114',
  wall: '#0c0c0f',
  background: '#0a0a0a',
}

type PlacedSeat = { seat: Seat; x: number; y: number; z: number }

type Layout = {
  seats: PlacedSeat[]
  firstRowZ: number
  rowWidth: number // the widest row, edge seat to edge seat
  rowCount: number
  screen: { width: number; height: number; y: number }
  backZ: number
  backFloorY: number
  halfRoom: number
}

function buildLayout(byRow: Map<string, Seat[]>): Layout {
  const rows = [...byRow.values()] // already sorted A, B, C… by groupSeats
  const maxPerRow = Math.max(0, ...rows.map((row) => row.length))
  const aisles = aislesAfter(maxPerRow)

  // First pass: x positions per row (aisles add a gap), to find the widest row.
  const rowXs = rows.map((row) => {
    const xs: number[] = []
    let cursor = 0
    for (const seat of row) {
      xs.push(cursor)
      cursor += SEAT_PITCH
      if (aisles.has(seat.seatNumber)) cursor += AISLE_GAP
    }
    return xs
  })
  const rowWidth = Math.max(0, ...rowXs.map((xs) => (xs.length > 0 ? xs[xs.length - 1] : 0)))

  const screenWidth = THREE.MathUtils.clamp(rowWidth * 0.95, 5, 18)
  const screenHeight = screenWidth / 2.2 // close to a 2.39:1 "scope" cinema screen
  // Cinemas put the front row about 0.6 screen-widths back, so edge seats aren't at a neck-breaking angle.
  const firstRowZ = Math.max(MIN_FIRST_ROW_Z, screenWidth * 0.6)

  // Second pass: place every seat, each row centred, higher and further back than the one before.
  const seats: PlacedSeat[] = []
  rows.forEach((row, r) => {
    const xs = rowXs[r]
    const width = xs.length > 0 ? xs[xs.length - 1] : 0
    row.forEach((seat, i) => {
      seats.push({ seat, x: xs[i] - width / 2, y: r * ROW_RISE, z: firstRowZ + r * ROW_DEPTH })
    })
  })

  const rowCount = rows.length
  return {
    seats,
    firstRowZ,
    rowWidth,
    rowCount,
    screen: { width: screenWidth, height: screenHeight, y: 1.2 + screenHeight / 2 },
    backZ: firstRowZ + (rowCount - 0.5) * ROW_DEPTH + 0.8,
    backFloorY: Math.max(0, rowCount - 1) * ROW_RISE,
    halfRoom: Math.max(rowWidth, screenWidth) / 2 + 2,
  }
}

function seatColor(seat: Seat, isSelected: boolean, isTaken: boolean): string {
  if (isTaken) return COLORS.taken
  if (isSelected) return COLORS.selected
  if (seat.seatType === 'VIP') return COLORS.vip
  if (seat.seatType === 'Accessible') return COLORS.accessible
  return COLORS.standard
}

// ---------- Small canvas textures (no image files to download) ----------
function makeGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.35, 'rgba(255,255,255,0.35)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(canvas)
}

// Brighter at the projector (top of the texture), fainter where the beam reaches the screen.
function makeBeamAlphaTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 4
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 0, 256)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(1, '#3a3a3a')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 4, 256)
  return new THREE.CanvasTexture(canvas)
}

function paintScreen(canvas: HTMLCanvasElement, title: string | undefined, screenName: string) {
  const ctx = canvas.getContext('2d')!
  const { width: w, height: h } = canvas

  const bg = ctx.createRadialGradient(w / 2, h * 0.55, h * 0.05, w / 2, h / 2, w * 0.65)
  bg.addColorStop(0, '#3b2418')
  bg.addColorStop(0.55, '#150d0a')
  bg.addColorStop(1, '#050505')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  ctx.fillStyle = '#ff4b1f'
  ctx.font = '600 44px "JetBrains Mono", monospace'
  ctx.letterSpacing = '18px'
  ctx.fillText(title ? 'NOW SHOWING' : 'PICK A SHOWTIME', w / 2, h * 0.22)
  ctx.fillRect(w * 0.44, h * 0.3, w * 0.12, 6)

  // Shrink the title until it fits: movie names vary a lot in length.
  const text = (title ?? 'CineSeat').toUpperCase()
  let size = 260
  ctx.letterSpacing = '4px'
  ctx.font = `${size}px Anton, Impact, sans-serif`
  while (ctx.measureText(text).width > w * 0.86 && size > 60) {
    size -= 8
    ctx.font = `${size}px Anton, Impact, sans-serif`
  }
  ctx.shadowColor = 'rgba(255,120,60,0.65)'
  ctx.shadowBlur = 60
  ctx.fillStyle = '#f3efe6'
  ctx.fillText(text, w / 2, h * 0.54)
  ctx.shadowBlur = 0

  ctx.letterSpacing = '12px'
  ctx.font = '500 34px "JetBrains Mono", monospace'
  ctx.fillStyle = 'rgba(243,239,230,0.55)'
  ctx.fillText(screenName.toUpperCase(), w / 2, h * 0.8)
}

// The screen's picture is drawn on a canvas; repaint() redraws it and tells three.js to re-upload it.
function makeScreenTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = Math.round(2048 / 2.2)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return {
    texture,
    repaint(title: string | undefined, screenName: string) {
      paintScreen(canvas, title, screenName)
      texture.needsUpdate = true
    },
  }
}

// ---------- Hooks ----------
function usePrefersReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)'
  const [reduced, setReduced] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const onChange = () => setReduced(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])
  return reduced
}

// Stop rendering frames while the view is scrolled off screen: saves battery and GPU.
function useIsOnScreen(ref: React.RefObject<HTMLElement | null>): boolean {
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
  return visible
}

// ---------- Camera ----------
type Shot = { kind: 'overview' | 'seat'; pos: THREE.Vector3; look: THREE.Vector3 }

function overviewShot(layout: Layout): Shot {
  return {
    kind: 'overview',
    pos: new THREE.Vector3(layout.halfRoom * 0.45, layout.backFloorY + 3.4, layout.backZ - 0.4),
    look: new THREE.Vector3(0, 1.3, layout.firstRowZ * 0.45),
  }
}

function seatShot(layout: Layout, placed: PlacedSeat): Shot {
  return {
    kind: 'seat',
    pos: new THREE.Vector3(placed.x, placed.y + EYE_HEIGHT, placed.z + 0.05),
    // Look mostly at the screen centre, a little towards straight ahead, like a real head.
    look: new THREE.Vector3(placed.x * 0.3, layout.screen.y - 0.2, 0),
  }
}

function CameraRig({ shot, reducedMotion }: { shot: Shot; reducedMotion: boolean }) {
  const look = useRef(shot.look.clone())
  const desiredRef = useRef(new THREE.Vector3()) // reused every frame instead of allocating

  useFrame((state, delta) => {
    const camera = state.camera
    const desired = desiredRef.current.copy(shot.pos)

    if (reducedMotion) {
      camera.position.copy(desired)
      look.current.copy(shot.look)
    } else {
      const t = state.clock.elapsedTime
      const atSeat = shot.kind === 'seat'
      // A slow drift in the overview, and a small "head movement" that follows the mouse.
      if (!atSeat) desired.x += Math.sin(t * 0.18) * 1.2
      desired.x += state.pointer.x * (atSeat ? 0.12 : 0.6)
      desired.y += state.pointer.y * (atSeat ? 0.06 : 0.3)

      // damp() moves a fraction of the remaining distance each frame: fast at first,
      // then easing in. Using delta keeps the speed the same at 60 or 144 fps.
      camera.position.x = THREE.MathUtils.damp(camera.position.x, desired.x, 2.4, delta)
      camera.position.y = THREE.MathUtils.damp(camera.position.y, desired.y, 2.4, delta)
      camera.position.z = THREE.MathUtils.damp(camera.position.z, desired.z, 2.4, delta)
      look.current.x = THREE.MathUtils.damp(look.current.x, shot.look.x, 3, delta)
      look.current.y = THREE.MathUtils.damp(look.current.y, shot.look.y, 3, delta)
      look.current.z = THREE.MathUtils.damp(look.current.z, shot.look.z, 3, delta)
    }
    camera.lookAt(look.current)
  })
  return null
}

// ---------- Seats ----------
type SeatInstancesProps = {
  layout: Layout
  selectedIds: ReadonlySet<string>
  takenIds: ReadonlySet<string>
  onToggle: (seat: Seat) => void
  onCursorChange: (cursor: string) => void
}

// One InstancedMesh draws every seat cushion in a single GPU call (and one more for the
// backrests), instead of hundreds of separate meshes.
function SeatInstances({ layout, selectedIds, takenIds, onToggle, onCursorChange }: SeatInstancesProps) {
  const cushions = useRef<THREE.InstancedMesh>(null)
  const backs = useRef<THREE.InstancedMesh>(null)
  const [hovered, setHovered] = useState<number | null>(null)
  const count = layout.seats.length

  useLayoutEffect(() => {
    const cushion = cushions.current
    const back = backs.current
    if (!cushion || !back) return
    const o = new THREE.Object3D()
    layout.seats.forEach((p, i) => {
      o.position.set(p.x, p.y + 0.42, p.z)
      o.rotation.set(0, 0, 0)
      o.updateMatrix()
      cushion.setMatrixAt(i, o.matrix)
      o.position.set(p.x, p.y + 0.74, p.z + 0.22)
      o.rotation.set(0.12, 0, 0) // backrest leans back, away from the screen
      o.updateMatrix()
      back.setMatrixAt(i, o.matrix)
    })
    cushion.instanceMatrix.needsUpdate = true
    back.instanceMatrix.needsUpdate = true
    // Needed for mouse picking: the raycaster skips meshes whose bounds it thinks it missed.
    cushion.computeBoundingSphere()
    back.computeBoundingSphere()
  }, [layout])

  useLayoutEffect(() => {
    const cushion = cushions.current
    const back = backs.current
    if (!cushion || !back) return
    const color = new THREE.Color()
    layout.seats.forEach((p, i) => {
      const isTaken = takenIds.has(p.seat.id)
      color.set(seatColor(p.seat, selectedIds.has(p.seat.id), isTaken))
      if (i === hovered && !isTaken) color.offsetHSL(0, 0, 0.14)
      cushion.setColorAt(i, color)
      back.setColorAt(i, color)
    })
    if (cushion.instanceColor) cushion.instanceColor.needsUpdate = true
    if (back.instanceColor) back.instanceColor.needsUpdate = true
  }, [layout, selectedIds, takenIds, hovered])

  const hoveredSeat = hovered !== null ? layout.seats[hovered] : undefined
  const canPick = hoveredSeat !== undefined && !takenIds.has(hoveredSeat.seat.id)
  useEffect(() => {
    onCursorChange(canPick ? 'pointer' : hovered !== null ? 'not-allowed' : '')
  }, [onCursorChange, canPick, hovered])

  const handlers = {
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation()
      if (e.instanceId !== undefined && e.instanceId !== hovered) setHovered(e.instanceId)
    },
    onPointerOut: () => setHovered(null),
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation()
      const placed = e.instanceId !== undefined ? layout.seats[e.instanceId] : undefined
      if (placed && !takenIds.has(placed.seat.id)) onToggle(placed.seat)
    },
  }

  return (
    <group>
      {/* key={count}: an InstancedMesh's size is fixed when it's created, so rebuild it if the seat count changes. */}
      <instancedMesh key={`c${count}`} ref={cushions} args={[undefined, undefined, count]} {...handlers}>
        <boxGeometry args={[0.5, 0.12, 0.46]} />
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
      <instancedMesh key={`b${count}`} ref={backs} args={[undefined, undefined, count]} {...handlers}>
        <boxGeometry args={[0.5, 0.5, 0.09]} />
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
    </group>
  )
}

// A soft pulsing glow on the floor under every seat you've picked, plus a light over the one you're viewing from.
function SelectedGlow({ seats, focus, reducedMotion }: { seats: PlacedSeat[]; focus: PlacedSeat | undefined; reducedMotion: boolean }) {
  const texture = useMemo(() => makeGlowTexture(), [])
  useEffect(() => () => texture.dispose(), [texture])
  const group = useRef<THREE.Group>(null)

  useFrame((state) => {
    if (!group.current || reducedMotion) return
    const s = 1 + Math.sin(state.clock.elapsedTime * 3) * 0.1
    group.current.children.forEach((child) => child.scale.setScalar(s))
  })

  return (
    <>
      <group ref={group}>
        {seats.map((p) => (
          <mesh key={p.seat.id} position={[p.x, p.y + 0.03, p.z]} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[1.4, 1.4]} />
            <meshBasicMaterial map={texture} color="#ffcfa8" transparent opacity={0.6} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
        ))}
      </group>
      {focus && <pointLight position={[focus.x, focus.y + 2.2, focus.z]} color="#ffd9b0" intensity={8} distance={5} />}
    </>
  )
}

// ---------- The cinema ----------
function CinemaScreen({ layout, title, screenName }: { layout: Layout; title: string | undefined; screenName: string }) {
  const { width, height, y } = layout.screen
  const screenImage = useMemo(() => makeScreenTexture(), [])
  const glow = useMemo(() => makeGlowTexture(), [])
  useEffect(() => () => { screenImage.texture.dispose(); glow.dispose() }, [screenImage, glow])

  useEffect(() => {
    let cancelled = false
    const draw = () => {
      if (!cancelled) screenImage.repaint(title, screenName)
    }
    draw() // draw now with a fallback font, then again once Anton has loaded
    document.fonts.load('160px Anton').then(draw, () => {})
    return () => { cancelled = true }
  }, [screenImage, title, screenName])

  return (
    <group position={[0, y, 0]}>
      <mesh position-z={-0.2}>
        <planeGeometry args={[width * 1.6, height * 2]} />
        <meshBasicMaterial map={glow} color="#ff9a6b" transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position-z={-0.08}>
        <boxGeometry args={[width + 0.3, height + 0.3, 0.1]} />
        <meshStandardMaterial color="#050505" />
      </mesh>
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={screenImage.texture} toneMapped={false} />
      </mesh>
      {/* The screen lights the room. */}
      <pointLight position={[0, 0, 2.5]} color="#ffd7bf" intensity={30} distance={40} decay={1.2} />
    </group>
  )
}

function ProjectorBeam({ layout, reducedMotion }: { layout: Layout; reducedMotion: boolean }) {
  const alpha = useMemo(() => makeBeamAlphaTexture(), [])
  const glow = useMemo(() => makeGlowTexture(), [])
  useEffect(() => () => { alpha.dispose(); glow.dispose() }, [alpha, glow])

  const beam = useMemo(() => {
    const from = new THREE.Vector3(0, layout.backFloorY + 3.2, layout.backZ - 0.05)
    const to = new THREE.Vector3(0, layout.screen.y, 0.05)
    const dir = from.clone().sub(to)
    const length = dir.length()
    // A cylinder points along +Y. Turn it so +Y (the narrow end) points at the projector.
    const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
    const mid = from.clone().add(to).multiplyScalar(0.5)
    return { from, length, quaternion, mid }
  }, [layout])

  const { width, height } = layout.screen
  // Squash the cone so it fills a wide, short screen instead of a circle.
  const squash = height / width

  return (
    <group>
      <mesh position={beam.mid} quaternion={beam.quaternion} scale={[1, 1, squash]}>
        <cylinderGeometry args={[0.12, width * 0.5, beam.length, 48, 1, true]} />
        <meshBasicMaterial color="#fff1dc" transparent opacity={0.08} alphaMap={alpha} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <mesh position={beam.mid} quaternion={beam.quaternion} scale={[1, 1, squash]}>
        <cylinderGeometry args={[0.06, width * 0.28, beam.length, 48, 1, true]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.06} alphaMap={alpha} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      {/* The projector lens. */}
      <mesh position={beam.from}>
        <planeGeometry args={[1.2, 1.2]} />
        <meshBasicMaterial map={glow} color="#ffffff" transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* Dust floating in the light. */}
      {!reducedMotion && (
        <Sparkles count={160} position={beam.mid} scale={[width * 0.7, height * 1.2, beam.length * 0.85]} size={2.4} speed={0.25} opacity={0.6} noise={0.6} color="#ffe6c4" />
      )}
    </group>
  )
}

function Room({ layout }: { layout: Layout }) {
  const { rowCount, halfRoom, backZ, backFloorY, rowWidth, firstRowZ } = layout
  const roomWidth = halfRoom * 2
  const wallHeight = backFloorY + 7
  const wallLength = backZ + 1.5
  const strips = Math.max(2, Math.floor(wallLength / 2.2))

  return (
    <group>
      {/* Flat floor in front of row A. */}
      <mesh position={[0, -0.25, (firstRowZ - ROW_DEPTH / 2 - 1.5) / 2]}>
        <boxGeometry args={[roomWidth, 0.5, firstRowZ - ROW_DEPTH / 2 + 1.5]} />
        <meshStandardMaterial color={COLORS.floor} roughness={1} />
      </mesh>

      {/* One step per row (stadium seating), with small orange aisle lights on each step. */}
      {Array.from({ length: rowCount }, (_, r) => {
        const top = r * ROW_RISE
        const front = firstRowZ + r * ROW_DEPTH - ROW_DEPTH / 2
        const depth = r === rowCount - 1 ? backZ - front : ROW_DEPTH
        return (
          <group key={r}>
            <mesh position={[0, (top - 0.5) / 2, front + depth / 2]}>
              <boxGeometry args={[roomWidth, top + 0.5, depth]} />
              <meshStandardMaterial color={COLORS.floor} roughness={1} />
            </mesh>
            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * (rowWidth / 2 + 0.6), top + 0.012, front + 0.03]}>
                <boxGeometry args={[0.4, 0.02, 0.04]} />
                <meshBasicMaterial color="#ff4b1f" toneMapped={false} />
              </mesh>
            ))}
          </group>
        )
      })}

      {/* Side walls with dim vertical light strips. Walls only render from inside the room. */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * halfRoom, wallHeight / 2 - 0.5, (backZ - 1.5) / 2]} rotation-y={-side * Math.PI / 2}>
            <planeGeometry args={[wallLength, wallHeight]} />
            <meshStandardMaterial color={COLORS.wall} roughness={1} />
          </mesh>
          {Array.from({ length: strips }, (_, i) => (
            <mesh key={i} position={[side * (halfRoom - 0.03), 2.6 + (i / strips) * backFloorY, -0.5 + (i + 0.5) * (wallLength / strips)]}>
              <boxGeometry args={[0.03, 2.4, 0.05]} />
              <meshBasicMaterial color="#7a2410" toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Wall behind the screen, and the back wall (faces the screen, so it's invisible from outside during the intro). */}
      <mesh position={[0, wallHeight / 2 - 0.5, -1.5]}>
        <planeGeometry args={[roomWidth, wallHeight]} />
        <meshStandardMaterial color={COLORS.wall} roughness={1} />
      </mesh>
      <mesh position={[0, wallHeight / 2 - 0.5, backZ]} rotation-y={Math.PI}>
        <planeGeometry args={[roomWidth, wallHeight]} />
        <meshStandardMaterial color={COLORS.wall} roughness={1} />
      </mesh>
    </group>
  )
}

// ---------- Public component ----------
export type SeatView3DProps = {
  byRow: Map<string, Seat[]>
  selectedIds: ReadonlySet<string>
  takenIds: ReadonlySet<string>
  // The seat the camera sits in, or null for the overview.
  viewSeatId: string | null
  // True when there is a picked seat to go back to from the overview.
  canViewSeat: boolean
  movieTitle: string | undefined
  screenName: string
  onToggle: (seat: Seat) => void
  onShowOverview: () => void
  onShowSeat: () => void
}

export default function SeatView3D({
  byRow,
  selectedIds,
  takenIds,
  viewSeatId,
  canViewSeat,
  movieTitle,
  screenName,
  onToggle,
  onShowOverview,
  onShowSeat,
}: SeatView3DProps) {
  const wrapper = useRef<HTMLDivElement>(null)
  const isOnScreen = useIsOnScreen(wrapper)
  const reducedMotion = usePrefersReducedMotion()
  const layout = useMemo(() => buildLayout(byRow), [byRow])
  const [cursor, setCursor] = useState('')

  const focus = viewSeatId ? layout.seats.find((p) => p.seat.id === viewSeatId) : undefined
  const shot = useMemo(() => (focus ? seatShot(layout, focus) : overviewShot(layout)), [layout, focus])
  const selectedPlaced = useMemo(() => layout.seats.filter((p) => selectedIds.has(p.seat.id)), [layout, selectedIds])

  // Start far behind and above the room, then fly in (skipped with reduced motion).
  const intro = reducedMotion ? shot.pos : new THREE.Vector3(0, layout.backFloorY + 10, layout.backZ + 14)

  // What a customer actually wants to know about a seat.
  const distance = focus ? Math.hypot(focus.x, focus.y + EYE_HEIGHT - layout.screen.y, focus.z) : 0
  const angle = focus ? Math.round(THREE.MathUtils.radToDeg(Math.atan2(Math.abs(focus.x), focus.z))) : 0

  const description = focus
    ? `3D preview: the view of the screen from row ${focus.seat.rowLabel}, seat ${focus.seat.seatNumber}.`
    : '3D preview of the auditorium.'

  return (
    <div ref={wrapper} className="relative h-[300px] overflow-hidden rounded-md border border-white/15 bg-ink sm:h-[380px] lg:h-[460px]">
      <div role="img" aria-label={description} className="absolute inset-0" style={{ cursor }}>
        <Canvas
          frameloop={isOnScreen ? 'always' : 'never'}
          dpr={[1, 1.75]}
          camera={{ fov: 50, near: 0.1, far: 120, position: [intro.x, intro.y, intro.z] }}
          gl={{ antialias: true }}
        >
          <color attach="background" args={[COLORS.background]} />
          <fog attach="fog" args={[COLORS.background, 14, 48]} />
          <ambientLight intensity={0.35} color="#c9cbe0" />

          <Room layout={layout} />
          <CinemaScreen layout={layout} title={movieTitle} screenName={screenName} />
          <ProjectorBeam layout={layout} reducedMotion={reducedMotion} />
          <SeatInstances layout={layout} selectedIds={selectedIds} takenIds={takenIds} onToggle={onToggle} onCursorChange={setCursor} />
          <SelectedGlow seats={selectedPlaced} focus={focus} reducedMotion={reducedMotion} />
          <CameraRig shot={shot} reducedMotion={reducedMotion} />
        </Canvas>
      </div>

      {/* HTML overlay: crisp text and real buttons on top of the 3D scene. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 bg-gradient-to-b from-black/70 to-transparent p-4 sm:p-5">
        <div>
          <p className="font-mono text-[10px] tracking-[0.25em] text-signal">{focus ? 'VIEW FROM YOUR SEAT' : 'AUDITORIUM'}</p>
          <p className="mt-1 font-display text-3xl uppercase sm:text-4xl">
            {focus ? `Row ${focus.seat.rowLabel} · Seat ${focus.seat.seatNumber}` : screenName}
          </p>
          {focus && (
            <p className="mt-1 font-mono text-[10px] tracking-[0.15em] text-white/70">
              ≈ {distance.toFixed(1)} M TO SCREEN · {angle === 0 ? 'DEAD CENTRE' : `${angle}° OFF-CENTRE`}
            </p>
          )}
        </div>
        {focus ? (
          <button type="button" onClick={onShowOverview} className="pointer-events-auto shrink-0 rounded-full border border-white/30 bg-black/50 px-4 py-2 font-mono text-[10px] tracking-[0.2em] backdrop-blur hover:border-white focus-visible:outline-2 focus-visible:outline-signal">
            OVERVIEW
          </button>
        ) : canViewSeat ? (
          <button type="button" onClick={onShowSeat} className="pointer-events-auto shrink-0 rounded-full bg-cream px-4 py-2 font-mono text-[10px] font-semibold tracking-[0.2em] text-black hover:bg-white focus-visible:outline-2 focus-visible:outline-signal">
            VIEW FROM SEAT
          </button>
        ) : null}
      </div>
      <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center font-mono text-[10px] tracking-[0.2em] text-white/50">
        {focus ? 'MOVE YOUR MOUSE TO LOOK AROUND' : 'PICK A SEAT TO SEE ITS VIEW'}
      </p>
    </div>
  )
}
