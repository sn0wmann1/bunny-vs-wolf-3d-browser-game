import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const vert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`

/** Depth-only ambient occlusion on a spiral of samples, at half resolution. */
const aoFrag = `
  #include <packing>
  uniform highp sampler2D tDepth; uniform mat4 uProj; uniform mat4 uInv; uniform vec2 uPx;
  varying vec2 vUv;
  vec3 at(vec2 uv){
    vec4 p = uInv * vec4(vec3(uv, texture2D(tDepth, uv).x) * 2.0 - 1.0, 1.0);
    return p.xyz / p.w;
  }
  void main(){
    float raw = texture2D(tDepth, vUv).x;
    if (raw >= 0.9999) { gl_FragColor = vec4(1.0); return; }
    vec3 p = at(vUv);
    // Pick the flatter neighbour on each axis to keep silhouettes clean.
    vec3 r = at(vUv + vec2(uPx.x, 0.0)) - p, l = p - at(vUv - vec2(uPx.x, 0.0));
    vec3 u = at(vUv + vec2(0.0, uPx.y)) - p, d = p - at(vUv - vec2(0.0, uPx.y));
    vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
    float R = 0.95;
    float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831;
    float occ = 0.0;
    for (int i = 0; i < 12; i++) {
      float k = (float(i) + 0.5) / 12.0;
      float a = spin + float(i) * 2.39996;
      vec2 off = vec2(cos(a), sin(a)) * sqrt(k) * R * vec2(uProj[0][0], uProj[1][1]) * 0.5 / -p.z;
      vec3 q = at(vUv + off) - p;
      float dist = length(q);
      occ += max(0.0, dot(q / (dist + 1e-4), n) - 0.12) * smoothstep(R * 1.6, R * 0.3, dist);
    }
    gl_FragColor = vec4(vec3(clamp(1.0 - occ / 12.0 * 2.3, 0.0, 1.0)), 1.0);
  }`

/** Blurs AO, applies tilt-shift focus, vignette, tone mapping and sRGB. */
const mixFrag = `
  uniform sampler2D tColor; uniform sampler2D tAO; uniform vec2 uPx; uniform float uFocus;
  varying vec2 vUv;
  #include <common>
  void main(){
    float ao = 0.0;
    for (int x = -1; x <= 2; x++) for (int y = -1; y <= 2; y++)
      ao += texture2D(tAO, vUv + (vec2(float(x), float(y)) - 0.5) * uPx * 2.0).r;
    ao /= 16.0;
    float blur = smoothstep(0.24, 0.62, abs(vUv.y - uFocus)) * 5.5;
    vec3 c = texture2D(tColor, vUv).rgb;
    if (blur > 0.15) {
      float w = 1.0;
      for (int i = 0; i < 16; i++) {
        float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 16.0) * blur;
        c += min(texture2D(tColor, vUv + vec2(cos(a), sin(a)) * r * uPx * 1.6).rgb, vec3(4.0)); w += 1.0;
      }
      c /= w;
    }
    c *= mix(vec3(0.42, 0.36, 0.5), vec3(1.0), ao);
    vec2 q = vUv - 0.5;
    c *= 1.0 - dot(q, q) * 0.55;
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

export function PostFX() {
  const { gl, scene, camera, size } = useThree()
  const dpr = useThree((s) => s.viewport.dpr)

  const fx = useMemo(() => {
    const color = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
    color.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType)
    const ao = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false })
    const aoMat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: aoFrag, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { tDepth: { value: color.depthTexture }, uProj: { value: new THREE.Matrix4() }, uInv: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() } },
    })
    const mixMat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: mixFrag, depthTest: false, depthWrite: false,
      uniforms: { tColor: { value: color.texture }, tAO: { value: ao.texture }, uPx: { value: new THREE.Vector2() }, uFocus: { value: 0.5 } },
    })
    return { color, ao, aoMat, mixMat, aoQuad: new FullScreenQuad(aoMat), mixQuad: new FullScreenQuad(mixMat) }
  }, [])

  useEffect(() => {
    const w = Math.max(1, Math.floor(size.width * dpr))
    const h = Math.max(1, Math.floor(size.height * dpr))
    fx.color.setSize(w, h)
    fx.ao.setSize(Math.ceil(w / 2), Math.ceil(h / 2))
    fx.aoMat.uniforms.uPx.value.set(1 / w, 1 / h)
    fx.mixMat.uniforms.uPx.value.set(1 / w, 1 / h)
  }, [fx, size, dpr])

  useEffect(() => () => {
    fx.color.depthTexture?.dispose()
    fx.color.dispose()
    fx.ao.dispose()
    fx.aoMat.dispose()
    fx.mixMat.dispose()
    fx.aoQuad.dispose()
    fx.mixQuad.dispose()
  }, [fx])

  // Priority 1 takes over rendering from React Three Fiber.
  useFrame(() => {
    gl.setRenderTarget(fx.color)
    gl.render(scene, camera)
    fx.aoMat.uniforms.uProj.value.copy(camera.projectionMatrix)
    fx.aoMat.uniforms.uInv.value.copy(camera.projectionMatrixInverse)
    gl.setRenderTarget(fx.ao)
    fx.aoQuad.render(gl)
    gl.setRenderTarget(null)
    fx.mixQuad.render(gl)
  }, 1)
  return null
}
