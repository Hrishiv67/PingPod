/**
 * The water every material sits in. One set of shared uniforms (time, the sun, the
 * water colours, the caustic texture) and one patch that teaches a standard three.js
 * material three things: moving caustic light, the blue fog of the sea (red light
 * goes first), and an optional hook for its own movement or colour.
 */
import * as THREE from "three";
import { ALGAE, BUMP, CAUSTICS, NOISE, WATER_COLOR, WORLD_UNIFORMS } from "./glsl.ts";
import { rng } from "./motion.ts";

export const SURFACE_Y = 7.2;

export const U = {
  uTime: { value: 0 },
  uUnder: { value: 1 },
  uNight: { value: 0 },
  uSurfaceY: { value: SURFACE_Y },
  uFogDensity: { value: 0.06 },
  uSunDir: { value: new THREE.Vector3(0.42, 1, 0.28).normalize() },
  /** where the sun (or the moon, at night) sits in the sky: low over the bay, late afternoon */
  uSkySun: { value: new THREE.Vector3(-0.55, 0.13, -0.83).normalize() },
  /** the last touch on a coral: point, time */
  uTouch: { value: new THREE.Vector4(0, -100, 0, -100) },
  uWaterUp: { value: new THREE.Color() },
  uWaterSide: { value: new THREE.Color() },
  uWaterDown: { value: new THREE.Color() },
  uAirHorizon: { value: new THREE.Color() },
  uAirZenith: { value: new THREE.Color() },
  uCaustics: { value: null as THREE.Texture | null },
  uCausticStrength: { value: 1.5 },
  /** how well grazed the reef is (0 shaggy algae, 1 clean rock) */
  uGraze: { value: 1 },
};

/** Day: clear Caribbean water, turquoise overhead, blue sideways. Night: moonlit. */
export const THEMES = {
  day: {
    up: "#8ff3f0", side: "#13a5b9", down: "#07597a",
    horizon: "#f6c98f", zenith: "#56a8e0", fog: 0.04, caustics: 1.7,
  },
  night: {
    up: "#2a4f73", side: "#071a2e", down: "#02060d",
    horizon: "#0b1626", zenith: "#05090f", fog: 0.085, caustics: 0.0,
  },
};

const tmp = new THREE.Color();
export function setTheme(night: number) {
  const d = THEMES.day, n = THEMES.night;
  const mix = (a: string, b: string, out: THREE.Color) => out.set(a).lerp(tmp.set(b), night);
  mix(d.up, n.up, U.uWaterUp.value);
  mix(d.side, n.side, U.uWaterSide.value);
  mix(d.down, n.down, U.uWaterDown.value);
  mix(d.horizon, n.horizon, U.uAirHorizon.value);
  mix(d.zenith, n.zenith, U.uAirZenith.value);
  U.uFogDensity.value = THREE.MathUtils.lerp(d.fog, n.fog, night);
  U.uCausticStrength.value = THREE.MathUtils.lerp(d.caustics, n.caustics, night);
  U.uNight.value = night;
}
setTheme(0);

export interface Patch {
  key: string;
  uniforms?: Record<string, { value: unknown }>;
  vertexHead?: string;
  /** runs after begin_vertex; edits `transformed` (object space) */
  vertex?: string;
  /** runs after beginnormal_vertex; edits `objectNormal` */
  normal?: string;
  fragmentHead?: string;
  /** runs after color_fragment; edits `diffuseColor` */
  color?: string;
  /** runs after normal_fragment_maps; edits `normal` (view space) */
  fragNormal?: string;
  /** runs after emissivemap_fragment; edits `totalEmissiveRadiance` */
  emissive?: string;
  /** how much caustic light lands on it (0 for none) */
  caustics?: number;
}

/** Teach a standard material to live in the reef's water. */
export function patch<T extends THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>(mat: T, p: Patch): T {
  const caustics = p.caustics ?? 1;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U, p.uniforms ?? {});
    shader.vertexShader = `
varying vec3 vWPos;
varying vec3 vWNrm;
${WORLD_UNIFORMS}
${NOISE}
${p.vertexHead ?? ""}
${shader.vertexShader}`
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${p.normal ?? ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${p.vertex ?? ""}`)
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
  {
    vec4 tkW = vec4(transformed, 1.0);
    vec4 tkN = vec4(objectNormal, 0.0);
    #ifdef USE_INSTANCING
      tkW = instanceMatrix * tkW;
      tkN = instanceMatrix * tkN;
    #endif
    vWPos = (modelMatrix * tkW).xyz;
    vWNrm = normalize((modelMatrix * tkN).xyz);
  }`,
      );
    shader.fragmentShader = `
varying vec3 vWPos;
varying vec3 vWNrm;
${WORLD_UNIFORMS}
${NOISE}
${WATER_COLOR}
${CAUSTICS}
${BUMP}
${ALGAE}
${p.fragmentHead ?? ""}
${shader.fragmentShader}`
      .replace("#include <color_fragment>", `#include <color_fragment>\n${p.color ?? ""}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${p.fragNormal ?? ""}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${p.emissive ?? ""}`)
      .replace("#include <fog_fragment>", "")
      .replace(
        "#include <opaque_fragment>",
        `{
    float tkBelow = step(vWPos.y, uSurfaceY + 0.02);
    ${caustics > 0 ? `
    float tkFacing = clamp(vWNrm.y * 0.75 + 0.25, 0.0, 1.0);
    float tkShallow = mix(0.55, 1.0, clamp((vWPos.y + 1.0) / 6.0, 0.0, 1.0));
    outgoingLight += diffuseColor.rgb * tkCaustic(vWPos) * uCausticStrength * ${caustics.toFixed(3)} * tkFacing * tkShallow * tkBelow;` : ""}
    float tkDist = distance(vWPos, cameraPosition);
    vec3 tkV = normalize(vWPos - cameraPosition);
    // how much of the way to the eye runs through water: all of it from below; from
    // above, only the part under the surface
    float tkWet = uUnder > 0.5 ? tkDist : tkDist * clamp((uSurfaceY - vWPos.y) / max(cameraPosition.y - vWPos.y, 1e-3), 0.0, 1.0);
    // seen from above, sunlight has also lost its reds on the way down to it
    // (and some is lost going in and coming back out through the surface)
    float tkDown = uUnder > 0.5 ? 0.0 : max(uSurfaceY - vWPos.y, 0.0);
    outgoingLight *= exp(-vec3(0.06, 0.025, 0.025) * (tkWet + tkDown * 1.3)) * mix(1.0, 0.55, step(0.0, tkDown - 1e-3));
    vec3 tkHaze = uUnder > 0.5 ? tkViewColor(tkV) : vec3(0.02, 0.58, 0.64) * (1.0 - 0.8 * uNight);
    // clear Caribbean water: looking down through a few metres of it barely hazes anything
    outgoingLight = mix(outgoingLight, tkHaze, 1.0 - exp(-uFogDensity * tkWet * mix(0.35, 1.0, uUnder)));
    outgoingLight = mix(outgoingLight, tkSky(tkV), 1.0 - exp(-0.0045 * (tkDist - tkWet)));
    // a little extra colour by day: a sunny reef, not a grey one
    float tkL = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
    outgoingLight = max(mix(vec3(tkL), outgoingLight, mix(1.22, 1.0, uNight)), 0.0);
  }
  #include <opaque_fragment>`,
      );
  };
  const key = `tk|${p.key}|${caustics}`;
  mat.customProgramCacheKey = () => key;
  return mat;
}

/**
 * The tiling light network the caustics are made from: the edges between drifting
 * cells, sharpened into thin bright lines and softened a touch.
 */
export function makeCausticTexture(size = 256, cells = 6, seed = 7) {
  const r = rng(seed);
  const pts: number[] = [];
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) pts.push((i + 0.15 + r() * 0.7) / cells, (j + 0.15 + r() * 0.7) / cells);
  const raw = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size, v = (y + 0.5) / size;
      let f1 = 9, f2 = 9;
      const ci = Math.floor(u * cells), cj = Math.floor(v * cells);
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          const ii = ci + di, jj = cj + dj;
          const wi = ((ii % cells) + cells) % cells, wj = ((jj % cells) + cells) % cells;
          const px = pts[(wj * cells + wi) * 2] + (ii - wi) / cells;
          const py = pts[(wj * cells + wi) * 2 + 1] + (jj - wj) / cells;
          const d = Math.hypot(px - u, py - v) * cells;
          if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
        }
      }
      const edge = f2 - f1;
      raw[y * size + x] = Math.exp(-edge * 9) * 1.15 + Math.exp(-edge * 2.2) * 0.12;
    }
  }
  // one soft blur pass, wrapping at the edges so the tile stays seamless
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let s = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const w = dx === 0 && dy === 0 ? 4 : dx === 0 || dy === 0 ? 2 : 1;
        s += w * raw[((y + dy + size) % size) * size + ((x + dx + size) % size)];
      }
      const v = Math.min(255, Math.round((s / 16) * 255));
      const k = (y * size + x) * 4;
      out[k] = out[k + 1] = out[k + 2] = v;
      out[k + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(out, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}
