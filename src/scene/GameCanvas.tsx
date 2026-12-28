import { Canvas } from '@react-three/fiber'
import { Physics } from '@react-three/rapier'
import { Suspense, useEffect } from 'react'
import * as THREE from 'three'
import { game, useGame } from '../game/store'
import { CameraRig } from './CameraRig'
import { Carrots } from './Carrots'
import { ChaosFX, ChaosGravity } from './ChaosFX'
import { CheatFX } from './CheatFX'
import { Characters } from './Characters'
import { Props, StaticColliders } from './Colliders'
import { Decor } from './Decor'
import { Grass } from './Grass'
import { Island } from './Island'
import { Lights } from './Lights'
import { Particles } from './Particles'
import { PostFX } from './PostFX'
import { PowerFX } from './PowerFX'
import { QualityGovernor } from './QualityGovernor'
import { ScreenOverlay } from './ScreenOverlay'
import { Secrets } from './Secrets'
import { Snowland } from './Snowland'
import { Tabletop } from './Tabletop'

const PRESET = {
  high: { grass: 3600, shadow: 2048, ground: 2048, flakes: 1100 },
  medium: { grass: 1900, shadow: 1536, ground: 1024, flakes: 650 },
  low: { grass: 900, shadow: 1024, ground: 1024, flakes: 350 },
}

function Ready() {
  useEffect(() => { game().set({ ready: true }) }, [])
  return null
}

export function GameCanvas() {
  const paused = useGame((s) => s.phase === 'paused')
  const quality = useGame((s) => s.quality)
  const q = PRESET[quality]
  return (
    <Canvas
      shadows="percentage"
      camera={{ fov: 32, near: 0.5, far: 180, position: [30, 34, 30] }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 0.95 }}
      aria-label="Game world"
    >
      <Suspense fallback={null}>
        <Lights shadowSize={q.shadow} />
        <Tabletop />
        <Island textureSize={q.ground} />
        <Decor dense={quality !== 'low'} />
        <Grass count={q.grass} />
        <CheatFX />
        <ChaosFX />
        <Secrets />
        <Snowland flakes={q.flakes} />
        <Physics timeStep={1 / 60} paused={paused} gravity={[0, -18, 0]}>
          <ChaosGravity />
          <StaticColliders />
          <Characters />
          <Props />
        </Physics>
        <Carrots />
        <PowerFX />
        <Particles />
        <CameraRig />
        <ScreenOverlay />
        <Ready />
      </Suspense>
      <QualityGovernor />
      {quality === 'high' && <PostFX />}
    </Canvas>
  )
}
