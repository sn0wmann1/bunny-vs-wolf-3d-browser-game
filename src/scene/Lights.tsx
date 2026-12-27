import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

/** Warm late-morning window light, cool sky fill and soft room reflections. */
export function Lights({ shadowSize }: { shadowSize: number }) {
  const { gl, scene } = useThree()
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const env = pmrem.fromScene(room, 0.06)
    scene.environment = env.texture
    scene.environmentIntensity = 0.32
    return () => { scene.environment = null; env.dispose(); pmrem.dispose() }
  }, [gl, scene])
  return (
    <>
      <color attach="background" args={['#8a5a37']} />
      <fog attach="fog" args={['#8f5f3b', 62, 120]} />
      <hemisphereLight args={['#dff0ff', '#a88a4f', 1.25]} />
      <directionalLight
        key={shadowSize}
        position={[-9, 24, 9]} intensity={2.9} color="#fff0d2" castShadow
        shadow-mapSize={[shadowSize, shadowSize]} shadow-bias={-0.0004} shadow-normalBias={0.04} shadow-radius={3}
        shadow-camera-left={-23} shadow-camera-right={23} shadow-camera-top={23} shadow-camera-bottom={-23}
        shadow-camera-near={1} shadow-camera-far={62}
      />
      <directionalLight position={[8, 7, -12]} intensity={0.5} color="#9fc6ff" />
    </>
  )
}
