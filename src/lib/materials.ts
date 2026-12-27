import * as THREE from 'three'

/** Shared by everything that moves in the breeze or parts around characters. */
export const wind = {
  uTime: { value: 0 },
  uPushA: { value: new THREE.Vector3() },
  uPushB: { value: new THREE.Vector3() },
}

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
  }
  mat.customProgramCacheKey = () => 'scenery'
  return mat
}

/** Instanced grass: waves, and leans away from the bunny and the wolf. */
export function grassMaterial() {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide, vertexColors: true })
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, wind)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; uniform vec3 uPushA; uniform vec3 uPushB;
        vec2 shove(vec2 p, vec3 c) {
          vec2 d = p - c.xy; float l = length(d) + 0.001;
          return d / l * smoothstep(c.z, c.z * 0.25, l);
        }`)
      // Lit like the ground underneath, so tufts blend instead of speckling.
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <project_vertex>', `
        vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
        vec2 root = instanceMatrix[3].xz;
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
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>',
      'vec3 normal = normalize(vNormal);\n vec3 nonPerturbedNormal = normal;')
  }
  mat.customProgramCacheKey = () => 'grass'
  return mat
}
