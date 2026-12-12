/**
 * GLSL shared by every reef material: noise, the colour of the water in any
 * direction, and the moving caustic light on everything that faces the sun.
 */

export const NOISE = /* glsl */ `
float tkHash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float tkNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(tkHash13(i), tkHash13(i + vec3(1, 0, 0)), u.x), mix(tkHash13(i + vec3(0, 1, 0)), tkHash13(i + vec3(1, 1, 0)), u.x), u.y),
    mix(mix(tkHash13(i + vec3(0, 0, 1)), tkHash13(i + vec3(1, 0, 1)), u.x), mix(tkHash13(i + vec3(0, 1, 1)), tkHash13(i + vec3(1, 1, 1)), u.x), u.y),
    u.z);
}
float tkFbm(vec3 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * tkNoise(p); p = p * 2.03 + 11.7; a *= 0.5; }
  return s;
}
`;

/** Uniforms every patched material reads. Declared once per shader. */
export const WORLD_UNIFORMS = /* glsl */ `
uniform float uTime;
uniform float uUnder;     // 1 when the camera is below the surface
uniform float uNight;     // 0 day, 1 night
uniform float uSurfaceY;
uniform float uFogDensity;
uniform vec3 uSunDir;
uniform vec3 uSkySun;
uniform vec4 uTouch;
uniform vec3 uWaterUp;
uniform vec3 uWaterSide;
uniform vec3 uWaterDown;
uniform vec3 uAirHorizon;
uniform vec3 uAirZenith;
uniform sampler2D uCaustics;
uniform float uCausticStrength;
uniform float uGraze;     // 0 algae everywhere, 1 grazers back and the rock clean
`;

/**
 * Algae on hard surfaces facing up. Where grazing fish are missing, a shaggy olive turf
 * takes the tops of the rock and rubble (and smothers the pink coralline that young
 * corals settle on); as they come back, it's grazed down.
 */
export const ALGAE = /* glsl */ `
vec3 tkAlgae(vec3 col, vec3 p, vec3 n) {
  float up = smoothstep(0.1, 0.7, n.y);
  float shag = 0.45 + 0.55 * smoothstep(0.3, 0.7, tkNoise(p * 3.0 + 7.0));
  float a = (1.0 - uGraze) * up * shag;
  vec3 turf = mix(vec3(0.27, 0.29, 0.09), vec3(0.47, 0.42, 0.15), tkNoise(p * 24.0));
  return mix(col, turf, clamp(a, 0.0, 1.0) * 0.92);
}
`;

/**
 * The colour of open water seen in direction V (from below the surface), or of the sky
 * (from above). Used by the background dome and by every material's fog, so distant
 * things dissolve into exactly the colour behind them.
 */
export const WATER_COLOR = /* glsl */ `
vec3 tkUnderwater(vec3 V) {
  float up = V.y;
  vec3 c = mix(uWaterSide, uWaterUp, smoothstep(0.0, 0.9, up));
  c = mix(c, uWaterDown, smoothstep(0.0, -0.75, up));
  // a little brighter toward the sun
  float sun = max(dot(V, normalize(uSunDir)), 0.0);
  c += uWaterUp * 0.35 * pow(sun, 6.0) * (1.0 - uNight);
  // deeper camera, darker water
  float depth = clamp((uSurfaceY - cameraPosition.y) / 14.0, 0.0, 1.0);
  return c * mix(1.0, 0.72, depth);
}
vec3 tkSky(vec3 V) {
  float up = max(V.y, 0.0);
  // warm at the horizon, a pale clear blue a little above it, deeper blue overhead
  vec3 mid = mix(uAirZenith, vec3(0.62, 0.8, 0.93), 0.5 * (1.0 - uNight));
  vec3 c = mix(uAirHorizon, mid, smoothstep(0.0, 0.2, up));
  c = mix(c, uAirZenith, smoothstep(0.12, 0.85, up));
  float sun = max(dot(V, uSkySun), 0.0);
  c += vec3(1.0, 0.62, 0.28) * (pow(sun, 14.0) * 0.4 + pow(sun, 160.0) * 3.0) * (1.0 - uNight);
  // the moon, and a faint halo round it
  c += vec3(0.75, 0.82, 1.0) * (smoothstep(0.9993, 0.9996, sun) * 2.2 + pow(sun, 40.0) * 0.12) * uNight;
  return c;
}
vec3 tkViewColor(vec3 V) {
  return mix(tkSky(V), tkUnderwater(V), uUnder);
}
`;

/**
 * Caustics: two copies of one tiling light network drift past each other; taking the
 * smaller of the two gives the thin, moving lines sunlight makes through waves. Red
 * and blue are sampled a hair apart, which gives the faint rainbow edge real ones have.
 */
export const CAUSTICS = /* glsl */ `
vec3 tkCaustic(vec3 wp) {
  vec2 p = wp.xz / 3.2;
  float t = uTime;
  vec2 warp = vec2(tkNoise(vec3(p * 0.7, t * 0.11)), tkNoise(vec3(p * 0.7 + 7.3, t * 0.11))) - 0.5;
  vec2 a = p + warp * 0.22 + vec2(0.021, 0.013) * t;
  vec2 b = mat2(0.8, -0.6, 0.6, 0.8) * p * 1.23 - warp * 0.18 + vec2(-0.017, 0.019) * t;
  vec2 d = vec2(0.006, 0.004);
  float r = min(texture2D(uCaustics, a + d).r, texture2D(uCaustics, b + d).r);
  float g = min(texture2D(uCaustics, a).r, texture2D(uCaustics, b).r);
  float bl = min(texture2D(uCaustics, a - d).r, texture2D(uCaustics, b - d).r);
  return vec3(r, g, bl);
}
`;

/**
 * Bump from any height pattern, using screen-space derivatives (no extra noise
 * samples). World-space position and normal in, world-space normal out. `scale` is the
 * pattern's height in metres.
 */
export const BUMP = /* glsl */ `
vec3 tkBump(vec3 pos, vec3 nrm, float h, float scale) {
  vec3 sx = dFdx(pos), sy = dFdy(pos);
  vec3 r1 = cross(sy, nrm), r2 = cross(nrm, sx);
  float det = dot(sx, r1);
  vec3 grad = sign(det) * (dFdx(h) * scale * r1 + dFdy(h) * scale * r2);
  return normalize(abs(det) * nrm - grad);
}
/** Turn a world-space normal into the view-space normal three.js lights with. */
vec3 tkToView(vec3 n) { return normalize((viewMatrix * vec4(n, 0.0)).xyz); }
`;

/**
 * Trade-wind clouds: low, flat-bottomed and warm where the low sun catches them. Only the
 * sky dome and the water's reflection of it use this; fog uses the plain sky.
 */
export const CLOUDS = /* glsl */ `
vec3 tkClouds(vec3 V, vec3 c) {
  if (V.y <= 0.0) return c;
  vec2 uv = V.xz / (V.y + 0.1) * vec2(0.45, 1.1);
  float n = tkFbm(vec3(uv * 0.8 + vec2(uTime * 0.003, 0.0), 3.0));
  float cover = smoothstep(0.5, 0.74, n) * smoothstep(0.015, 0.09, V.y) * (1.0 - smoothstep(0.35, 0.8, V.y));
  float lit = pow(max(dot(normalize(V), uSkySun), 0.0), 2.0);
  float base = smoothstep(0.5, 0.62, n);
  vec3 cc = mix(vec3(0.7, 0.68, 0.76), vec3(1.0, 0.86, 0.68), 0.35 + 0.65 * lit * base);
  cc = mix(cc, vec3(0.06, 0.08, 0.13), uNight * 0.92);
  return mix(c, cc, cover * 0.8);
}
vec3 tkStars(vec3 V) {
  vec3 q = floor(V * 260.0);
  float h = fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  return vec3(0.85, 0.9, 1.0) * step(0.9975, h) * smoothstep(0.05, 0.3, V.y) * uNight * (0.5 + 0.5 * sin(uTime * 2.0 + h * 90.0));
}
`;
