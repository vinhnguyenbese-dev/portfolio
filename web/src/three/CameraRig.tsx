import { useFrame } from '@react-three/fiber'
import { easing } from 'maath'
import { useMemo } from 'react'
import * as THREE from 'three'
import { useStore } from '../state/store'
import { POSES } from './layout'

/** Glides the camera between the board pose and the desk pose; a little mouse parallax on the board. */
export function CameraRig() {
  const look = useMemo(() => POSES.board.look.clone(), [])
  const goal = useMemo(() => new THREE.Vector3(), [])
  const tmp = useMemo(() => new THREE.Vector3(), [])

  useFrame((state, dt) => {
    const view = useStore.getState().view
    const pose = POSES[view]
    // Pull the camera back on narrow screens so the whole board or book stays in frame.
    const aspect = state.size.width / state.size.height
    const k = Math.max(1, 1.6 / aspect)
    goal.copy(pose.look).add(tmp.copy(pose.pos).sub(pose.look).multiplyScalar(k))
    if (view === 'board') {
      goal.x += state.pointer.x * 0.12
      goal.y += state.pointer.y * 0.06
    }
    easing.damp3(state.camera.position, goal, 0.45, dt)
    easing.damp3(look, pose.look, 0.45, dt)
    state.camera.lookAt(look)
  })
  return null
}
