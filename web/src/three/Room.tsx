import { useMemo } from 'react'
import * as THREE from 'three'
import { deskCanvas, plankCanvas } from './boardCanvas'
import { toTexture } from './canvasUtil'
import { BOARD_Y, BOOK_POS } from './layout'

export function Room() {
  const wallTex = useMemo(() => toTexture(plankCanvas(), [6, 3]), [])
  const deskTex = useMemo(() => toTexture(deskCanvas(), [2, 1]), [])
  return (
    <group>
      <mesh position={[0, 3, 0]} receiveShadow>
        <planeGeometry args={[14, 8]} />
        <meshStandardMaterial map={wallTex} roughness={0.95} />
      </mesh>
      <mesh position={[0, -0.04, 1.0]} receiveShadow>
        <boxGeometry args={[4.2, 0.08, 2.0]} />
        <meshStandardMaterial map={deskTex} roughness={0.8} />
      </mesh>
      <Mug />
    </group>
  )
}

function Mug() {
  return (
    <group position={[0.64, 0, 0.17]}>
      <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.065, 0.058, 0.1, 32, 1, true]} />
        <meshStandardMaterial color="#d9d4cc" roughness={0.35} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.085, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.06, 32]} />
        <meshStandardMaterial color="#2a1608" roughness={0.2} />
      </mesh>
      <mesh position={[0.075, 0.05, 0]} castShadow>
        <torusGeometry args={[0.025, 0.007, 12, 24]} />
        <meshStandardMaterial color="#d9d4cc" roughness={0.35} />
      </mesh>
    </group>
  )
}

export function Lights() {
  const boardTarget = useMemo(() => {
    const o = new THREE.Object3D()
    o.position.set(0, BOARD_Y, 0)
    return o
  }, [])
  const deskTarget = useMemo(() => {
    const o = new THREE.Object3D()
    o.position.copy(BOOK_POS)
    return o
  }, [])
  return (
    <>
      <ambientLight intensity={0.18} color="#ffdcb0" />
      <hemisphereLight args={['#4a3a2a', '#0a0806', 0.35]} />
      <primitive object={boardTarget} />
      <primitive object={deskTarget} />
      <spotLight
        position={[0, 2.9, 1.9]}
        target={boardTarget}
        angle={0.6}
        penumbra={0.75}
        intensity={22}
        color="#ffd9a8"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <spotLight
        position={[0.45, 1.8, 1.05]}
        target={deskTarget}
        angle={0.8}
        penumbra={0.8}
        intensity={9}
        color="#ffd9a8"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.01}
      />
    </>
  )
}
