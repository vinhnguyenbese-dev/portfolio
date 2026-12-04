import { Canvas } from '@react-three/fiber'
import { Board } from './three/Board'
import { CameraRig } from './three/CameraRig'
import { Desk } from './three/Desk'
import { POSES } from './three/layout'
import { Lights, Room } from './three/Room'
import { Hud } from './ui/Hud'
import { SrContent } from './ui/SrContent'
import { Taskbar } from './ui/Taskbar'

export function App() {
  return (
    <>
      <div className="stage" aria-hidden="true">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ fov: 38, near: 0.05, far: 40, position: POSES.board.pos.toArray() }}
          gl={{ antialias: true }}
        >
          <color attach="background" args={['#0a0806']} />
          <Lights />
          <CameraRig />
          <Room />
          <Board />
          <Desk />
        </Canvas>
        <div className="vignette" />
      </div>
      <Taskbar />
      <Hud />
      <SrContent />
    </>
  )
}
