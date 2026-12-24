import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BLOOM_LOOKS, cloneLook, mixLook } from './bloomLooks';
import { createTableDecor, HERO_ROSE_BOUQUET_Y } from './tableDecor';

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const bump = (a: number, m: number, b: number, x: number) =>
  x < m ? smooth(a, m, x) : 1 - smooth(m, b, x);
const easeOutBack = (t: number) => {
  const c = 1.35;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

const TAU = Math.PI * 2;
const GOLDEN = Math.PI * (3 - Math.sqrt(5)); // 137.508°
const N = 34;
const LOTUS_RINGS = [6, 12, 16];
const RING_TILT = new THREE.Euler(0.38, 0, 0.22);
const Y_UP = new THREE.Vector3(0, 1, 0);

// progress, radius, azimuth, polar angle, target height, fov, sideways framing
const CAM: number[][] = [
  [0.0, 5.3, 0.0, 1.42, 0.36, 38, 0],
  [0.05, 5.0, 0.42, 1.3, 0.42, 38, 0.55],
  [0.105, 4.3, 1.02, 1.08, 0.45, 40, 0.95],
  [0.16, 3.9, 1.62, 0.84, 0.42, 42, 0.95],
  [0.225, 9.2, 2.52, 1.4, 0.55, 52, 0],
  [0.29, 6.4, 3.22, 1.05, 0.35, 45, -0.55],
  [0.345, 4.6, 3.72, 0.55, 0.22, 42, -0.95],
  [0.405, 3.1, 4.15, 0.24, 0.15, 46, -0.35],
  [0.445, 1.15, 4.55, 0.12, 0.02, 68, 0],
  [0.475, 0.42, 5.0, 0.09, -0.4, 94, 0],
  [0.525, 6.2, 5.45, 1.32, 0.6, 48, 0.55],
  [0.6, 5.4, 6.1, 1.14, 0.62, 42, 0.95],
  // Bouquet close-up around the footed crystal urn vase (Section A)
  [0.69, 4.1, 6.52, 1.32, -0.35, 38, 0.48],
  [0.77, 4.9, 6.72, 1.3, -0.58, 39, 0.36],
  // Blueprint front-3/4 elevation framing the 240x100x75cm table & 8 gold oval-back chairs
  [0.86, 11.4, 6.52, 1.24, -1.78, 40, 0.06],
  [0.935, 12.6, 6.38, 1.26, -1.96, 39, 0],
  [1.0, 13.4, 6.283, 1.28, -2.18, 38, 0],
];

const cr = (p0: number, p1: number, p2: number, p3: number, t: number) => {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
};

function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

interface PetalUniforms {
  [key: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uLen: THREE.IUniform<number>;
  uWid: THREE.IUniform<number>;
  uRound: THREE.IUniform<number>;
  uCup: THREE.IUniform<number>;
  uCurl: THREE.IUniform<number>;
  uRoll: THREE.IUniform<number>;
  uRipple: THREE.IUniform<number>;
  uFlutter: THREE.IUniform<number>;
  uColBase: THREE.IUniform<THREE.Color>;
  uColMid: THREE.IUniform<THREE.Color>;
  uColTip: THREE.IUniform<THREE.Color>;
  uGlowCol: THREE.IUniform<THREE.Color>;
  uGlowAmt: THREE.IUniform<number>;
  uVein: THREE.IUniform<number>;
  uRim: THREE.IUniform<number>;
}

const PETAL_VERT = /* glsl */ `
attribute vec4 aDyn;   // x: extra curl, y: cup multiplier, z: phase, w: glow
attribute float aVar;
uniform float uTime, uLen, uWid, uRound, uCup, uCurl, uRoll, uRipple, uFlutter;
varying vec2 vPUv;
varying float vGlow, vVar;

float petalWidth(float v){
  v = clamp(v, 0.0, 1.0);
  float pointed = sin(3.14159265 * pow(v, 0.8));
  float rounded = pow(max(sin(3.14159265 * pow(v, 1.5)), 0.0), 0.55);
  return max(mix(pointed, rounded, uRound), 0.02);
}

vec3 petalPos(vec2 uv){
  float u = uv.x - 0.5;
  float v = uv.y;
  float L = uLen;
  float s = v * L;
  float bend = uCurl + aDyn.x + sin(uTime * 1.6 + aDyn.z * 6.2831 + v * 2.2) * uFlutter;
  float k = bend / L;
  vec3 c = vec3(0.0, s, 0.0);
  vec3 N = vec3(0.0, 0.0, 1.0);
  if (abs(k) > 1e-4) {
    float ks = k * s;
    c = vec3(0.0, sin(ks) / k, (1.0 - cos(ks)) / k);
    N = vec3(0.0, -sin(ks), cos(ks));
  }
  float au = abs(u * 2.0);
  float halfW = petalWidth(v) * uWid * L * 0.5;
  float off = -uCup * aDyn.y * au * au * halfW
            + uRoll * au * au * au * smoothstep(0.35, 1.0, v) * 0.22 * L
            + uRipple * sin(u * 17.0 + v * 8.0 + uTime * 1.9 + aDyn.z * 9.0) * au * au * 0.045 * L;
  return c + vec3(u * 2.0 * halfW, 0.0, 0.0) + N * off;
}`;

const PETAL_FRAG = /* glsl */ `
uniform vec3 uColBase, uColMid, uColTip, uGlowCol;
uniform float uGlowAmt, uVein, uRim;
varying vec2 vPUv;
varying float vGlow, vVar;`;

interface Pose {
  p: THREE.Vector3;
  q: THREE.Quaternion;
  s: number;
  curl: number;
  cup: number;
  glow: number;
}

function createPose(): Pose {
  return {
    p: new THREE.Vector3(),
    q: new THREE.Quaternion(),
    s: 1,
    curl: 0,
    cup: 1,
    glow: 0,
  };
}

function radialHaloTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  if (g) {
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.22, 'rgba(255,255,255,0.35)');
    gr.addColorStop(0.6, 'rgba(255,255,255,0.07)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface BloomEngineCallbacks {
  onProgress: (pct: number, message: string) => void;
  onReady: () => void;
  onError: (message: string) => void;
  getGateY?: () => number;
}

export function mountBloomEngine(
  container: HTMLElement,
  callbacks: BloomEngineCallbacks
): () => void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isSoftwareGl = detectSoftwareGl();
  const lowPower =
    isSoftwareGl || Math.min(screen.width, screen.height) < 820 || (navigator.hardwareConcurrency || 8) <= 4;
  const rand = mulberry32(34);

  callbacks.onProgress(12, 'Preparing soil');

  const canvas = document.createElement('canvas');
  canvas.className = 'bloom-stage';
  canvas.setAttribute('aria-hidden', 'true');
  container.appendChild(canvas);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
  } catch {
    container.removeChild(canvas);
    document.documentElement.classList.add('no-gl');
    callbacks.onError(
      'WebGL could not start in this browser, so the 3D specimen is unavailable. The story still reads below.'
    );
    return () => {
      document.documentElement.classList.remove('no-gl');
    };
  }

  const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(new THREE.Color('#050207'), 0.03);

  const camera = new THREE.PerspectiveCamera(
    38,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.03,
    320
  );

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.28;
  pmrem.dispose();

  const disposables: Array<{ dispose: () => void }> = [envRT];

  // Sky dome with drifting FBM nebula
  const skyU = {
    uTop: { value: new THREE.Color() },
    uBot: { value: new THREE.Color() },
    uGlow: { value: new THREE.Color() },
    uNeb: { value: 0.4 },
    uTime: { value: 0 },
  };
  const skyGeo = new THREE.SphereGeometry(150, 48, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyU,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop, uBot, uGlow;
      uniform float uNeb, uTime;
      varying vec3 vDir;
      float h3(vec3 p){
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float n3(vec3 x){
        vec3 i = floor(x), f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }
      float fbm(vec3 p){
        float s = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++){
          s += a * n3(p);
          p = p * 2.03 + 3.1;
          a *= 0.5;
        }
        return s;
      }
      void main(){
        vec3 d = normalize(vDir);
        vec3 col = mix(uBot, uTop, smoothstep(-0.55, 0.95, d.y));
        float n = fbm(d * 2.2 + vec3(0.0, uTime * 0.015, uTime * 0.01));
        float n2 = fbm(d * 5.0 - vec3(uTime * 0.02));
        col += uGlow * smoothstep(0.42, 0.82, n) * (0.55 + 0.45 * n2) * uNeb;
        col += uGlow * pow(max(0.0, 1.0 - abs(d.y + 0.05) * 2.2), 3.0) * 0.16;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.renderOrder = -10;
  scene.add(sky);
  disposables.push(skyGeo, skyMat);

  // Stars
  const starCount = lowPower ? 1100 : 2000;
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(starCount * 3);
  const starRand = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    const u = rand() * 2 - 1;
    const th = rand() * TAU;
    const rad = 45 + rand() * 55;
    const q = Math.sqrt(1 - u * u);
    starPos.set([Math.cos(th) * q * rad, u * rad, Math.sin(th) * q * rad], i * 3);
    starRand[i] = rand();
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aR', new THREE.BufferAttribute(starRand, 1));
  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOp: { value: 0 }, uPR: { value: dpr } },
    vertexShader: /* glsl */ `
      attribute float aR;
      uniform float uTime, uPR;
      varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (1.0 + aR * aR * 3.2) * uPR;
        vA = (0.35 + 0.65 * aR) * (0.6 + 0.4 * sin(uTime * (0.8 + aR * 3.0) + aR * 40.0));
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOp;
      varying float vA;
      void main(){
        float m = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(vec3(1.0, 0.96, 0.92) * 1.7, m * vA * uOp);
      }`,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  scene.add(stars);
  disposables.push(starGeo, starMat);

  // Petal shader material factory
  const makePetalMaterial = (
    opts: THREE.MeshPhysicalMaterialParameters,
    init?: Partial<Record<string, number | string>>
  ) => {
    const u: PetalUniforms = {
      uTime: { value: 0 },
      uLen: { value: 1 },
      uWid: { value: 0.6 },
      uRound: { value: 1 },
      uCup: { value: 0.6 },
      uCurl: { value: 0 },
      uRoll: { value: 0 },
      uRipple: { value: 0 },
      uFlutter: { value: 0.05 },
      uColBase: { value: new THREE.Color() },
      uColMid: { value: new THREE.Color() },
      uColTip: { value: new THREE.Color() },
      uGlowCol: { value: new THREE.Color() },
      uGlowAmt: { value: 0 },
      uVein: { value: 0.2 },
      uRim: { value: 0.3 },
    };
    if (init) {
      for (const k of Object.keys(init)) {
        const val = init[k];
        if (val === undefined) continue;
        if (typeof val === 'string' && u[k]?.value instanceof THREE.Color) {
          u[k].value.set(val);
        } else if (typeof val === 'number' && u[k]) {
          u[k].value = val;
        }
      }
    }
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.62,
      metalness: 0,
      side: THREE.DoubleSide,
      sheen: 0.42,
      sheenRoughness: 0.68,
      sheenColor: new THREE.Color('#d998a8'),
      clearcoat: 0.06,
      clearcoatRoughness: 0.65,
      ...opts,
    });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\n${PETAL_VERT}`)
        .replace(
          '#include <beginnormal_vertex>',
          `
          vec2 pUv = vec2(position.x + 0.5, position.y);
          vec3 pPos = petalPos(pUv);
          float pe = 0.0025;
          vec3 dU = petalPos(pUv + vec2(pe, 0.0)) - pPos;
          vec3 dV = pUv.y < 1.0 - pe ? petalPos(pUv + vec2(0.0, pe)) - pPos : pPos - petalPos(pUv - vec2(0.0, pe));
          vec3 objectNormal = normalize(cross(dU, dV));
          vPUv = pUv; vGlow = aDyn.w; vVar = aVar;`
        )
        .replace('#include <begin_vertex>', 'vec3 transformed = pPos;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\n${PETAL_FRAG}\nuniform float uTime;`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float pv = clamp(vPUv.y, 0.0, 1.0);
          float pu = clamp(abs(vPUv.x - 0.5) * 2.0, 0.0, 1.0);
          vec3 pcol = mix(uColBase, uColMid, smoothstep(0.0, 0.42, pv));
          pcol = mix(pcol, uColTip, smoothstep(0.38, 1.0, pv + pu * 0.22));
          float vein = 1.0 - smoothstep(0.0, 0.08, abs(fract(pu * 5.0 + 0.5) - 0.5));
          pcol *= 1.0 - vein * uVein * smoothstep(0.04, 0.5, pv) * (1.0 - pv * 0.7);
          pcol *= 0.86 + vVar * 0.28;
          diffuseColor.rgb *= pcol;`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          totalEmissiveRadiance += uGlowCol * uGlowAmt * (0.35 + vGlow) * (pow(pv, 1.6) * 0.9 + pow(pu, 3.0) * 0.35 * pv);`
        )
        .replace(
          '#include <opaque_fragment>',
          `
          float pFres = pow(clamp(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.5);
          outgoingLight += mix(uColMid, uColTip, pv) * pFres * uRim;
          #include <opaque_fragment>`
        );
    };
    disposables.push(mat);
    return { mat, u };
  };

  const basePetalGeo = new THREE.PlaneGeometry(1, 1, 14, 40);
  basePetalGeo.translate(0, 0.5, 0);
  disposables.push(basePetalGeo);

  const makePetalMesh = (mat: THREE.Material, count: number) => {
    const geo = basePetalGeo.clone();
    const dynArr = new Float32Array(count * 4);
    const varArr = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      dynArr[i * 4 + 1] = 1;
      dynArr[i * 4 + 2] = rand();
      varArr[i] = rand();
    }
    const dyn = new THREE.InstancedBufferAttribute(dynArr, 4);
    dyn.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aDyn', dyn);
    geo.setAttribute('aVar', new THREE.InstancedBufferAttribute(varArr, 1));
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    disposables.push(geo);
    return { mesh, dyn };
  };

  // Flower assembly
  const flower = new THREE.Group();
  scene.add(flower);

  const petalBundle = makePetalMaterial({
    iridescence: 0.001,
    iridescenceIOR: 1.35,
    iridescenceThicknessRange: [120, 480],
  });
  const petalsObj = makePetalMesh(petalBundle.mat, N);
  flower.add(petalsObj.mesh);

  const seeds = Array.from({ length: N }, () => ({
    a: rand(),
    b: rand(),
    c: rand(),
    d: rand(),
  }));

  const greenInit = {
    uRound: 0,
    uFlutter: 0.04,
    uColBase: '#1d3b12',
    uColMid: '#3f7a2a',
    uColTip: '#7fb84a',
    uVein: 0.35,
    uRim: 0.18,
  };
  const sepalBundle = makePetalMaterial(
    { sheenColor: new THREE.Color('#b8e08a'), sheen: 0.6, clearcoat: 0.3 },
    { ...greenInit, uLen: 1, uWid: 0.5, uCup: 0.7, uCurl: 0.5, uRipple: 0.2 }
  );
  const sepalsObj = makePetalMesh(sepalBundle.mat, 5);
  flower.add(sepalsObj.mesh);

  const leafBundle = makePetalMaterial(
    { sheenColor: new THREE.Color('#b8e08a'), sheen: 0.6, clearcoat: 0.35 },
    { ...greenInit, uLen: 1, uWid: 0.46, uCup: 0.45, uCurl: 0.9, uRipple: 0.35 }
  );
  const leavesObj = makePetalMesh(leafBundle.mat, 2);
  flower.add(leavesObj.mesh);

  // Stem + calyx
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.02, 0),
    new THREE.Vector3(0.03, -0.8, 0.02),
    new THREE.Vector3(-0.1, -2.1, 0.06),
    new THREE.Vector3(0.08, -3.6, -0.04),
    new THREE.Vector3(-0.02, -5.4, 0.02),
    new THREE.Vector3(0, -8, 0),
  ]);
  const stemGeo = new THREE.TubeGeometry(stemCurve, 140, 0.042, 10, false);
  const stemMat = new THREE.MeshPhysicalMaterial({
    color: '#2f5d24',
    roughness: 0.55,
    sheen: 0.6,
    sheenColor: new THREE.Color('#9fd07a'),
    sheenRoughness: 0.6,
    emissive: new THREE.Color('#000000'),
    emissiveIntensity: 1,
  });
  const stem = new THREE.Mesh(stemGeo, stemMat);
  flower.add(stem);

  const calyxGeo = new THREE.SphereGeometry(0.075, 24, 16);
  const calyx = new THREE.Mesh(calyxGeo, stemMat);
  calyx.scale.y = 0.8;
  flower.add(calyx);
  disposables.push(stemGeo, stemMat, calyxGeo);

  const leafSpots = [
    { p: stemCurve.getPointAt(0.3), az: 0.6, tilt: 1.05, s: 1.35 },
    { p: stemCurve.getPointAt(0.46), az: 0.6 + Math.PI + 0.4, tilt: 1.1, s: 1.15 },
  ];

  // Centre: seed pod, 17 seeds, 64 stamens, glowing core
  const core = new THREE.Group();
  flower.add(core);

  const podGeo = new THREE.CylinderGeometry(0.16, 0.085, 0.15, 40, 1);
  podGeo.translate(0, 0.075, 0);
  const podMat = new THREE.MeshPhysicalMaterial({
    color: '#c8d35a',
    roughness: 0.55,
    sheen: 0.5,
    sheenColor: new THREE.Color('#fff2a0'),
    emissive: new THREE.Color('#3a3a00'),
    emissiveIntensity: 0.3,
  });
  const pod = new THREE.Mesh(podGeo, podMat);
  core.add(pod);

  const seedCount = 17;
  const seedGeo = new THREE.SphereGeometry(0.02, 12, 8);
  const seedMat = new THREE.MeshStandardMaterial({
    color: '#6d7d1e',
    roughness: 0.4,
    emissive: new THREE.Color('#1a2000'),
  });
  const seedHeads = new THREE.InstancedMesh(seedGeo, seedMat, seedCount);
  {
    const m = new THREE.Matrix4();
    for (let k = 0; k < seedCount; k++) {
      const rr = Math.sqrt((k + 0.5) / seedCount) * 0.12;
      const a = k * GOLDEN;
      m.makeScale(1, 0.6, 1).setPosition(Math.cos(a) * rr, 0.152, Math.sin(a) * rr);
      seedHeads.setMatrixAt(k, m);
    }
    seedHeads.instanceMatrix.needsUpdate = true;
  }
  pod.add(seedHeads);

  const stamCount = 64;
  const filGeo = new THREE.CylinderGeometry(0.0032, 0.005, 1, 5, 1, true);
  filGeo.translate(0, 0.5, 0);
  const filMat = new THREE.MeshStandardMaterial({
    color: '#f7d77a',
    roughness: 0.5,
    emissive: new THREE.Color('#f7d77a'),
    emissiveIntensity: 0.25,
  });
  const fil = new THREE.InstancedMesh(filGeo, filMat, stamCount);

  const antGeo = new THREE.SphereGeometry(0.016, 10, 8);
  const antMat = new THREE.MeshStandardMaterial({
    color: '#ffc93a',
    roughness: 0.35,
    emissive: new THREE.Color('#ffb000'),
    emissiveIntensity: 0.4,
  });
  const ant = new THREE.InstancedMesh(antGeo, antMat, stamCount);
  fil.frustumCulled = false;
  ant.frustumCulled = false;
  fil.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  ant.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  core.add(fil, ant);

  const stamSeeds = Array.from({ length: stamCount }, () => [rand(), rand(), rand()] as const);

  const coreGlowGeo = new THREE.SphereGeometry(0.1, 32, 16);
  const coreGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 2.4, 3.0) });
  const coreGlow = new THREE.Mesh(coreGlowGeo, coreGlowMat);
  coreGlow.position.y = 0.12;
  core.add(coreGlow);

  disposables.push(podGeo, podMat, seedGeo, seedMat, filGeo, filMat, antGeo, antMat, coreGlowGeo, coreGlowMat);

  // Pollen particle system: cloud -> vortex -> warp tunnel
  const pollenCount = lowPower ? 1600 : 3200;
  const pollenGeo = new THREE.BufferGeometry();
  const pSeed = new Float32Array(pollenCount * 4);
  for (let i = 0; i < pSeed.length; i++) pSeed[i] = rand();
  pollenGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pollenCount * 3), 3));
  pollenGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 4));
  const pollenU = {
    uTime: { value: 0 },
    uSpin: { value: 0 },
    uVortex: { value: 0 },
    uBurst: { value: 0 },
    uWarp: { value: 0 },
    uTunnel: { value: 0 },
    uPR: { value: dpr },
    uSize: { value: 1 },
    uOp: { value: 0.8 },
    uColA: { value: new THREE.Color() },
    uColB: { value: new THREE.Color() },
  };
  const pollenMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: pollenU,
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;
      uniform float uTime, uSpin, uVortex, uBurst, uWarp, uTunnel, uPR, uSize;
      varying float vA, vMix;
      void main(){
        float r0 = 0.5 + pow(aSeed.x, 0.7) * 3.6;
        float a = aSeed.y * 6.2831 + uSpin * (0.25 + 0.6 / r0);
        float h = (aSeed.z - 0.5) * 4.5 + sin(uTime * 0.4 + aSeed.w * 6.2831) * 0.35;
        vec3 cloud = vec3(cos(a) * r0, h + 0.4, sin(a) * r0);
        cloud += 0.16 * vec3(sin(uTime * 0.7 + aSeed.w * 20.0), cos(uTime * 0.5 + aSeed.x * 20.0), sin(uTime * 0.6 + aSeed.y * 20.0));
        float fr = mix(0.35, 3.4, aSeed.z);
        vec3 vort = vec3(cos(a * 1.7) * fr, (aSeed.z - 0.5) * 7.5 + 0.5, sin(a * 1.7) * fr);
        vec3 pos = mix(cloud, vort, uVortex);
        pos.xz *= 1.0 + uBurst * (1.5 + aSeed.w * 2.0);
        pos.y += uBurst * (aSeed.z - 0.5) * 3.0;
        float ta = aSeed.y * 6.2831 + uTime * 0.3;
        float tr = 0.22 + aSeed.x * 2.4;
        float ty = mod(aSeed.z * 30.0 + uTunnel, 30.0) - 28.5;
        vec3 tun = vec3(cos(ta) * tr, ty, sin(ta) * tr);
        pos = mix(pos, tun, uWarp);
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        float sz = uSize * (0.4 + aSeed.w * 1.2) * (1.0 + uWarp * 1.6);
        gl_PointSize = min(sz * uPR * (18.0 / max(-mv.z, 0.05)), 70.0 * uPR);
        vA = smoothstep(0.02, 0.5, -mv.z) * (0.35 + 0.65 * aSeed.x) * (0.65 + 0.35 * sin(uTime * 2.0 + aSeed.w * 50.0));
        vMix = aSeed.y;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColA, uColB;
      uniform float uOp;
      varying float vA, vMix;
      void main(){
        float m = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(mix(uColA, uColB, vMix) * 2.2, m * m * vA * uOp);
      }`,
  });
  const pollen = new THREE.Points(pollenGeo, pollenMat);
  pollen.frustumCulled = false;
  scene.add(pollen);
  disposables.push(pollenGeo, pollenMat);

  // Water ripple rings under the lotus
  const waterU = {
    uTime: { value: 0 },
    uOp: { value: 0 },
    uCol: { value: new THREE.Color('#ff9ac8') },
  };
  const waterGeo = new THREE.PlaneGeometry(40, 40);
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: waterU,
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main(){
        vP = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uOp;
      uniform vec3 uCol;
      varying vec2 vP;
      void main(){
        float d = length(vP);
        float ring = pow(max(sin(d * 7.0 - uTime * 1.4), 0.0), 24.0);
        float fade = exp(-d * 0.28) * smoothstep(0.3, 1.2, d);
        gl_FragColor = vec4(uCol * (ring * 0.9 + 0.06) * fade * uOp, 1.0);
      }`,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.14;
  scene.add(water);
  disposables.push(waterGeo, waterMat);

  // Radial halo sprite behind bloom
  const haloTex = radialHaloTexture();
  const haloMat = new THREE.SpriteMaterial({
    map: haloTex,
    color: new THREE.Color('#ff2f5a'),
    transparent: true,
    opacity: 0.32,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.setScalar(7);
  halo.position.set(0, 0.4, 0);
  halo.renderOrder = 5;
  scene.add(halo);
  disposables.push(haloTex, haloMat);

  // Three-point + core lighting
  const hemi = new THREE.HemisphereLight(0xffffff, 0x220a1a, 0.5);
  const key = new THREE.DirectionalLight(0xfff0e0, 2.2);
  key.position.set(3, 6, 4);
  const rim = new THREE.DirectionalLight(0xff4466, 3);
  rim.position.set(-4, 2.5, -5);
  const coreLight = new THREE.PointLight(0xffc070, 0, 7, 1.5);
  coreLight.position.set(0, 0.35, 0);
  scene.add(hemi, key, rim, coreLight);

  // Modern glass vase, companion bouquet & long Ivory-Gold banquet table decor
  const tableDecor = createTableDecor(scene, disposables);

  // Post-processing pipeline (GPU only; skip multi-pass half-float composer on software WebGL)
  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  let lensPass: ShaderPass | null = null;
  let composerRT: THREE.WebGLRenderTarget | null = null;

  if (!isSoftwareGl) {
    composerRT = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: lowPower ? 0 : 4,
    });
    composer = new EffectComposer(renderer, composerRT);
    composer.setPixelRatio(dpr);
    composer.setSize(window.innerWidth, window.innerHeight);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.22,
      0.46,
      0.9
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
    lensPass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uTime: { value: 0 },
        uCA: { value: 0 },
        uWarp: { value: 0 },
        uGrain: { value: 0.045 },
        uFlash: { value: 0 },
        uFlashCol: { value: new THREE.Vector3(0.9, 0.98, 1.0) },
        uRes: { value: new THREE.Vector2(window.innerWidth * dpr, window.innerHeight * dpr) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main(){
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform sampler2D tDiffuse;
        uniform float uTime, uCA, uWarp, uGrain, uFlash;
        uniform vec3 uFlashCol;
        uniform vec2 uRes;
        varying vec2 vUv;
        void main(){
          vec2 c = vUv - 0.5;
          float d = length(c);
          vec2 dir = c * uCA * (0.4 + d * 1.8);
          vec3 col = vec3(
            texture2D(tDiffuse, vUv + dir).r,
            texture2D(tDiffuse, vUv).g,
            texture2D(tDiffuse, vUv - dir).b
          );
          if (uWarp > 0.002) {
            vec3 acc = vec3(0.0);
            float tot = 0.0;
            for (int i = 0; i < 14; i++) {
              float f = float(i) / 14.0;
              float w = 1.0 - f * 0.6;
              acc += texture2D(tDiffuse, 0.5 + c * (1.0 - f * uWarp * 0.22)).rgb * w;
              tot += w;
            }
            col = mix(col, acc / tot, clamp(uWarp * 1.2, 0.0, 1.0));
          }
          col *= 1.0 - smoothstep(0.38, 0.98, d) * 0.6;
          float g = fract(sin(dot(vUv * uRes + fract(uTime * 7.13) * 91.7, vec2(12.9898, 78.233))) * 43758.5453);
          col += (g - 0.5) * uGrain;
          col = mix(col, uFlashCol, clamp(uFlash, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    composer.addPass(lensPass);
  }

  callbacks.onProgress(52, 'Folding petals');

  // Pre-allocated math helpers (zero GC inside render loop)
  const _e = new THREE.Euler();
  const _v = new THREE.Vector3();
  const _m = new THREE.Matrix4();
  const _sc = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _target = new THREE.Vector3();
  const PA = createPose();
  const PB = createPose();
  const PR = createPose();
  const L = cloneLook(BLOOM_LOOKS.bud);
  const camS = new Array<number>(7).fill(0);

  const polar = (
    pt: Pose,
    az: number,
    tilt: number,
    radius: number,
    height: number,
    scale: number,
    curl = 0,
    cup = 1,
    glow = 0
  ) => {
    pt.p.set(Math.cos(az) * radius, height, Math.sin(az) * radius);
    pt.q.setFromEuler(_e.set(tilt, Math.PI / 2 - az, 0, 'YXZ'));
    pt.s = scale;
    pt.curl = curl;
    pt.cup = cup;
    pt.glow = glow;
  };

  const blendPose = (out: Pose, a: Pose, b: Pose, t: number) => {
    out.p.lerpVectors(a.p, b.p, t);
    out.q.slerpQuaternions(a.q, b.q, t);
    out.s = lerp(a.s, b.s, t);
    out.curl = lerp(a.curl, b.curl, t);
    out.cup = lerp(a.cup, b.cup, t);
    out.glow = lerp(a.glow, b.glow, t);
  };

  const poseBud = (i: number, pt: Pose) => {
    const t = i / (N - 1);
    polar(
      pt,
      i * GOLDEN,
      lerp(0.04, 0.3, t * t),
      0.015 + t * 0.07,
      (1 - t) * 0.1,
      0.4 + t * 0.55,
      -0.9 * (1 - t) - 0.15,
      1 + (1 - t) * 0.35
    );
  };

  const poseRosa = (i: number, pt: Pose, time: number) => {
    const t = i / (N - 1);
    const tilt = lerp(0.18, 1.5, Math.pow(t, 0.85)) + Math.sin(time * 0.9 + i) * 0.02;
    polar(
      pt,
      i * GOLDEN,
      tilt,
      0.02 + t * 0.26,
      (1 - t) * 0.26 - t * 0.05,
      0.45 + t * 0.6,
      lerp(-1.6, 0.5, Math.pow(t, 0.7)),
      lerp(1.5, 0.8, t)
    );
  };

  const poseLotus = (i: number, pt: Pose, time: number, open: number) => {
    const r = i < 6 ? 0 : i < 18 ? 1 : 2;
    const j = i - (r === 0 ? 0 : r === 1 ? 6 : 18);
    const az = (j / LOTUS_RINGS[r]) * TAU + r * 0.37;
    const tilt =
      [0.32, 0.78, 1.22][r] +
      open * [0.18, 0.2, 0.22][r] +
      Math.sin(time * 0.8 + j * 0.9 + r) * 0.025;
    polar(
      pt,
      az,
      tilt,
      [0.1, 0.17, 0.24][r],
      [0.1, 0.045, 0][r],
      [0.72, 0.9, 1][r],
      [-0.35, 0, 0.28][r],
      [1.2, 1, 0.85][r],
      [0.3, 0.1, 0][r]
    );
  };

  const poseNova = (i: number, pt: Pose, time: number, dance: number) => {
    if (i < 12) {
      const inner = i >= 6;
      const j = i % 6;
      const az = (j / 6) * TAU + (inner ? Math.PI / 6 : 0);
      const tilt =
        (inner ? 0.42 : 0.9) + Math.sin(time * 1.3 + j * 1.1) * 0.05 * (1 + dance * 2);
      polar(pt, az, tilt, 0.1, inner ? 0.06 : 0, inner ? 0.72 : 1, inner ? -1.1 : 0, 1, inner ? 0.4 : 0.8);
    } else {
      const k = i - 12;
      const M = N - 12;
      const a = (k / M) * TAU + time * (0.22 + dance * 0.25);
      const R = 2.5 + Math.sin(k * 1.7) * 0.3;
      _v.set(Math.cos(a) * R, Math.sin(a * 3 + time * 0.7) * 0.12, Math.sin(a) * R).applyEuler(
        RING_TILT
      );
      pt.p.set(_v.x, _v.y + 0.5, _v.z);
      pt.q.setFromEuler(_e.set(time * 0.9 + k, -a + Math.PI, 0.6 + Math.sin(time + k) * 0.4, 'YXZ'));
      pt.s = 0.26 + (k % 3) * 0.05;
      pt.curl = -1.8;
      pt.cup = 1.2;
      pt.glow = 1;
    }
  };

  const poseVortex = (i: number, pt: Pose, spin: number) => {
    const sd = seeds[i];
    const t = i / (N - 1);
    const a = i * GOLDEN * 3 + spin * (0.9 + sd.a * 0.8);
    const R = 1.1 + t * 2.4 + Math.sin(spin * 0.7 + i) * 0.25;
    pt.p.set(
      Math.cos(a) * R,
      (t - 0.5) * 4 + 0.5 + Math.sin(spin * 1.3 + i * 2) * 0.25,
      Math.sin(a) * R
    );
    pt.q.setFromEuler(
      _e.set(spin * 1.7 + sd.b * TAU, spin * 1.1 + sd.c * TAU, spin * 0.8 + sd.d * TAU, 'XYZ')
    );
    pt.s = 0.55 + sd.a * 0.3;
    pt.curl = (sd.b - 0.5) * 1.5;
    pt.cup = 1;
    pt.glow = 0.3;
  };

  const poseBurst = (i: number, pt: Pose, spin: number) => {
    const sd = seeds[i];
    const y = 1 - ((i + 0.5) / N) * 2;
    const rr = Math.sqrt(1 - y * y);
    const th = i * GOLDEN;
    const R = 5 + sd.a * 6;
    pt.p.set(Math.cos(th) * rr * R, y * R * 0.6 + 0.3, Math.sin(th) * rr * R);
    pt.q.setFromEuler(_e.set(spin * 2 + sd.b * TAU, spin * 1.3 + sd.c * TAU, sd.d * TAU, 'XYZ'));
    pt.s = 0.9;
    pt.curl = 0;
    pt.cup = 0.6;
    pt.glow = 1;
  };

  // Full blush-pearl rose pose used for both the assembled login phase and central bouquet bloom
  const poseAtelier = (i: number, pt: Pose, time: number) => {
    const t = i / (N - 1);
    const inner = i < 12;
    const tilt = inner
      ? lerp(0.55, 0.98, i / 11) + Math.sin(time * 0.7 + i) * 0.018
      : lerp(0.95, 1.56, (i - 12) / (N - 13)) + Math.sin(time * 0.65 + i) * 0.022;
    polar(
      pt,
      i * GOLDEN + 0.35,
      tilt,
      0.06 + t * 0.18,
      (1 - t) * 0.14 - t * 0.02,
      inner ? 0.56 + (i / 12) * 0.24 : 0.78 + ((i - 12) / 22) * 0.24,
      lerp(-0.42, 0.36, t),
      lerp(1.05, 0.58, t),
      inner ? 0.28 : 0.05
    );
  };

  const timeline = (prog: number) => ({
    bloom: smooth(0.015, 0.14, prog),
    vort: bump(0.155, 0.225, 0.3, prog),
    m1: smooth(0.195, 0.255, prog),
    lotusOpen: smooth(0.285, 0.4, prog),
    warp: bump(0.41, 0.462, 0.52, prog),
    burst: bump(0.425, 0.475, 0.545, prog),
    m2: smooth(0.452, 0.486, prog),
    flash: bump(0.448, 0.475, 0.508, prog),
    dance: bump(0.52, 0.59, 0.68, prog),
    // Post-Nova finale: modern vase bouquet + silky self-decorating Ivory & Gold banquet table
    ivory: smooth(0.54, 0.66, prog),
    bqAmt: smooth(0.56, 0.74, prog),
    tableAmt: smooth(0.66, 0.79, prog),
    chairAmt: smooth(0.70, 0.85, prog),
    runnerAmt: smooth(0.74, 0.88, prog),
    placeAmt: smooth(0.79, 0.92, prog),
    candleAmt: smooth(0.83, 0.94, prog),
    igniteAmt: smooth(0.88, 0.99, prog),
  });

  const sampleCam = (prog: number) => {
    let i = 0;
    while (i < CAM.length - 2 && prog > CAM[i + 1][0]) i++;
    const a = CAM[Math.max(0, i - 1)];
    const b = CAM[i];
    const c = CAM[i + 1];
    const d = CAM[Math.min(CAM.length - 1, i + 2)];
    const t = clamp((prog - b[0]) / (c[0] - b[0]));
    for (let j = 1; j < 7; j++) camS[j] = cr(a[j], b[j], c[j], d[j], t);
    return camS;
  };

  // Input state
  let pT = 0;
  let gateBlendT = 0;
  let gateBlend = 0;
  let mxT = 0;
  let myT = 0;
  let pulse = 0;
  let contextLost = false;
  let disposed = false;

  const readScroll = () => {
    const gateY = Math.max(0, callbacks.getGateY ? callbacks.getGateY() : 0);
    const scrollY = window.scrollY;
    if (gateY > 0) {
      gateBlendT = 1 - smooth(0, Math.max(1, gateY * 0.9), scrollY);
      const storyMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight - gateY);
      pT = scrollY <= gateY ? 0 : clamp((scrollY - gateY) / storyMax);
    } else {
      gateBlendT = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      pT = max > 0 ? clamp(scrollY / max) : 0;
    }
  };
  readScroll();
  gateBlend = gateBlendT;

  const onPointerMove = (e: PointerEvent) => {
    mxT = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    myT = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
  };

  const onPointerDown = (e: PointerEvent) => {
    const el = e.target as HTMLElement | null;
    if (el && el.closest('a,button,input,label,form')) return;
    pulse = 1;
  };

  const onResize = () => {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    if (composer && bloomPass && lensPass) {
      composer.setSize(w, h);
      bloomPass.resolution.set(w, h);
      lensPass.uniforms.uRes.value.set(w * dpr, h * dpr);
    }
    readScroll();
  };

  const onContextLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
  };

  const onContextRestored = () => {
    contextLost = false;
  };

  window.addEventListener('scroll', readScroll, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('resize', onResize);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  // Simulation state
  const clock = new THREE.Clock();
  let time = 0;
  let p = pT;
  let vel = 0;
  let spin = 0;
  let tunnel = 0;
  let mx = 0;
  let my = 0;
  let flowerSpin = 0;
  let lastAccent = '';
  let frameId = 0;
  let timeoutId = 0;
  const rootEl = document.documentElement;

  const step = (dt: number) => {
    time += dt;
    const prev = p;
    p += (pT - p) * (1 - Math.exp(-dt * 3.0));
    gateBlend += (gateBlendT - gateBlend) * (1 - Math.exp(-dt * 3.6));
    const atelierAmt = gateBlend;

    vel += ((p - prev) / Math.max(dt, 1e-4) - vel) * (1 - Math.exp(-dt * 6));
    const speed = clamp(Math.abs(vel) * 3.5);
    mx += (mxT - mx) * (1 - Math.exp(-dt * 3));
    my += (myT - my) * (1 - Math.exp(-dt * 3));
    pulse = Math.max(0, pulse - dt * 0.9);

    const T = timeline(p);
    const novaActive = T.m2 * (1 - T.ivory);
    mixLook(L, BLOOM_LOOKS.bud, BLOOM_LOOKS.rosa, T.bloom);
    mixLook(L, L, BLOOM_LOOKS.lotus, T.m1);
    mixLook(L, L, BLOOM_LOOKS.nova, T.m2);
    if (T.ivory > 0.001) {
      mixLook(L, L, BLOOM_LOOKS.ivory, T.ivory);
    }
    if (gateBlend > 0.001) {
      mixLook(L, L, BLOOM_LOOKS.atelier, gateBlend);
    }

    spin += dt * (0.4 + T.vort * 2.4 + T.warp * 1.6 + speed * 1.2);
    tunnel += dt * (4 + T.warp * 34);

    // Update petal shader uniforms
    const pu = petalBundle.u;
    pu.uTime.value = time;
    pu.uLen.value = L.len;
    pu.uWid.value = L.wid;
    pu.uRound.value = L.round;
    pu.uCup.value = L.cup;
    pu.uCurl.value = L.curl;
    pu.uRoll.value = L.roll;
    pu.uRipple.value = L.ripple;
    pu.uFlutter.value =
      (reduced ? 0.02 : 0.05) + speed * 0.35 + pulse * 0.55 + T.vort * 0.25;
    pu.uColBase.value.copy(L.base);
    pu.uColMid.value.copy(L.mid);
    pu.uColTip.value.copy(L.tip);
    pu.uGlowCol.value.copy(L.glowCol);
    pu.uGlowAmt.value = L.glowAmt + pulse * 0.3;
    pu.uVein.value = L.vein;
    pu.uRim.value = L.rim;

    petalBundle.mat.roughness = L.rough;
    petalBundle.mat.iridescence = Math.max(0.001, L.irid);
    petalBundle.mat.sheenColor.copy(L.sheen);

    sepalBundle.u.uTime.value = time;
    leafBundle.u.uTime.value = time;

    // Update 34 petal poses
    const dynArr = petalsObj.dyn.array as Float32Array;
    const wob = 1 + Math.sin(time * 22) * 0.035 * pulse;
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      const sd = seeds[i];
      poseBud(i, PA);
      poseRosa(i, PB, time);
      blendPose(PR, PA, PB, easeOutBack(clamp(T.bloom * 1.5 - (1 - t) * 0.5)));
      if (atelierAmt > 0.001) {
        poseAtelier(i, PB, time);
        blendPose(PR, PR, PB, atelierAmt);
      }
      if (T.m1 > 0) {
        poseLotus(i, PB, time, T.lotusOpen);
        blendPose(PR, PR, PB, T.m1);
      }
      if (T.m2 > 0) {
        poseNova(i, PB, time, T.dance);
        blendPose(PR, PR, PB, T.m2);
      }
      if (T.ivory > 0.001) {
        poseAtelier(i, PB, time);
        blendPose(PR, PR, PB, T.ivory);
      }
      if (T.vort > 0) {
        poseVortex(i, PB, spin);
        blendPose(PR, PR, PB, smooth(0, 1, clamp(T.vort * 1.4 - sd.a * 0.4)));
      }
      if (T.burst > 0) {
        poseBurst(i, PB, spin);
        blendPose(PR, PR, PB, smooth(0, 1, clamp(T.burst * 1.3 - sd.a * 0.3)));
      }
      _m.compose(PR.p, PR.q, _sc.setScalar(PR.s * wob));
      petalsObj.mesh.setMatrixAt(i, _m);
      dynArr[i * 4] = PR.curl;
      dynArr[i * 4 + 1] = PR.cup;
      dynArr[i * 4 + 3] = PR.glow;
    }
    petalsObj.mesh.instanceMatrix.needsUpdate = true;
    petalsObj.dyn.needsUpdate = true;

    // Sepals and leaves fold away for Nova and return gently inside the ivory bouquet
    const green = (1 - novaActive) * (1 - T.burst);
    const sepalVis = green;
    for (let j = 0; j < 5; j++) {
      polar(
        PR,
        (j / 5) * TAU + 0.2,
        lerp(0.35, 2.15, smooth(0, 0.8, Math.max(T.bloom, atelierAmt, T.ivory))),
        0.045,
        0.01,
        0.55 * sepalVis
      );
      _m.compose(PR.p, PR.q, _sc.setScalar(PR.s));
      sepalsObj.mesh.setMatrixAt(j, _m);
    }
    sepalsObj.mesh.instanceMatrix.needsUpdate = true;

    for (let j = 0; j < 2; j++) {
      const lf = leafSpots[j];
      polar(
        PR,
        lf.az,
        lerp(0.25, lf.tilt, Math.max(smooth(0, 0.6, T.bloom), gateBlend, T.ivory)) +
          Math.sin(time * 0.9 + j * 2) * 0.04,
        0.035,
        0,
        lf.s * green * (1 - T.bqAmt * 0.88)
      );
      PR.p.add(lf.p);
      _m.compose(PR.p, PR.q, _sc.setScalar(PR.s));
      leavesObj.mesh.setMatrixAt(j, _m);
    }
    leavesObj.mesh.instanceMatrix.needsUpdate = true;

    stemMat.color.copy(L.stemCol);
    stemMat.emissive.copy(L.stemEm);
    stemMat.emissiveIntensity = L.stemEmI * (1 + Math.sin(time * 2) * 0.2);
    // Shorten hero stem neatly into the water bowl inside the footed crystal vase (above pedestal stem)
    const stemThick = lerp(1, 0.55, novaActive);
    const stemTrim = smooth(0.0, 0.25, T.bqAmt);
    const stemLen = lerp(1, 0.14, stemTrim);
    stem.scale.set(stemThick, stemLen, stemThick);

    // Centre: pod + 64 stamens + core glow
    const stamVis = Math.max(
      T.m1 * (1 - T.vort) * (1 - T.burst) * (1 - T.ivory * 0.35),
      atelierAmt * 0.85,
      T.ivory * 0.65
    );
    pod.scale.setScalar(Math.max(1e-4, T.m1 * (1 - T.vort) * (1 - T.burst) * (1 - T.m2)));
    coreGlow.scale.setScalar(
      Math.max(1e-4, novaActive * (1 - T.burst * 0.5) * (1 + Math.sin(time * 3) * 0.08 + pulse * 0.5))
    );
    if (stamVis > 0.001) {
      for (let k = 0; k < stamCount; k++) {
        const s = stamSeeds[k];
        const az = k * GOLDEN;
        const tilt =
          lerp(0.45 + s[0] * 0.35, 0.15 + s[0] * 1.1, novaActive) +
          Math.sin(time * 1.4 + k) * 0.03 * (1 + novaActive * 3);
        const len = lerp(0.18 + s[1] * 0.08, 0.55 + s[1] * 0.6, novaActive) * stamVis;
        const br = lerp(lerp(0.14, 0.08, Math.max(atelierAmt, T.ivory)), 0.02, novaActive);
        const by = lerp(0.04, 0.08, novaActive);
        _v.set(Math.sin(tilt) * Math.cos(az), Math.cos(tilt), Math.sin(tilt) * Math.sin(az));
        _q.setFromUnitVectors(Y_UP, _v);
        PR.p.set(Math.cos(az) * br, by, Math.sin(az) * br);
        _m.compose(PR.p, _q, _sc.set(stamVis, Math.max(len, 1e-4), stamVis));
        fil.setMatrixAt(k, _m);
        PR.p.addScaledVector(_v, len);
        _m.compose(PR.p, _q, _sc.setScalar(stamVis * lerp(1, 1.4, novaActive)));
        ant.setMatrixAt(k, _m);
      }
      fil.instanceMatrix.needsUpdate = true;
      ant.instanceMatrix.needsUpdate = true;
    }
    fil.visible = stamVis > 0.001;
    ant.visible = stamVis > 0.001;
    filMat.color.copy(L.fil);
    filMat.emissive.copy(L.fil);
    filMat.emissiveIntensity = L.filEmI;
    antMat.emissive.copy(L.fil);
    antMat.emissiveIntensity = lerp(0.4, 3, novaActive);

    // Whole flower idle rotation + gentle presentation tilt for login & vase centerpiece
    flowerSpin +=
      dt *
      ((reduced ? 0.02 : gateBlend > 0.5 ? 0.03 : 0.1) +
        T.dance * 0.35 +
        speed * 0.4 +
        pulse * 0.6);
    const bqHold = T.bqAmt;
    const baseTiltX = my * 0.06 + atelierAmt * 0.38 + bqHold * 0.24;
    const baseRotY = flowerSpin * (1 - atelierAmt) * (1 - bqHold) + atelierAmt * 0.28 + bqHold * 0.14;
    const baseRotZ = -mx * 0.05 + atelierAmt * 0.22;
    flower.rotation.set(baseTiltX, baseRotY, baseRotZ);
    // Nest hero rose as the focal O'Hara garden rose right inside the center of Section A bouquet
    flower.position.y = lerp(Math.sin(time * 0.8) * 0.035, HERO_ROSE_BOUQUET_Y, bqHold);
    flower.scale.setScalar(lerp(1, 0.23, bqHold));

    // Update modern glass vase, bouquet arrangement, 8 chairs & self-decorating Ivory-Gold table
    tableDecor.update({
      time,
      bqAmt: T.bqAmt,
      tableAmt: T.tableAmt,
      chairAmt: T.chairAmt,
      runnerAmt: T.runnerAmt,
      placeAmt: T.placeAmt,
      candleAmt: T.candleAmt,
      igniteAmt: T.igniteAmt,
    });

    // Sky, stars, lights, halo, water, pollen
    skyU.uTop.value.copy(L.skyTop);
    skyU.uBot.value.copy(L.skyBot);
    skyU.uGlow.value.copy(L.skyGlow);
    skyU.uNeb.value = L.neb + T.vort * 0.35 + T.warp * 0.5;
    skyU.uTime.value = time;
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(L.skyBot);
      scene.fog.density = L.fogD * (1 - T.warp * 0.7);
    }
    starMat.uniforms.uTime.value = time;
    starMat.uniforms.uOp.value = L.stars + T.warp * 0.9;
    hemi.intensity = L.hemiI;
    key.color.copy(L.key);
    key.intensity = L.keyI;
    key.position.set(3 + mx * 3, 6 - my * 2, 4);
    rim.color.copy(L.rimC);
    rim.intensity = L.rimI;
    coreLight.color.copy(L.coreC);
    coreLight.intensity = L.coreI * Math.max(T.bloom, atelierAmt) * (1 + pulse);
    haloMat.color.copy(L.halo);
    haloMat.opacity = L.haloOp * (1 - T.burst * 0.6) * (1 + pulse * 0.6);
    halo.scale.setScalar(7 + T.m2 * 1.5 + Math.sin(time * 1.2) * 0.3);
    waterU.uTime.value = time;
    waterU.uCol.value.copy(L.halo);
    waterU.uOp.value = L.water * (1 - T.warp) * (1 - T.vort);
    pollenU.uTime.value = time;
    pollenU.uSpin.value = spin;
    pollenU.uVortex.value = T.vort;
    pollenU.uBurst.value = T.burst * 0.8 + pulse * 0.5;
    pollenU.uWarp.value = T.warp;
    pollenU.uTunnel.value = tunnel;
    pollenU.uColA.value.copy(L.polA);
    pollenU.uColB.value.copy(L.polB);
    pollenU.uOp.value = L.polOp;
    pollenU.uSize.value = L.polSize;

    // Camera along Catmull-Rom spherical curve with multi-device responsive framing
    const c = sampleCam(p);
    const W = window.innerWidth;
    const H = Math.max(1, window.innerHeight);
    const aspect = W / H;
    const isDesktop = W >= 1024;
    const isTablet = W >= 768 && W < 1024;
    const portraitBoost = clamp((1.05 - aspect) / 0.55);
    const tableWidePull = T.tableAmt * lerp(0, 0.52, portraitBoost);
    const R =
      Math.max(0.28, c[1]) *
      lerp(1, 1.48, clamp((1 - aspect) / 0.55)) *
      (1 + gateBlend * 0.08 + tableWidePull);
    const PH = clamp(c[3] + my * 0.06 - atelierAmt * 0.25, 0.06, 1.62);
    const TH = c[2] + mx * (isDesktop ? 0.14 : 0.08);
    const targetY = c[4] - gateBlend * 0.16;
    _target.set(0, targetY, 0);
    camera.position.set(
      R * Math.sin(PH) * Math.sin(TH),
      targetY + R * Math.cos(PH),
      R * Math.sin(PH) * Math.cos(TH)
    );
    camera.lookAt(_target);
    camera.rotateZ(reduced ? 0 : clamp(vel, -0.3, 0.3) * 0.2);
    camera.fov = c[5] + speed * 4.5 + pulse * 2.5 + tableWidePull * 16;
    camera.updateProjectionMatrix();

    // Responsive offsets: full side split on desktop, gentler on tablet, vertical framing on mobile
    const loginOffset = atelierAmt * (isDesktop ? 1.18 : isTablet ? 0.72 : 0);
    const sideFrame = c[6] - loginOffset;
    if (isDesktop) {
      camera.setViewOffset(W, H, -sideFrame * W * 0.18, 0, W, H);
    } else if (isTablet) {
      camera.setViewOffset(W, H, -sideFrame * W * 0.12, -gateBlend * H * 0.02, W, H);
    } else {
      const mobileShiftY = Math.abs(c[6]) * H * 0.14 * (1 - T.tableAmt) + gateBlend * H * 0.18;
      camera.setViewOffset(W, H, 0, mobileShiftY, W, H);
    }
    sky.position.copy(camera.position);

    // Post-processing
    if (composer && bloomPass && lensPass) {
      bloomPass.strength = L.bloom + T.warp * 0.9 + T.vort * 0.14 + pulse * 0.15;
      const lu = lensPass.uniforms;
      lu.uTime.value = time;
      lu.uCA.value = reduced ? 0 : 0.0025 + speed * 0.012 + T.warp * 0.02 + pulse * 0.006;
      lu.uWarp.value = T.warp * (reduced ? 0.3 : 1);
      lu.uFlash.value = T.flash * (reduced ? 0.5 : 0.92);
      lu.uGrain.value = 0.045;
      composer.render(dt);
    } else {
      renderer.render(scene, camera);
    }

    // Sync CSS --accent token to active petal color
    const hex = `#${L.accent.getHexString()}`;
    if (hex !== lastAccent) {
      rootEl.style.setProperty('--accent', hex);
      lastAccent = hex;
    }
  };

  const afterDraw = (cb: () => void) => {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          timeoutId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          timeoutId = window.setTimeout(cb, 80);
        }
      };
      timeoutId = window.setTimeout(poll, 5);
    } else {
      timeoutId = window.setTimeout(cb, 80);
    }
  };

  const tick = () => {
    if (disposed) return;
    if (!contextLost) {
      step(Math.min(clock.getDelta(), 1 / 20));
    }
    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = window.requestAnimationFrame(tick);
    }
  };

  // Warm shaders once on GPU
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }
  callbacks.onProgress(86, 'Compiling light');

  // Render first frame synchronously and kick off loop
  step(1 / 60);
  callbacks.onProgress(100, 'In bloom');
  callbacks.onReady();
  rootEl.classList.add('ready');

  if (isSoftwareGl) {
    afterDraw(tick);
  } else {
    frameId = window.requestAnimationFrame(tick);
  }

  return () => {
    disposed = true;
    window.cancelAnimationFrame(frameId);
    window.clearTimeout(timeoutId);
    window.removeEventListener('scroll', readScroll);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('resize', onResize);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    canvas.removeEventListener('webglcontextrestored', onContextRestored);
    rootEl.classList.remove('ready');
    for (const d of disposables) {
      d.dispose();
    }
    if (composerRT) composerRT.dispose();
    if (bloomPass) bloomPass.dispose();
    if (composer) composer.dispose();
    renderer.dispose();
    if (canvas.parentNode === container) {
      container.removeChild(canvas);
    }
  };
}
