/**
 * The living-coral surface: tan to golden-brown tissue with the pale growing tips
 * staghorn has, a fine texture of corallites (the cups each polyp sits in), and growth
 * driven per coral from one small uniform array. Polyps stand out a little by day and
 * fully at night; touched, they pull in and the fragment jiggles on its line, then
 * they open again.
 */
import * as THREE from "three";
import { patch } from "../materials.ts";
import { SWAY_GLSL } from "../nursery.ts";

export const MAX_CORALS = 128;

export interface CoralLook {
  base: string;
  tip: string;
  bump?: number;
  roughness?: number;
  pits?: number;
}

export function coralMaterial(look: CoralLook, key: string, opts: { sway?: boolean } = {}) {
  const grow = Array.from({ length: MAX_CORALS / 4 }, () => new THREE.Vector4(1, 1, 1, 1));
  const uniforms = {
    uGrow: { value: grow },
    uBase: { value: new THREE.Color(look.base) },
    uTipC: { value: new THREE.Color(look.tip) },
    uBump: { value: look.bump ?? 1 },
    uPits: { value: look.pits ?? 95 },
    uMine: { value: -1 },
  };
  const mat = patch(new THREE.MeshStandardMaterial({ roughness: look.roughness ?? 0.82, metalness: 0, envMapIntensity: 0.5 }), {
    key: `coral-${key}${opts.sway ? "-sway" : ""}`,
    uniforms,
    vertexHead: /* glsl */ `
      attribute vec3 aBase;
      attribute vec2 aSpan;
      attribute float aTip;
      attribute float aId;
      attribute vec4 aPrev;
      attribute vec3 aCenter;
      uniform vec4 uGrow[${MAX_CORALS / 4}];
      varying float vTip;
      varying float vId;
      ${opts.sway ? `attribute vec4 aSway;\n${SWAY_GLSL}` : ""}`,
    vertex: /* glsl */ `
      int tkId = int(aId + 0.5);
      vec4 tkG4 = uGrow[tkId / 4];
      int tkC = tkId - (tkId / 4) * 4;
      float tkG = tkC == 0 ? tkG4.x : tkC == 1 ? tkG4.y : tkC == 2 ? tkG4.z : tkG4.w;
      float tkS = clamp((tkG - aSpan.x) / max(aSpan.y - aSpan.x, 1e-4), 0.0, 1.0);
      // Each ring slides out along its segment as it grows (keeping most of its girth,
      // so tips stay round); rings not yet started wait just ahead of the ring before.
      vec3 tkRad = transformed - aCenter;
      if (tkS > 0.0) {
        transformed = aBase + (aCenter - aBase) * tkS + tkRad * mix(0.6, 1.0, tkS);
      } else {
        float tkP = clamp((tkG - aPrev.w) / max(aSpan.x - aPrev.w, 1e-4), 0.0, 1.0);
        vec3 tkAx = aBase - aPrev.xyz;
        float tkLen = length(tkAx);
        vec3 tkDir = tkLen > 1e-5 ? tkAx / tkLen : vec3(0.0);
        transformed = aPrev.xyz + tkAx * tkP + tkDir * length(tkRad) * 0.55 * mix(0.6, 1.0, tkP);
      }
      // pale where the coral is growing: the very tips, and anything laid down recently
      float tkFresh = aSpan.y > 0.0 ? 1.0 - smoothstep(0.0, 0.12, tkG - aSpan.y) : 0.0;
      vTip = max(aTip, tkFresh * 0.85) * tkS;
      vId = aId;
      ${opts.sway ? "transformed += tkTreeSway(transformed, aSway);" : ""}
      {
        // a touch: the fragment jiggles on its line, settling over a second or so
        float age = uTime - uTouch.w;
        float near = smoothstep(0.5, 0.1, distance(transformed, uTouch.xyz));
        transformed += vec3(sin(age * 11.0), sin(age * 7.0) * 0.3, cos(age * 9.0)) * 0.012 * exp(-age * 2.4) * near * step(0.0, age);
      }`,
    fragmentHead: /* glsl */ `
      uniform vec3 uBase;
      uniform vec3 uTipC;
      uniform float uBump;
      uniform float uPits;
      uniform float uMine;
      varying float vTip;
      varying float vId;
      // how far the polyps stand out here: a little by day, fully at night, pulled in
      // for a few seconds where touched
      float tkRetract() {
        float age = uTime - uTouch.w;
        return smoothstep(0.55, 0.15, distance(vWPos, uTouch.xyz)) * smoothstep(0.0, 0.15, age) * (1.0 - smoothstep(0.6, 3.2, age));
      }
      float tkPolyps() { return (0.35 + 0.65 * uNight) * (1.0 - tkRetract()); }`,
    color: /* glsl */ `
      float tkNear = smoothstep(4.0, 0.6, distance(vWPos, cameraPosition));
      float tkPit = mix(0.5, tkNoise(vWPos * uPits), 0.4 + 0.6 * tkNear);
      float tkP = tkPolyps();
      diffuseColor.rgb = mix(uBase, uTipC, smoothstep(0.0, 1.0, vTip));
      diffuseColor.rgb *= 0.86 + 0.24 * tkPit;
      // open polyps: a soft pale fringe over the surface; pulled in, the tissue darkens
      diffuseColor.rgb = mix(diffuseColor.rgb, uTipC * 1.05, 0.34 * tkP * smoothstep(0.4, 0.9, tkNoise(vWPos * uPits * 1.7)));
      diffuseColor.rgb *= 1.0 - 0.2 * tkRetract();`,
    fragNormal: /* glsl */ `
      {
        vec3 q = vWPos * uPits;
        float e = 0.4;
        float n0 = tkNoise(q);
        vec3 gr = vec3(tkNoise(q + vec3(e, 0.0, 0.0)) - n0, tkNoise(q + vec3(0.0, e, 0.0)) - n0, tkNoise(q + vec3(0.0, 0.0, e)) - n0);
        float fuzz = tkPolyps();
        float near = smoothstep(4.0, 0.6, distance(vWPos, cameraPosition));
        vec3 wn = normalize(normalize(vWNrm) - gr * 0.9 * uBump * near * (0.6 + 0.4 * fuzz));
        normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
      }`,
  });
  return { mat, uniforms };
}

/** Set one coral's growth (0..1) in a material's uniform array. */
export function setGrowth(uniforms: { uGrow: { value: THREE.Vector4[] } }, id: number, g: number) {
  const v = uniforms.uGrow.value[id >> 2];
  const c = id & 3;
  if (c === 0) v.x = g; else if (c === 1) v.y = g; else if (c === 2) v.z = g; else v.w = g;
}
