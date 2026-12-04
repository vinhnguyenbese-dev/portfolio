import { Line, useCursor } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { ABOUT, CONTACT, SKILLS, featuredProjects } from '../content/books'
import { profile, skills } from '../content/portfolio'
import { useStore } from '../state/store'
import { corkCanvas, folderCanvas, noteCanvas, polaroidCanvas, tagCanvas } from './boardCanvas'
import { toTexture } from './canvasUtil'
import { BOARD_H, BOARD_W, BOARD_Y, CORK_Z, FRAME, boardXY } from './layout'

type Item = {
  key: string
  bookId: string
  x: number
  y: number
  rot: number
  w: number
  h: number
  makeTexture: () => THREE.Texture
  /** The texture has transparent areas (the folder tab). */
  cutout?: boolean
}

const PROJECT_SLOTS = [
  [19, 8, -4],
  [81, 8, 3],
  [19, 52, 3],
  [81, 52, -3],
] as const
const NOTE_SLOTS = [
  [35, 6, 5],
  [65, 6, -4],
  [34, 72, -6],
  [66, 72, 4],
] as const

function polaroidTexture(opts: { caption: string; src?: string; portrait?: boolean; seed: number }) {
  let tex: THREE.Texture | null = null
  const canvas = polaroidCanvas(opts, () => {
    if (tex) tex.needsUpdate = true
  })
  tex = toTexture(canvas)
  return tex
}

function buildItems() {
  const items: Item[] = []
  const [sx, sy] = boardXY(50, 22)
  items.push({
    key: 'subject',
    bookId: ABOUT,
    x: sx,
    y: sy,
    rot: -1,
    w: 0.48,
    h: 0.58,
    makeTexture: () => polaroidTexture({ caption: `${profile.name.toUpperCase()}\n${profile.role}`, src: profile.photo, portrait: true, seed: 1 }),
  })
  featuredProjects.forEach((p, i) => {
    const [px, py, rot] = PROJECT_SLOTS[i]
    const [x, y] = boardXY(px, py)
    items.push({
      key: `project-${p.id}`,
      bookId: p.id,
      x,
      y,
      rot,
      w: 0.4,
      h: 0.48,
      makeTexture: () => polaroidTexture({ caption: p.short, src: p.cover, seed: 10 + i }),
    })
  })
  skills.onBoard.slice(0, 4).forEach((s, i) => {
    const [nx, ny, rot] = NOTE_SLOTS[i]
    const [x, y] = boardXY(nx, ny)
    items.push({ key: `note-${s}`, bookId: SKILLS, x, y, rot, w: 0.26, h: 0.26, makeTexture: () => toTexture(noteCanvas(s, 20 + i)) })
  })
  const [fx, fy] = boardXY(50, 79)
  items.push({ key: 'folder', bookId: CONTACT, x: fx, y: fy, rot: 1, w: 0.36, h: 0.25, cutout: true, makeTexture: () => toTexture(folderCanvas('CV + LIÊN HỆ')) })
  return items
}

function buildStrings(items: Item[]) {
  const by = (key: string) => items.find((i) => i.key === key)!
  const out: { a: Item; b: Item; color: string }[] = []
  const subject = by('subject')
  for (const p of featuredProjects) {
    const pi = by(`project-${p.id}`)
    out.push({ a: subject, b: pi, color: '#b3191f' })
    for (const s of skills.onBoard.slice(0, 4)) {
      if (p.tech.includes(s)) out.push({ a: pi, b: by(`note-${s}`), color: '#2d58a0' })
    }
  }
  out.push({ a: subject, b: by('folder'), color: '#b3191f' })
  return out
}

export function Board() {
  const items = useMemo(buildItems, [])
  const strings = useMemo(() => buildStrings(items), [items])
  const corkTex = useMemo(() => toTexture(corkCanvas()), [])
  const tagTex = useMemo(() => toTexture(tagCanvas('EVIDENCE')), [])
  const stringZ = CORK_Z + 0.03

  return (
    <group position={[0, BOARD_Y, 0]}>
      {/* backing and cork */}
      <mesh position={[0, 0, CORK_Z / 2]} receiveShadow>
        <boxGeometry args={[BOARD_W, BOARD_H, CORK_Z]} />
        <meshStandardMaterial map={corkTex} roughness={1} />
      </mesh>
      <Frame />
      {items.map((it, i) => (
        <BoardItem key={it.key} item={it} z={CORK_Z + 0.004 + i * 0.002} />
      ))}
      {strings.map((s, i) => (
        <StringLine key={i} a={s.a} b={s.b} color={s.color} z={stringZ} />
      ))}
      {items.map((it) => (
        <Pin key={it.key} x={it.x} y={it.y} />
      ))}
      <group position={[0, BOARD_H / 2 + 0.035, CORK_Z + 0.06]}>
        <mesh position={[0, -0.05, 0]} rotation-z={0.01} castShadow>
          <planeGeometry args={[0.46, 0.135]} />
          <meshStandardMaterial map={tagTex} roughness={0.9} />
        </mesh>
        <Pin x={0} y={0} z={0.012} />
      </group>
    </group>
  )
}

function Frame() {
  const wood = <meshStandardMaterial color="#4a2e19" roughness={0.65} />
  const d = 0.08
  const z = d / 2
  const W = BOARD_W + FRAME * 2
  return (
    <group>
      <mesh position={[0, BOARD_H / 2 + FRAME / 2, z]} castShadow receiveShadow>
        <boxGeometry args={[W, FRAME, d]} />
        {wood}
      </mesh>
      <mesh position={[0, -BOARD_H / 2 - FRAME / 2, z]} castShadow receiveShadow>
        <boxGeometry args={[W, FRAME, d]} />
        {wood}
      </mesh>
      <mesh position={[-BOARD_W / 2 - FRAME / 2, 0, z]} castShadow receiveShadow>
        <boxGeometry args={[FRAME, BOARD_H, d]} />
        {wood}
      </mesh>
      <mesh position={[BOARD_W / 2 + FRAME / 2, 0, z]} castShadow receiveShadow>
        <boxGeometry args={[FRAME, BOARD_H, d]} />
        {wood}
      </mesh>
    </group>
  )
}

function BoardItem({ item, z }: { item: Item; z: number }) {
  const group = useRef<THREE.Group>(null)
  const [hovered, setHovered] = useState(false)
  const view = useStore((s) => s.view)
  const openBook = useStore((s) => s.openBook)
  const tex = useMemo(() => item.makeTexture(), [item])
  const active = hovered && view === 'board'
  useCursor(active)
  const baseRot = THREE.MathUtils.degToRad(item.rot)

  useFrame((_, dt) => {
    const g = group.current
    if (!g) return
    const k = 1 - Math.exp(-dt * 12)
    g.position.z += ((active ? z + 0.06 : z) - g.position.z) * k
    g.rotation.z += ((active ? 0 : baseRot) - g.rotation.z) * k
    const s = g.scale.x + ((active ? 1.07 : 1) - g.scale.x) * k
    g.scale.setScalar(s)
  })

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (useStore.getState().view === 'board') openBook(item.bookId)
  }

  return (
    <group ref={group} position={[item.x, item.y, z]} rotation-z={baseRot}>
      <mesh
        position={[0, -item.h / 2 + 0.025, 0]}
        castShadow
        onClick={onClick}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHovered(true)
        }}
        onPointerOut={() => setHovered(false)}
      >
        <planeGeometry args={[item.w, item.h]} />
        <meshStandardMaterial map={tex} roughness={0.85} alphaTest={item.cutout ? 0.5 : 0} />
      </mesh>
    </group>
  )
}

function Pin({ x, y, z = CORK_Z + 0.032 }: { x: number; y: number; z?: number }) {
  return (
    <group position={[x, y, z]}>
      <mesh castShadow>
        <sphereGeometry args={[0.016, 16, 12]} />
        <meshStandardMaterial color="#c21d24" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0, -0.014]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.003, 0.003, 0.028, 8]} />
        <meshStandardMaterial color="#9a9a9a" metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  )
}

function StringLine({ a, b, color, z }: { a: Item; b: Item; color: string; z: number }) {
  const points = useMemo(() => {
    const start = new THREE.Vector3(a.x, a.y, z)
    const end = new THREE.Vector3(b.x, b.y, z)
    const mid = start.clone().lerp(end, 0.5)
    mid.y -= start.distanceTo(end) * 0.015
    mid.z += 0.004
    return new THREE.QuadraticBezierCurve3(start, mid, end).getPoints(16)
  }, [a, b, z])
  return <Line points={points} color={color} lineWidth={1.8} />
}
