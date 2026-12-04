import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { BookSpec } from '../content/books'
import { useStore } from '../state/store'
import { coverCanvas } from './boardCanvas'
import { toTexture } from './canvasUtil'
import { BOOK_POS } from './layout'
import { bookFaces, type FaceSpec, type Turn } from './leaves'
import { drawPage, type Hotspot } from './pageCanvas'

// Page size in meters. The spine runs along z at x = 0; pages lie on the right (x > 0) until flipped.
const PW = 0.46
const PH = 0.62
const CW = PW + 0.012 // cover width
const CH = PH + 0.018 // cover depth
const GAP = 0.003 // vertical spacing between stacked leaves
const BASE_Y = 0.009
const BEND = 0.08 // how far the outer edge lags behind while a page turns
const SEG = 24
const PAGE_EDGE = '#e4d9c0'

export const BOOK_SIZE = { PW, PH, CW, CH }
/** Height of the front cover's middle when a book with this many leaves is closed. */
export const coverCenterY = (leaves: number) => BASE_Y + GAP * (leaves - 1)
export { PAGE_EDGE }

/** For a group's raycast: three skips the group and everything in it while it is hidden. */
export function skipWhenHidden(this: THREE.Object3D) {
  return this.visible ? undefined : false
}
/** For a mesh that should never catch the pointer. */
export function noRaycast() {}

type Face = { tex: THREE.Texture; spots: Hotspot[] }
type Leaf = { front: Face; back: Face; frontGeo: THREE.PlaneGeometry; backGeo: THREE.PlaneGeometry; cover: boolean }
type Drag = { leaf: number; forward: boolean; x0: number; widthPx: number; p: number; moved: boolean }

/** A book is a stack of leaves hinged at the spine; see bookFaces for which page goes where. */
function buildBook(spec: BookSpec) {
  const disposables: { dispose: () => void }[] = []
  const page = ({ blocks, side, seed, turn }: FaceSpec): Face => {
    let tex: THREE.Texture | null = null
    const pc = drawPage(blocks, side, seed, () => {
      if (tex) tex.needsUpdate = true
    }, turn)
    tex = toTexture(pc.canvas)
    disposables.push(tex)
    return { tex, spots: pc.hotspots }
  }
  const geo = (w: number, h: number) => {
    const g = new THREE.PlaneGeometry(w, h, SEG, 1)
    disposables.push(g)
    return g
  }
  const coverTex = toTexture(coverCanvas(spec.title, spec.color))
  disposables.push(coverTex)
  const faces = bookFaces(spec.spreads)
  const leaves: Leaf[] = faces.leaves.map((l) =>
    l.front
      ? { front: page(l.front), back: page(l.back), frontGeo: geo(PW, PH), backGeo: geo(PW, PH), cover: false }
      : { front: { tex: coverTex, spots: [] }, back: page(l.back), frontGeo: geo(CW, CH), backGeo: geo(PW, PH), cover: true },
  )
  const base = page(faces.base)
  return { leaves, base, dispose: () => disposables.forEach((d) => d.dispose()) }
}

/** Curls a page so its outer edge trails behind the turn. */
function bendGeometry(g: THREE.PlaneGeometry, width: number, amount: number, back: boolean) {
  const pos = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const gx = pos.getX(i)
    const s = back ? (width / 2 - gx) / width : (gx + width / 2) / width
    const d = amount * s * s
    pos.setZ(i, back ? d : -d)
  }
  pos.needsUpdate = true
  g.computeVertexNormals()
}

function hitSpot(e: ThreeEvent<PointerEvent>): Hotspot | undefined {
  const spots = e.object.userData.spots as Hotspot[] | undefined
  const uv = e.uv
  if (!spots || !uv) return undefined
  return spots.find((s) => uv.x >= s.u0 && uv.x <= s.u1 && uv.y >= s.v0 && uv.y <= s.v1)
}

export function Book({ spec }: { spec: BookSpec }) {
  const book = useMemo(() => buildBook(spec), [spec])
  useEffect(() => () => book.dispose(), [book])
  const K = book.leaves.length

  const root = useRef<THREE.Group>(null)
  const leafRefs = useRef<(THREE.Group | null)[]>([])
  const angles = useRef(new Float32Array(K))
  const targets = useRef(new Float32Array(K))
  const dirs = useRef(new Float32Array(K).fill(1))
  const bends = useRef(new Float32Array(K))
  const drag = useRef<Drag | null>(null)
  const closedReported = useRef(false)
  const mounted = useRef(false)
  const block = useRef<THREE.Mesh>(null)
  const openNonce = useStore((s) => s.openNonce)
  // The book is mounted (hidden) while its stand-in travels to the desk, so its pages are drawn by
  // the time it takes over.
  const active = useStore((s) => s.shownBook === spec.id && s.phase === 'open')
  const { camera, gl } = useThree()

  const flipped = () => {
    let f = 0
    for (let j = 0; j < K; j++) if (targets.current[j] > Math.PI / 2) f++
    return f
  }
  const onDesk = () => {
    const s = useStore.getState()
    return s.shownBook === spec.id && s.phase === 'open'
  }
  const isMine = () => onDesk() && useStore.getState().wantBook === spec.id

  // Open the cover once the book has taken over from its stand-in, and again when asked again.
  useEffect(() => {
    if (!isMine()) return
    closedReported.current = false
    const t = setTimeout(() => {
      if (isMine() && targets.current[0] < Math.PI / 2) {
        dirs.current[0] = 1
        targets.current[0] = Math.PI
      }
    }, mounted.current ? 60 : 150)
    mounted.current = true
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openNonce, spec.id, active])

  /** Turns one page, as the corner arrows and the arrow keys do. Never shuts the cover. */
  const turnPage = (dir: Turn) => {
    if (!isMine() || drag.current) return
    const f = flipped()
    if (dir === 1 && f < K) {
      dirs.current[f] = 1
      targets.current[f] = Math.PI
    } else if (dir === -1 && f > 1) {
      dirs.current[f - 1] = -1
      targets.current[f - 1] = 0
    }
  }

  // Keyboard: arrows turn pages.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') turnPage(1)
      else if (e.key === 'ArrowLeft') turnPage(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [K])

  useFrame((_, dt) => {
    const shown = onDesk()
    if (root.current) root.current.visible = shown
    if (!shown) return
    const a = angles.current
    const t = targets.current
    const closing = !isMine()
    if (closing) {
      drag.current = null
      for (let j = 0; j < K; j++) {
        if (t[j] !== 0) dirs.current[j] = -1
        t[j] = 0
      }
    }
    let allShut = true
    const k = 1 - Math.exp(-dt * 7)
    for (let j = 0; j < K; j++) {
      if (!drag.current || drag.current.leaf !== j) {
        const diff = t[j] - a[j]
        if (Math.abs(diff) > 0.0005) {
          if (diff !== 0) dirs.current[j] = Math.sign(diff)
          a[j] += diff * k
        } else a[j] = t[j]
      }
      if (a[j] > 0.004) allShut = false
      const g = leafRefs.current[j]
      if (!g) continue
      const u = a[j] / Math.PI
      g.rotation.z = a[j]
      g.position.y = BASE_Y + GAP * ((K - 1 - j) * (1 - u) + j * u)
      const leaf = book.leaves[j]
      if (!leaf.cover) {
        const bend = BEND * Math.sin(u * Math.PI) * dirs.current[j]
        if (Math.abs(bend - bends.current[j]) > 0.0004 || (bend === 0 && bends.current[j] !== 0)) {
          bendGeometry(leaf.frontGeo, PW, bend, false)
          bendGeometry(leaf.backGeo, PW, bend, true)
          bends.current[j] = bend
        }
      }
    }
    // Page edges between the covers, as on the stand-in, only while the book is shut.
    if (block.current) block.current.visible = allShut
    if (closing && allShut && !closedReported.current) {
      closedReported.current = true
      useStore.getState().bookClosed()
    }
  })

  const bookWidthPx = () => {
    const r = root.current!
    const a = r.localToWorld(new THREE.Vector3(-PW, 0, 0)).project(camera)
    const b = r.localToWorld(new THREE.Vector3(PW, 0, 0)).project(camera)
    return (Math.abs(b.x - a.x) / 2) * gl.domElement.clientWidth
  }

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    if (!isMine() || drag.current) return
    const spot = hitSpot(e)
    if (spot) {
      if ('turn' in spot) turnPage(spot.turn)
      else window.open(spot.url, '_blank', 'noopener')
      return
    }
    const local = root.current!.worldToLocal(e.point.clone())
    const f = flipped()
    let leaf: number
    let forward: boolean
    if (local.x > 0) {
      if (f >= K) return
      leaf = f
      forward = true
    } else {
      if (f <= 0) return
      leaf = f - 1
      forward = false
    }
    const d: Drag = { leaf, forward, x0: e.nativeEvent.clientX, widthPx: bookWidthPx(), p: 0, moved: false }
    drag.current = d
    dirs.current[leaf] = forward ? 1 : -1
    document.body.style.cursor = 'grabbing'

    const onMove = (ev: PointerEvent) => {
      if (drag.current !== d) return
      const dx = ev.clientX - d.x0
      if (Math.abs(dx) > 6) d.moved = true
      d.p = THREE.MathUtils.clamp((forward ? -dx : dx) / Math.max(80, d.widthPx * 0.5), 0, 1)
      const ang = forward ? d.p * Math.PI : (1 - d.p) * Math.PI
      angles.current[leaf] = ang
      targets.current[leaf] = ang
    }
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      document.body.style.cursor = 'grab'
      if (drag.current !== d) return
      const complete = !d.moved || d.p > 0.3
      targets.current[leaf] = forward === complete ? Math.PI : 0
      drag.current = null
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  const onPointerMove = (e: ThreeEvent<PointerEvent>) => {
    // Only the nearest surface counts; otherwise the page underneath would reset the cursor.
    e.stopPropagation()
    if (drag.current) return
    document.body.style.cursor = hitSpot(e) ? 'pointer' : 'grab'
  }
  const onPointerLeave = () => {
    if (!drag.current) document.body.style.cursor = 'auto'
  }

  return (
    <group
      ref={root}
      position={BOOK_POS}
      visible={false}
      raycast={skipWhenHidden}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      {/* back cover with the last right page glued on */}
      <mesh position={[CW / 2, 0.003, 0]} castShadow receiveShadow>
        <boxGeometry args={[CW, 0.006, CH]} />
        <meshStandardMaterial color={spec.color} roughness={0.7} />
      </mesh>
      <mesh position={[PW / 2 + 0.003, 0.0063, 0]} rotation-x={-Math.PI / 2} userData={{ spots: book.base.spots }} receiveShadow>
        <planeGeometry args={[PW, PH]} />
        <meshStandardMaterial map={book.base.tex} roughness={0.92} />
      </mesh>
      <mesh ref={block} position={[PW / 2 + 0.003, (0.006 + coverCenterY(K) - 0.002) / 2, 0]} raycast={noRaycast} castShadow receiveShadow>
        <boxGeometry args={[PW, coverCenterY(K) - 0.002 - 0.006, PH]} />
        <meshStandardMaterial color={PAGE_EDGE} roughness={0.95} />
      </mesh>

      {book.leaves.map((leaf, j) => {
        const cx = leaf.cover ? CW / 2 : PW / 2 + 0.003
        const half = leaf.cover ? 0.0021 : 0.0002
        return (
          <group
            key={j}
            ref={(el) => {
              leafRefs.current[j] = el
            }}
            position={[0, BASE_Y + GAP * (K - 1 - j), 0]}
          >
            {leaf.cover && (
              <mesh position={[CW / 2, 0, 0]} castShadow>
                <boxGeometry args={[CW, 0.004, CH]} />
                <meshStandardMaterial color={spec.color} roughness={0.7} />
              </mesh>
            )}
            <mesh position={[cx, half, 0]} rotation-x={-Math.PI / 2} geometry={leaf.frontGeo} userData={{ spots: leaf.front.spots }} castShadow>
              <meshStandardMaterial map={leaf.front.tex} roughness={leaf.cover ? 0.6 : 0.92} />
            </mesh>
            <group position={[cx, -half, 0]} rotation-z={Math.PI}>
              <mesh rotation-x={-Math.PI / 2} geometry={leaf.backGeo} userData={{ spots: leaf.back.spots }} castShadow>
                <meshStandardMaterial map={leaf.back.tex} roughness={0.92} />
              </mesh>
            </group>
          </group>
        )
      })}
    </group>
  )
}
