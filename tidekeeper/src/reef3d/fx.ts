/**
 * Small moments: the burst of bubbles that streams past the lens as the camera breaks
 * through the surface, and the blue-green sparks of plankton where a finger touches the
 * water at night. Both are closed-form points: a uniform says when, the shader does the rest.
 */
import * as THREE from "three";
import { WORLD_UNIFORMS } from "./glsl.ts";
import { U } from "./materials.ts";
import { rng, range } from "./motion.ts";

/** Bubbles in front of the lens, rising and spreading for a couple of seconds after `splash()`. */
export function makeBubbles(count = 140) {
  const r = rng(404);
  const off = new Float32Array(count * 3), seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    // a loose cone in front of the camera (view space: −z ahead), mostly below the eye
    const z = range(r, 0.3, 2.4), spread = 0.2 + z * 0.5;
    off.set([range(r, -1, 1) * spread, range(r, -1.6, 0.2) * spread, -z], i * 3);
    seed[i] = r();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(off, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const at = { value: -100 };
  const viewH = { value: 800 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, uSplash: at, uViewH: viewH },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      ${WORLD_UNIFORMS}
      uniform float uSplash;
      uniform float uViewH;
      attribute float aSeed;
      varying float vA;
      void main() {
        float age = uTime - uSplash - aSeed * 0.3;
        vec3 p = position;
        // small bubbles rise slowly and wobble, big ones race up
        float diam = 0.003 + pow(aSeed, 2.0) * 0.03;
        p.y += age * (0.4 + diam * 40.0) + age * age * 0.3;
        p.x += sin(age * (6.0 + aSeed * 5.0) + aSeed * 30.0) * 0.02 * age;
        vA = step(0.0, age) * (1.0 - smoothstep(0.9, 2.2, age)) * uUnder;
        // true size: diameter in metres through the lens, in pixels
        gl_PointSize = clamp(diam * projectionMatrix[1][1] * 0.5 * uViewH / max(-p.z, 0.3), 1.5, 110.0);
        gl_Position = projectionMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        // a thin bright rim with a highlight, clear inside
        float rim = smoothstep(0.62, 0.92, d) * (1.0 - smoothstep(0.92, 1.0, d));
        float hi = smoothstep(0.3, 0.0, length(gl_PointCoord - vec2(0.36, 0.34)));
        float a = (rim * 0.7 + hi * 0.8) * vA;
        gl_FragColor = vec4(vec3(0.9, 0.98, 1.0), a);
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 9;
  pts.name = "bubbles";
  const buf = new THREE.Vector2();
  pts.onBeforeRender = (renderer) => {
    viewH.value = renderer.getDrawingBufferSize(buf).y;
  };
  return {
    pts,
    /** set off a burst now */
    splash(t: number) {
      at.value = t;
    },
  };
}

const SPARK_SLOTS = 8;

/** Plankton that flash where the water is touched; only at night. */
export function makeSparks(perTouch = 60) {
  const r = rng(515);
  const count = SPARK_SLOTS * perTouch;
  const off = new Float32Array(count * 3), seed = new Float32Array(count), slot = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const z = r() * 2 - 1, a = r() * Math.PI * 2, k = Math.sqrt(1 - z * z), rad = Math.cbrt(r()) * 0.9;
    off.set([Math.cos(a) * k * rad, z * rad * 0.7, Math.sin(a) * k * rad], i * 3);
    seed[i] = r();
    slot[i] = Math.floor(i / perTouch);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(off, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  geo.setAttribute("aSlot", new THREE.BufferAttribute(slot, 1));
  const touches = Array.from({ length: SPARK_SLOTS }, () => new THREE.Vector4(0, -100, 0, -100));
  let next = 0;
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, uSparks: { value: touches } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      ${WORLD_UNIFORMS}
      uniform vec4 uSparks[${SPARK_SLOTS}];
      attribute float aSeed;
      attribute float aSlot;
      varying float vA;
      void main() {
        vec4 s = uSparks[int(aSlot + 0.5)];
        float age = uTime - s.w - aSeed * 0.25;
        // a ring of light spreading out from the touch, each speck flaring then fading
        vec3 p = s.xyz + position * (0.35 + age * 0.45);
        p.y += age * 0.04;
        float flash = smoothstep(0.0, 0.08, age) * exp(-age * (0.9 + aSeed));
        flash *= 0.6 + 0.4 * sin(age * 18.0 + aSeed * 50.0);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float d = -mv.z;
        vA = max(flash, 0.0) * step(0.0, age) * uNight * uUnder * smoothstep(0.2, 0.6, d);
        gl_PointSize = (1.4 + aSeed * 2.6) * 26.0 / max(d, 0.2);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vA;
        gl_FragColor = vec4(vec3(0.3, 0.95, 1.0) * a * 1.6, a);
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 8;
  pts.name = "sparks";
  return {
    pts,
    spark(p: THREE.Vector3, t: number) {
      touches[next].set(p.x, p.y, p.z, t);
      next = (next + 1) % SPARK_SLOTS;
    },
  };
}
