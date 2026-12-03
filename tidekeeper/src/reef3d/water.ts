/**
 * The sea itself: the colour behind everything, the surface seen from below (with the
 * bright window of sky straight up) and from above, shafts of sunlight, and the slow
 * drifting specks that make water read as water.
 */
import * as THREE from "three";
import { CLOUDS, NOISE, WATER_COLOR, WORLD_UNIFORMS } from "./glsl.ts";
import { SURFACE_Y, U } from "./materials.ts";
import { rng, range } from "./motion.ts";

const TONE = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/** A sphere that always surrounds the camera, showing the colour of the water or sky. */
export function makeBackdrop() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      ${WORLD_UNIFORMS}
      ${NOISE}
      ${WATER_COLOR}
      ${CLOUDS}
      varying vec3 vDir;
      void main() {
        vec3 V = normalize(vDir);
        vec3 sky = tkClouds(V, tkSky(V)) + tkStars(V);
        gl_FragColor = vec4(mix(sky, tkUnderwater(V), uUnder), 1.0);
        ${TONE}
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(80, 48, 24), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.onBeforeRender = (_r, _s, camera) => mesh.position.copy(camera.position);
  return mesh;
}

/**
 * The surface. From below: total internal reflection outside a cone of about 49
 * degrees, and inside it the bright, rippling window of sky (Snell's window). From
 * above: turquoise water over sand, reflecting the sky, with the low sun glittering.
 */
export function makeSurface() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U },
    side: THREE.DoubleSide,
    // from above, clear enough near the camera to see the reef underneath
    transparent: true,
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${WORLD_UNIFORMS}
      ${NOISE}
      ${WATER_COLOR}
      ${CLOUDS}
      varying vec3 vW;
      vec2 waveGrad(vec2 p, float t, float swell) {
        vec2 g = vec2(0.0);
        // a few long swells plus wind chop, as analytic gradients
        vec4 dirs[4];
        dirs[0] = vec4(0.94, 0.34, 0.45, 0.55);
        dirs[1] = vec4(-0.42, 0.91, 0.9, 0.9);
        dirs[2] = vec4(0.61, -0.79, 1.7, 1.3);
        dirs[3] = vec4(-0.85, -0.53, 2.9, 1.9);
        for (int i = 0; i < 4; i++) {
          vec2 d = dirs[i].xy; float k = dirs[i].z; float w = dirs[i].w;
          float a = (i < 2 ? swell : 1.0) * 0.09 / k;
          g += d * k * a * cos(dot(d, p) * k - t * w);
        }
        // wind chop: broad from above, fine and gentle from below
        float f = mix(4.5, 1.6, swell);
        float e = 0.35 / f * 1.6;
        float n0 = tkNoise(vec3(p * f, t * 0.35));
        g += vec2(tkNoise(vec3((p + vec2(e, 0.0)) * f, t * 0.35)) - n0, tkNoise(vec3((p + vec2(0.0, e)) * f, t * 0.35)) - n0) * mix(0.18, 0.5, swell);
        return g;
      }
      void main() {
        vec3 V = normalize(vW - cameraPosition);
        float dist = length(vW - cameraPosition);
        bool below = cameraPosition.y < uSurfaceY;
        vec2 g = waveGrad(vW.xz, uTime, below ? 0.15 : 1.0);
        vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 col;
        float alpha = 1.0;
        if (below) {
          // from below. Inside a cone of about 49 degrees the whole sky is squeezed into
          // a bright rippling circle (Snell's window); outside it the surface is a mirror
          // of the dim water underneath.
          vec3 Nb = normalize(vec3(-g.x * 0.35, 1.0, -g.y * 0.35));
          float c = dot(V, Nb);
          float window = smoothstep(0.645, 0.675, c);
          vec3 T = refract(V, -Nb, 1.33);
          vec3 sky = tkSky(normalize(T + vec3(0.0, 1e-3, 0.0))) * 1.05;
          sky += vec3(1.0, 0.93, 0.8) * pow(max(dot(normalize(T + 1e-4), normalize(uSunDir)), 0.0), 160.0) * 6.0 * (1.0 - uNight);
          float ripple = tkNoise(vec3(vW.xz * 2.2 + g * 3.0, uTime * 0.6));
          // the waves focus light into a bright moving net across the window
          float net = smoothstep(0.55, 0.95, 1.0 - abs(tkNoise(vec3(vW.xz * 1.3 + g * 2.0, uTime * 0.45)) * 2.0 - 1.0));
          sky *= 0.62 + 0.3 * ripple + 0.55 * net;
          vec3 mirror = mix(uWaterDown, uWaterSide, 0.35) * (0.85 + 0.35 * ripple);
          col = mix(mirror, sky, window);
          col += uWaterUp * 0.6 * smoothstep(0.025, 0.0, abs(c - 0.66)) * (1.0 - uNight * 0.7);
          float f = 1.0 - exp(-uFogDensity * 0.8 * dist);
          col = mix(col, tkUnderwater(V), f);
        } else {
          float cosi = max(dot(-V, N), 0.0);
          float fres = 0.02 + 0.98 * pow(1.0 - cosi, 5.0);
          vec3 R = reflect(V, N);
          R.y = abs(R.y);
          vec3 refl = tkClouds(R, tkSky(R));
          // the bay is clear over the sand and the reef; past them, open blue water
          float open = smoothstep(40.0, 54.0, max(abs(vW.x), abs(vW.z)));
          vec3 body = mix(vec3(0.03, 0.42, 0.45), vec3(0.0, 0.12, 0.24), max(open, smoothstep(30.0, 110.0, dist)));
          alpha = mix(0.08 + 0.92 * fres, 1.0, max(open, smoothstep(26.0, 60.0, dist)));
          col = mix(body, refl, fres / max(alpha, 1e-3));
          col = mix(col, body, (1.0 - fres) * 0.5);
          // glitter where the waves catch the sun
          float glint = pow(max(dot(R, uSkySun), 0.0), 260.0);
          col += vec3(1.0, 0.76, 0.46) * glint * 5.0 * (1.0 - uNight);
          alpha = max(alpha, clamp(glint, 0.0, 1.0));
          float far = 1.0 - exp(-0.006 * dist);
          col = mix(col, tkSky(normalize(vec3(V.x, 0.02, V.z))), far);
          alpha = mix(alpha, 1.0, far);
        }
        gl_FragColor = vec4(col, alpha);
        ${TONE}
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), mat);
  mesh.position.y = SURFACE_Y;
  mesh.frustumCulled = false;
  return mesh;
}

/** Sunlight falling through the water in soft, slowly moving shafts. */
export function makeShafts(count = 22, seed = 3) {
  const r = rng(seed);
  const geo = new THREE.PlaneGeometry(1, 1, 1, 8).translate(0, -0.5, 0);
  const seeds = new Float32Array(count);
  const mesh = new THREE.InstancedMesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms: { ...U },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute float aSeed;
        varying vec2 vUv;
        varying float vSeed;
        varying vec3 vW;
        varying float vFace;
        uniform vec3 uSunDir;
        void main() {
          vUv = uv;
          vSeed = aSeed;
          // turn each shaft to face the camera around the vertical, then lean it with the sun
          vec3 base = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          float w = length(instanceMatrix[0].xyz);
          float h = length(instanceMatrix[1].xyz);
          vec3 toCam = cameraPosition - base; toCam.y = 0.0;
          vec3 side = normalize(vec3(toCam.z, 0.0, -toCam.x) + 1e-5);
          vec3 lean = normalize(vec3(-uSunDir.x, -uSunDir.y, -uSunDir.z));
          vec3 p = base + side * position.x * w - lean * position.y * h;
          vW = p;
          vFace = abs(dot(normalize(toCam + 1e-5), normalize(cameraPosition - p + 1e-5)));
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${WORLD_UNIFORMS}
        ${NOISE}
        varying vec2 vUv;
        varying float vSeed;
        varying vec3 vW;
        varying float vFace;
        void main() {
          float x = vUv.x;
          float stripes = tkNoise(vec3(x * 5.0 + vSeed * 13.0, uTime * 0.12 + vSeed, 0.0));
          stripes = smoothstep(0.35, 0.85, stripes);
          float edge = smoothstep(0.0, 0.3, x) * smoothstep(1.0, 0.7, x);
          float fall = pow(vUv.y, 1.6) * smoothstep(1.0, 0.8, vUv.y); // bright just under the surface, no hard top
          float d = distance(vW, cameraPosition);
          float near = smoothstep(1.5, 5.0, d);               // no flat cards right in front of the lens
          float far = exp(-uFogDensity * 0.7 * d);
          float a = stripes * edge * fall * near * far * (0.5 + 0.5 * sin(uTime * 0.21 + vSeed * 6.0));
          gl_FragColor = vec4(uWaterUp * a * 0.42 * (1.0 - uNight) * uUnder, 1.0);
        }`,
    }),
    count,
  );
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const ang = r() * Math.PI * 2, rad = range(r, 2, 22);
    const width = range(r, 1.2, 3.6), height = range(r, 9, 13);
    m.makeScale(width, height, 1).setPosition(Math.cos(ang) * rad, SURFACE_Y + 0.2, Math.sin(ang) * rad - 3);
    mesh.setMatrixAt(i, m);
    seeds[i] = r();
  }
  geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

/** Marine snow: tiny specks drifting down, always filling the space around the camera. */
export function makeSnow(count = 1400, seed = 11) {
  const r = rng(seed);
  const pos = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = r() * 18;
    pos[i * 3 + 1] = r() * 10;
    pos[i * 3 + 2] = r() * 18;
    seeds[i] = r();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, uScale: { value: 1 } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      ${WORLD_UNIFORMS}
      uniform float uScale;
      attribute float aSeed;
      varying float vA;
      void main() {
        vec3 box = vec3(18.0, 10.0, 18.0);
        vec3 p = position + vec3(sin(uTime * 0.13 + aSeed * 40.0) * 0.25, -uTime * (0.025 + aSeed * 0.03), cos(uTime * 0.11 + aSeed * 30.0) * 0.25);
        p = cameraPosition + mod(p - cameraPosition + box * 0.5, box) - box * 0.5;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float d = -mv.z;
        vA = smoothstep(0.3, 1.2, d) * exp(-d * 0.16) * step(p.y, uSurfaceY) * uUnder;
        gl_PointSize = uScale * (0.9 + aSeed * 1.6) * 22.0 / max(d, 0.3);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${WORLD_UNIFORMS}
      varying float vA;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float a = smoothstep(0.5, 0.0, length(c)) * vA;
        vec3 col = mix(vec3(0.85, 0.95, 0.9), vec3(0.4, 0.55, 0.7), uNight);
        gl_FragColor = vec4(col, a * 0.55);
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 6;
  return pts;
}
