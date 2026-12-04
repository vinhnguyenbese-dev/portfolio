import { useCursor } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { ABOUT, CONTACT, EXPERIENCE, SKILLS, getBook } from '../content/books'
import { projects } from '../content/portfolio'
import { useStore } from '../state/store'
import { BOOK_SIZE, Book, PAGE_EDGE, coverCenterY, skipWhenHidden } from './Book'
import { coverCanvas } from './boardCanvas'
import { toTexture } from './canvasUtil'
import { BOOK_POS } from './layout'
import { SLIDE, outOfPile, travelPose, type Pose } from './travel'

const { PW, PH, CW, CH } = BOOK_SIZE
const PILE_S = 0.5 // books in a pile are drawn at half size...
const PILE_SY = 1.5 // ...and thicker, so they still read as books from the desk camera
const PILE_GAP = 0.002
const TRIP = 0.85 // seconds between pile and desk
const FETCH_DELAY = 400 // ms: coming down from the board, let the camera tilt before the book moves
const LIFT = 0.07
const TILT = [0.06, -0.04, 0.03, -0.07, 0.05, -0.02]

/** Where the closed flip-book lies: its spine at BOOK_POS, the cover to the right of it. */
const ON_DESK: Pose = { x: BOOK_POS.x + CW / 2, y: BOOK_POS.y, z: BOOK_POS.z, rotY: 0, sx: 1, sy: 1, sz: 1 }
/** A book with no place in a pile comes from, and goes back to, the near edge of the desk, out of view. */
const OFF_DESK: Pose = { ...ON_DESK, z: 1.6 }

type Pile = { x: number; z0: number; span: number; ids: string[] }

/** Travel progress of every book (0 in its pile, 1 on the desk), read by the books above it. */
const progress = new Map<string, number>()

/** Closed height of a book at full size, up to its cover. */
const thickness = (id: string) => coverCenterY(getBook(id).spreads.length) + 0.0021

/**
 * Two piles of closed books: case files (projects) on the left, personal files on the right. The
 * book the visitor asks for slides out of its pile to the middle of the desk, where the real
 * flip-book takes over; on a swap it closes and goes back before the next one comes out.
 */
export function Desk() {
  const shownBook = useStore((s) => s.shownBook)
  const phase = useStore((s) => s.phase)
  const piles = useMemo<Pile[]>(
    () => [
      { x: -0.63, z0: 0.16, span: 0.88, ids: projects.slice(0, 6).map((p) => p.id) },
      { x: 0.64, z0: 0.34, span: 0.7, ids: [ABOUT, SKILLS, EXPERIENCE, CONTACT] },
    ],
    [],
  )
  const loose = shownBook && !piles.some((p) => p.ids.includes(shownBook)) ? shownBook : null
  const spec = useMemo(() => (shownBook ? getBook(shownBook) : null), [shownBook])
  return (
    <group>
      {piles.flatMap((pile) => pile.ids.map((id, i) => <DeskBook key={id} id={id} pile={pile} index={i} />))}
      {loose && <DeskBook key={loose} id={loose} pile={null} index={0} />}
      {spec && phase !== 'stow' && <Book key={spec.id} spec={spec} />}
    </group>
  )
}

/** A closed book: in its pile, travelling, or standing in for the flip-book until it takes over. */
function DeskBook({ id, pile, index }: { id: string; pile: Pile | null; index: number }) {
  const spec = getBook(id)
  const coverY = coverCenterY(spec.spreads.length)
  const coverBottom = coverY - 0.002
  const tex = useMemo(() => toTexture(coverCanvas(spec.title, spec.color, true)), [spec])
  useEffect(() => () => tex.dispose(), [tex])

  const view = useStore((s) => s.view)
  const shownBook = useStore((s) => s.shownBook)
  const [hovered, setHovered] = useState(false)
  const active = hovered && view === 'desk' && shownBook !== id
  useCursor(active)

  const slot = useMemo<Pose>(() => {
    if (!pile) return OFF_DESK
    const n = pile.ids.length
    const depth = CH * PILE_S
    const z = pile.z0 + (n > 1 ? (index * (pile.span - depth)) / (n - 1) : 0) + depth / 2
    return { x: pile.x, y: 0, z, rotY: TILT[index % TILT.length], sx: PILE_S, sy: PILE_SY, sz: PILE_S }
  }, [pile, index])
  const below = useMemo(
    () => (pile ? pile.ids.slice(0, index).map((b) => ({ id: b, h: thickness(b) * PILE_SY + PILE_GAP })) : []),
    [pile, index],
  )
  // Slide out toward the middle of the desk until clear of the pile.
  const slideTo = pile ? pile.x + Math.sign(ON_DESK.x - pile.x) * (CW * PILE_S + 0.03) : slot.x

  const ref = useRef<THREE.Group>(null)
  const p = useRef(0)
  const hoverLift = useRef(0)
  const from = useMemo<Pose>(() => ({ ...slot }), [slot])
  const pose = useMemo<Pose>(() => ({ ...slot }), [slot])

  useFrame((_, rawDt) => {
    const g = ref.current
    if (!g) return
    const dt = Math.min(rawDt, 0.05)
    const st = useStore.getState()
    const mine = st.shownBook === id
    // Decided before reporting below, so on a handover both books show for a frame rather than neither.
    g.visible = !(mine && st.phase === 'open')

    let target = mine && st.phase !== 'stow' ? 1 : 0
    if (mine && st.phase === 'fetch' && performance.now() - st.viewChangedAt < FETCH_DELAY) target = p.current
    const step = dt / TRIP
    p.current = target > p.current ? Math.min(target, p.current + step) : Math.max(target, p.current - step)
    progress.set(id, p.current)
    if (mine && st.phase === 'fetch' && p.current >= 1) st.arrived()
    if (mine && st.phase === 'stow' && p.current <= 0) st.stowed()

    // Rest on the books below, less any that are out of the pile; lift a little under the pointer.
    let y = 0
    for (const b of below) y += b.h * (1 - outOfPile(progress.get(b.id) ?? 0))
    hoverLift.current += ((active ? 0.02 : 0) - hoverLift.current) * (1 - Math.exp(-dt * 12))
    from.y = y + hoverLift.current
    travelPose(from, slideTo, pile ? SLIDE : 0, ON_DESK, p.current, LIFT, pose)
    g.position.set(pose.x, pose.y, pose.z)
    g.rotation.y = pose.rotY
    g.scale.set(pose.sx, pose.sy, pose.sz)
  })

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    const st = useStore.getState()
    if (st.view === 'desk' && st.shownBook !== id) st.openBook(id)
  }

  return (
    <group
      ref={ref}
      position={[slot.x, slot.y, slot.z]}
      rotation-y={slot.rotY}
      scale={[slot.sx, slot.sy, slot.sz]}
      raycast={skipWhenHidden}
      onClick={onClick}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHovered(true)
      }}
      onPointerOut={() => setHovered(false)}
    >
      {/* Same parts and sizes as the closed flip-book, so the handover does not show. */}
      <mesh position={[0, 0.003, 0]} castShadow receiveShadow>
        <boxGeometry args={[CW, 0.006, CH]} />
        <meshStandardMaterial color={spec.color} roughness={0.7} />
      </mesh>
      <mesh position={[PW / 2 + 0.003 - CW / 2, (0.006 + coverBottom) / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[PW, coverBottom - 0.006, PH]} />
        <meshStandardMaterial color={PAGE_EDGE} roughness={0.95} />
      </mesh>
      <mesh position={[0, coverY, 0]} castShadow receiveShadow>
        <boxGeometry args={[CW, 0.004, CH]} />
        <meshStandardMaterial color={spec.color} roughness={0.7} />
      </mesh>
      <mesh position={[0, coverY + 0.0021, 0]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[CW, CH]} />
        <meshStandardMaterial map={tex} roughness={0.6} />
      </mesh>
    </group>
  )
}
