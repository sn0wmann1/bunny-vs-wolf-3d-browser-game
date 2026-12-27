import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { game } from '../game/store'
import { damp } from '../lib/math'
import { chaosOn } from '../sim/chaos'
import { night, snow } from '../lib/materials'

const pair = (warm: string, cold: string) => [new THREE.Color(warm), new THREE.Color(cold)] as const
const ROOM = pair('#8a5a37', '#8fb4d6')
const HAZE = pair('#8f5f3b', '#a3c4e0')
const SKY = pair('#dff0ff', '#e6f3ff')
const BOUNCE = pair('#a88a4f', '#8fa9cc')
const DARK = new THREE.Color('#1b1442')
const MOONLIGHT = new THREE.Color('#9db0ff')
const disco = { k: 0, hue: new THREE.Color() }
const SUN = pair('#fff0d2', '#eaf2ff')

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
  const hemi = useRef<THREE.HemisphereLight>(null)
  const sun = useRef<THREE.DirectionalLight>(null)
  // The secret winter map swaps the warm room for cold, clear light.
  useFrame(({ clock }, dt) => {
    disco.k = damp(disco.k, chaosOn('DISCO') ? 1 : 0, 3, dt)
    // A slow sweep through the rainbow: bright, but never a strobe.
    disco.hue.setHSL((clock.elapsedTime * (game().calm ? 0.03 : 0.16)) % 1, 0.85, 0.6)
    const k = snow.mood
    const n = night.k
    ;(scene.background as THREE.Color | null)?.lerpColors(...ROOM, k).lerp(DARK, n)
    ;(scene.fog as THREE.Fog | null)?.color.lerpColors(...HAZE, k).lerp(DARK, n)
    hemi.current?.color.lerpColors(...SKY, k).lerp(MOONLIGHT, n * 0.8)
    hemi.current?.groundColor.lerpColors(...BOUNCE, k).lerp(DARK, n * 0.8)
    if (hemi.current) hemi.current.intensity = 1.25 - 0.75 * n
    scene.environmentIntensity = 0.32 - 0.24 * n
    hemi.current?.color.lerp(disco.hue, disco.k * 0.8)
    if (sun.current) { sun.current.color.lerpColors(...SUN, k).lerp(MOONLIGHT, n); sun.current.intensity = (2.9 - 0.5 * k) * (1 - 0.72 * n) * (1 - 0.55 * disco.k); sun.current.color.lerp(disco.hue, disco.k * 0.5) }
  })
  return (
    <>
      <color attach="background" args={['#8a5a37']} />
      <fog attach="fog" args={['#8f5f3b', 62, 120]} />
      <hemisphereLight ref={hemi} args={['#dff0ff', '#a88a4f', 1.25]} />
      <directionalLight
        key={shadowSize} ref={sun}
        position={[-9, 24, 9]} intensity={2.9} color="#fff0d2" castShadow
        shadow-mapSize={[shadowSize, shadowSize]} shadow-bias={-0.0004} shadow-normalBias={0.04} shadow-radius={3}
        shadow-camera-left={-23} shadow-camera-right={23} shadow-camera-top={23} shadow-camera-bottom={-23}
        shadow-camera-near={1} shadow-camera-far={62}
      />
      <directionalLight position={[8, 7, -12]} intensity={0.5} color="#9fc6ff" />
    </>
  )
}
