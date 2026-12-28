import * as THREE from 'three'

/** Shared by everything that moves in the breeze or parts around characters. */
export const wind = {
  uTime: { value: 0 },
  uPushA: { value: new THREE.Vector3() },
  uPushB: { value: new THREE.Vector3() },
  /** How far the island reaches, where 1 is its first size. */
  uReach: { value: 1 },
}

/** The secret winter map: `uSnow` is how far the snow front has spread, in metres. */
export const snow = { uSnow: { value: 0 }, mood: 0 }

export const SNOW_GLSL = `
  uniform float uSnow;
  float snowNoise(vec2 p) { return sin(p.x * 1.7 + sin(p.y * 1.3) * 1.4) * sin(p.y * 1.9 + sin(p.x * 1.1)) * 0.5 + 0.5; }
  float snowAt(vec2 p) { return smoothstep(0.0, 2.5, uSnow - length(p) - snowNoise(p) * 1.5); }`

/**
 * Lets a standard material be snowed on. `body` is GLSL that edits
 * `diffuseColor.rgb`, given `cover` (0-1), `up` (normal y) and `vSnowP` (world).
 */
export function snowable(s: THREE.WebGLProgramParametersWithUniforms, body: string) {
  s.uniforms.uSnow = snow.uSnow
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vSnowP; varying vec3 vSnowN;')
    .replace('#include <project_vertex>', `#include <project_vertex>
      vSnowP = (modelMatrix * vec4(transformed, 1.0)).xyz;
      vSnowN = mat3(modelMatrix) * objectNormal;`)
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vSnowP; varying vec3 vSnowN;${SNOW_GLSL}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      float cover = snowAt(vSnowP.xz);
      if (cover > 0.0) { float up = normalize(vSnowN).y; ${body} }`)
}

/** A standard material plus snow, for surfaces with no other shader changes. */
export function snowyMaterial(key: string, params: THREE.MeshStandardMaterialParameters, body: string) {
  const mat = new THREE.MeshStandardMaterial(params)
  mat.onBeforeCompile = (s) => snowable(s, body)
  mat.customProgramCacheKey = () => `snowy-${key}`
  return mat
}

/** Night falling on the table: 0-1, and seconds left of a borrowed night. */
export const night = { k: 0, left: 0 }

/** Soft clay with a warm fresnel rim, plus a flash uniform for hits. */
export function characterMaterial() {
  const uniforms = { uFlash: { value: 0 }, uFlashColor: { value: new THREE.Color('#ffffff') } }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 })
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFlash;\nuniform vec3 uFlashColor;')
      .replace('#include <opaque_fragment>', `
        float rim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
        outgoingLight += diffuseColor.rgb * rim * vec3(0.75, 0.68, 0.55) * 0.55;
        outgoingLight = mix(outgoingLight, uFlashColor, uFlash);
        #include <opaque_fragment>`)
  }
  mat.customProgramCacheKey = () => 'character'
  return { mat, uniforms }
}

/** Vertex-coloured scenery whose `aSway` attribute bends in the wind. */
export function sceneryMaterial(params: THREE.MeshStandardMaterialParameters = {}) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...params })
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = wind.uTime
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSway;\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float w = uTime * 1.3 + position.x * 0.45 + position.z * 0.35;
        transformed.x += aSway * (sin(w) * 0.07 + sin(w * 2.7) * 0.02);
        transformed.z += aSway * cos(w * 0.8) * 0.05;`)
    // Snow settles on whatever faces the sky; everything else just cools down.
    snowable(s, `
      float cap = smoothstep(0.12, 0.42, up + (snowNoise(vSnowP.xz * 3.0 + vSnowP.y * 2.0) - 0.5) * 0.3);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.9, 1.08) + 0.03, cover * 0.7);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.92, 0.98), cap * cover * 0.94);`)
  }
  mat.customProgramCacheKey = () => 'scenery'
  return mat
}

/** Instanced grass: waves, and leans away from the bunny and the wolf. */
export function grassMaterial() {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide, vertexColors: true })
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, wind, { uSnow: snow.uSnow })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; uniform vec3 uPushA; uniform vec3 uPushB; uniform float uReach; attribute float aReach; varying float vCover; ${SNOW_GLSL}
        vec2 shove(vec2 p, vec3 c) {
          vec2 d = p - c.xy; float l = length(d) + 0.001;
          return d / l * smoothstep(c.z, c.z * 0.25, l);
        }`)
      // Lit like the ground underneath, so tufts blend instead of speckling.
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <project_vertex>', `
        // Tufts beyond the edge wait at no size until the island gets there.
        vec4 mvPosition = instanceMatrix * vec4(transformed * smoothstep(aReach + 0.03, aReach + 0.06, uReach), 1.0);
        vec2 root = instanceMatrix[3].xz;
        // Under snow only the tips poke out, pale with frost.
        vCover = snowAt(root);
        mvPosition.y -= vCover * 0.13;
        float bend = position.y * position.y * 6.0;
        float w = uTime * 1.8 + root.x * 0.5 + root.y * 0.4;
        vec2 off = vec2(sin(w), cos(w * 0.8)) * 0.07 * bend;
        vec2 push = shove(root, uPushA) + shove(root, uPushB);
        off += push * 0.34 * bend;
        mvPosition.xz += off;
        mvPosition.y -= length(push) * 0.12 * bend;
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`)
    // Back faces must not flip to a downward normal, or half the blades go black.
    s.fragmentShader = s.fragmentShader
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\n vec3 nonPerturbedNormal = normal;')
      .replace('#include <common>', '#include <common>\nvarying float vCover;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.78, 0.86), vCover * 0.85);')
  }
  mat.customProgramCacheKey = () => 'grass'
  return mat
}
