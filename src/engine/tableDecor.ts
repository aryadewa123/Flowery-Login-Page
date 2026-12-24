import * as THREE from 'three';

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
const easeInOutCubic = (t: number) => {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

// =========================================================================
// EXACT TECHNICAL BLUEPRINT SCALE: 1 cm = 0.036 Three.js units (1 m = 3.6 u)
// Table: 240 cm (L) x 100 cm (W) x 75 cm (H)
// Chairs: 45 cm (W) x 45 cm (seat H) x 98 cm (total H), spacing 60 cm c-to-c
// Footed Vase: 26 cm (H) x 16 cm (rim Ø), Bouquet total 60 cm (H) x 52 cm (W)
// Flanking Compotes: 13 cm (H) x 18 cm (Ø), Bouquet total 28 cm (H) x 32 cm (W)
// =========================================================================
const CM = 0.036;
export const TABLE_TOP_Y = -1.6;
const TABLE_LEN = 240 * CM; // 8.64
const TABLE_DEPTH = 100 * CM; // 3.60
const TABLE_H = 75 * CM; // 2.70
const FLOOR_Y = TABLE_TOP_Y - TABLE_H; // -4.30

const VASE_H = 26 * CM; // 0.936
const VASE_RIM_Y = TABLE_TOP_Y + VASE_H; // -0.664
const WATER_TOP_Y = TABLE_TOP_Y + 19 * CM;

// Hero flower crown coordinate (matching focal center inside Section A bouquet)
export const HERO_ROSE_BOUQUET_Y = VASE_RIM_Y + 14 * CM; // ~ -0.16

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createLinenTexture(baseHex: string, lineRgba: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = baseHex;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = lineRgba;
    for (let i = 0; i < 128; i += 4) {
      g.fillRect(i, 0, 1, 128);
      g.fillRect(0, i, 128, 1);
    }
    g.fillStyle = 'rgba(255, 250, 240, 0.08)';
    for (let i = 2; i < 128; i += 4) {
      g.fillRect(i, 0, 1, 128);
      g.fillRect(0, i, 128, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMenuTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 192;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#efe7d8';
    g.fillRect(0, 0, 128, 192);
    g.strokeStyle = '#c9a662';
    g.lineWidth = 3;
    g.strokeRect(8, 8, 112, 176);
    g.fillStyle = '#6c5a44';
    g.fillRect(36, 36, 56, 3);
    g.fillStyle = 'rgba(108, 90, 68, 0.52)';
    for (let y = 62; y <= 142; y += 18) {
      const w = y % 36 === 0 ? 74 : 58;
      g.fillRect(64 - w * 0.5, y, w, 2);
    }
    g.fillStyle = '#b9934c';
    g.beginPath();
    g.arc(64, 162, 5, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  if (g) {
    g.clearRect(0, 0, 512, 256);
    const gr = g.createRadialGradient(256, 128, 36, 256, 128, 250);
    gr.addColorStop(0, 'rgba(6, 4, 2, 0.88)');
    gr.addColorStop(0.56, 'rgba(8, 5, 3, 0.52)');
    gr.addColorStop(1, 'rgba(8, 5, 3, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 512, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFlameGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255, 232, 168, 1)');
    gr.addColorStop(0.28, 'rgba(255, 178, 76, 0.48)');
    gr.addColorStop(0.62, 'rgba(222, 128, 38, 0.12)');
    gr.addColorStop(1, 'rgba(222, 112, 28, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Shared botanical flower geometries & builders matching Section A/B/C & photo reference
interface FloralPalette {
  roseOuter: THREE.MeshPhysicalMaterial;
  roseInner: THREE.MeshPhysicalMaterial;
  blushOuter: THREE.MeshPhysicalMaterial;
  blushInner: THREE.MeshPhysicalMaterial;
  ranunculus: THREE.MeshPhysicalMaterial;
  hydrangea: THREE.MeshPhysicalMaterial;
  eucalyptus: THREE.MeshPhysicalMaterial;
  ruscus: THREE.MeshPhysicalMaterial;
  stem: THREE.MeshStandardMaterial;
  petalGeo: THREE.BufferGeometry;
  floretGeo: THREE.BufferGeometry;
  eucLeafGeo: THREE.BufferGeometry;
  ruscusLeafGeo: THREE.BufferGeometry;
  budGeo: THREE.BufferGeometry;
}

function createFloralPalette(disposables: Array<{ dispose: () => void }>): FloralPalette {
  const roseOuter = new THREE.MeshPhysicalMaterial({
    color: '#ece2d4',
    roughness: 0.68,
    sheen: 0.28,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color('#f7efe2'),
    side: THREE.DoubleSide,
  });
  const roseInner = new THREE.MeshPhysicalMaterial({
    color: '#dfd0bc',
    roughness: 0.64,
    sheen: 0.28,
    sheenColor: new THREE.Color('#f0dfca'),
    side: THREE.DoubleSide,
  });
  const blushOuter = new THREE.MeshPhysicalMaterial({
    color: '#e8cfc2',
    roughness: 0.68,
    sheen: 0.3,
    sheenColor: new THREE.Color('#f7e4d8'),
    side: THREE.DoubleSide,
  });
  const blushInner = new THREE.MeshPhysicalMaterial({
    color: '#d9b5a4',
    roughness: 0.62,
    sheen: 0.32,
    sheenColor: new THREE.Color('#f0d0be'),
    side: THREE.DoubleSide,
  });
  const ranunculus = new THREE.MeshPhysicalMaterial({
    color: '#ede0cc',
    roughness: 0.66,
    sheen: 0.26,
    sheenColor: new THREE.Color('#f7eedf'),
    side: THREE.DoubleSide,
  });
  const hydrangea = new THREE.MeshPhysicalMaterial({
    color: '#f0ece4',
    roughness: 0.72,
    sheen: 0.22,
    sheenColor: new THREE.Color('#faf6ef'),
    side: THREE.DoubleSide,
  });
  const eucalyptus = new THREE.MeshPhysicalMaterial({
    color: '#6b7e6d',
    roughness: 0.76,
    sheen: 0.2,
    sheenColor: new THREE.Color('#9db09e'),
    side: THREE.DoubleSide,
  });
  const ruscus = new THREE.MeshPhysicalMaterial({
    color: '#4e634c',
    roughness: 0.7,
    sheen: 0.2,
    sheenColor: new THREE.Color('#7f967c'),
    side: THREE.DoubleSide,
  });
  const stem = new THREE.MeshStandardMaterial({
    color: '#4b5f48',
    roughness: 0.78,
  });

  const petalGeo = new THREE.SphereGeometry(0.11, 8, 6, 0, Math.PI * 0.9, 0.24, Math.PI * 0.6);
  petalGeo.scale(1.02, 1.04, 0.56);

  const floretGeo = new THREE.CircleGeometry(0.048, 6);
  floretGeo.scale(1.15, 0.92, 1);

  // Silver dollar rounded eucalyptus leaf
  const eucLeafGeo = new THREE.CircleGeometry(0.068, 10);
  eucLeafGeo.scale(0.95, 1.05, 1);

  // Pointed Italian ruscus leaf
  const ruscusLeafGeo = new THREE.CircleGeometry(0.064, 8);
  ruscusLeafGeo.scale(0.58, 1.45, 1);

  const budGeo = new THREE.SphereGeometry(0.026, 7, 6);

  disposables.push(
    roseOuter,
    roseInner,
    blushOuter,
    blushInner,
    ranunculus,
    hydrangea,
    eucalyptus,
    ruscus,
    stem,
    petalGeo,
    floretGeo,
    eucLeafGeo,
    ruscusLeafGeo,
    budGeo
  );

  return {
    roseOuter,
    roseInner,
    blushOuter,
    blushInner,
    ranunculus,
    hydrangea,
    eucalyptus,
    ruscus,
    stem,
    petalGeo,
    floretGeo,
    eucLeafGeo,
    ruscusLeafGeo,
    budGeo,
  };
}

// Sculpted O'Hara garden rose with spiral nested heart
function makeGardenRose(pal: FloralPalette, blush: boolean, scale: number): THREE.Group {
  const g = new THREE.Group();
  const outer = blush ? pal.blushOuter : pal.roseOuter;
  const inner = blush ? pal.blushInner : pal.roseInner;
  const layers = [
    { count: 4, r: 0.026, y: 0.036, tilt: 0.34, s: 0.64, mat: inner },
    { count: 6, r: 0.056, y: 0.02, tilt: 0.66, s: 0.84, mat: inner },
    { count: 7, r: 0.09, y: 0.0, tilt: 0.98, s: 1.04, mat: outer },
    { count: 8, r: 0.118, y: -0.016, tilt: 1.24, s: 1.14, mat: outer },
  ];
  layers.forEach((l, li) => {
    for (let i = 0; i < l.count; i++) {
      const a = (i / l.count) * Math.PI * 2 + li * 0.62;
      const m = new THREE.Mesh(pal.petalGeo, l.mat);
      m.position.set(Math.cos(a) * l.r, l.y, Math.sin(a) * l.r);
      m.rotation.order = 'YXZ';
      m.rotation.y = -a + Math.PI * 0.5;
      m.rotation.x = l.tilt;
      m.scale.setScalar(l.s);
      g.add(m);
    }
  });
  g.scale.setScalar(scale);
  return g;
}

// Tight layered ivory ranunculus matching the photo reference
function makeRanunculus(pal: FloralPalette, scale: number): THREE.Group {
  const g = new THREE.Group();
  const layers = [
    { count: 5, r: 0.022, y: 0.032, tilt: 0.25, s: 0.5 },
    { count: 7, r: 0.044, y: 0.02, tilt: 0.48, s: 0.68 },
    { count: 9, r: 0.068, y: 0.008, tilt: 0.72, s: 0.82 },
    { count: 10, r: 0.092, y: -0.008, tilt: 0.95, s: 0.9 },
  ];
  layers.forEach((l, li) => {
    for (let i = 0; i < l.count; i++) {
      const a = (i / l.count) * Math.PI * 2 + li * 0.45;
      const m = new THREE.Mesh(pal.petalGeo, pal.ranunculus);
      m.position.set(Math.cos(a) * l.r, l.y, Math.sin(a) * l.r);
      m.rotation.order = 'YXZ';
      m.rotation.y = -a + Math.PI * 0.5;
      m.rotation.x = l.tilt;
      m.scale.setScalar(l.s);
      g.add(m);
    }
  });
  g.scale.setScalar(scale);
  return g;
}

// Cloud-like white hydrangea mass built from tiny angled florets
function makeHydrangea(pal: FloralPalette, rand: () => number, scale: number): THREE.Group {
  const g = new THREE.Group();
  const floretCount = 26;
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < floretCount; i++) {
    const t = i / (floretCount - 1);
    const phi = Math.acos(1 - t * 0.88);
    const theta = i * golden;
    const rad = 0.145 + (rand() - 0.5) * 0.024;
    const x = Math.sin(phi) * Math.cos(theta) * rad;
    const y = Math.cos(phi) * rad * 0.86;
    const z = Math.sin(phi) * Math.sin(theta) * rad;
    const m = new THREE.Mesh(pal.floretGeo, pal.hydrangea);
    m.position.set(x, y, z);
    m.lookAt(x * 2, y * 2, z * 2);
    m.rotateZ(rand() * Math.PI);
    m.scale.setScalar(0.95 + rand() * 0.45);
    g.add(m);
  }
  g.scale.setScalar(scale);
  return g;
}

// Airy white astilbe / delphinium spire breaking the dome silhouette naturally
function makeSpire(
  pal: FloralPalette,
  height: number,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const g = new THREE.Group();
  const stemGeo = new THREE.CylinderGeometry(0.005, 0.009, height, 5);
  stemGeo.translate(0, height * 0.5, 0);
  disposables.push(stemGeo);
  const st = new THREE.Mesh(stemGeo, pal.stem);
  g.add(st);
  for (let i = 0; i < 10; i++) {
    const t = 0.45 + (i / 9) * 0.55;
    const a = i * 2.1;
    const spread = (1 - t) * 0.075 + 0.012;
    const bud = new THREE.Mesh(pal.budGeo, pal.hydrangea);
    bud.position.set(Math.cos(a) * spread, t * height, Math.sin(a) * spread);
    bud.scale.setScalar(0.75 + (1 - t) * 0.65);
    g.add(bud);
  }
  return g;
}

// Arching eucalyptus / Italian ruscus branch
function makeFoliageBranch(
  pal: FloralPalette,
  points: THREE.Vector3[],
  isEuc: boolean,
  leafCount: number,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points);
  const stGeo = new THREE.TubeGeometry(curve, 14, 0.008, 5, false);
  disposables.push(stGeo);
  g.add(new THREE.Mesh(stGeo, pal.stem));

  const geo = isEuc ? pal.eucLeafGeo : pal.ruscusLeafGeo;
  const mat = isEuc ? pal.eucalyptus : pal.ruscus;
  for (let i = 0; i < leafCount; i++) {
    const t = 0.34 + (i / Math.max(1, leafCount - 1)) * 0.64;
    const p = curve.getPointAt(t);
    const tang = curve.getTangentAt(t);
    const side = i % 2 === 0 ? 1 : -1;
    const leaf = new THREE.Mesh(geo, mat);
    const perp = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
    leaf.position.copy(p).addScaledVector(perp, side * (isEuc ? 0.058 : 0.048));
    leaf.lookAt(
      leaf.position.x + perp.x * side + tang.x * 0.3,
      leaf.position.y + 0.65,
      leaf.position.z + perp.z * side + tang.z * 0.3
    );
    leaf.rotateZ(side * 0.45);
    leaf.scale.setScalar(1.0 - t * 0.25);
    g.add(leaf);
  }
  return g;
}

// Tailored pleated linen tablecloth skirt with level grounded hem
function createTailoredSkirt(
  width: number,
  height: number,
  segsX: number,
  pleatCount: number,
  pleatAmp: number,
  mat: THREE.Material,
  disposables: Array<{ dispose: () => void }>
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, height, segsX, 14);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const dropT = clamp((height * 0.5 - y) / height);
    const edgeSoft = Math.min(1, Math.min(width * 0.5 - Math.abs(x), 0.35) / 0.35);
    const fold =
      Math.sin((x / width) * Math.PI * 2 * pleatCount) * pleatAmp * (0.2 + dropT * 0.8) * edgeSoft +
      Math.sin((x / width) * Math.PI * 2 * (pleatCount * 2.1 + 0.5)) * (pleatAmp * 0.22) * dropT;
    const cornerFlare = Math.pow(Math.abs(x / (width * 0.5)), 4) * 0.06 * dropT;
    pos.setZ(i, fold + dropT * 0.04 + cornerFlare);
  }
  geo.computeVertexNormals();
  disposables.push(geo);
  return new THREE.Mesh(geo, mat);
}

// Blueprint-accurate Gold Oval-Back Chair (Detail A: W 45cm, seat H 45cm, total H 98cm, oval 24x18cm)
function buildGoldOvalChair(
  goldMat: THREE.Material,
  cushionMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const chair = new THREE.Group();
  const seatW = 45 * CM; // 1.62
  const seatD = 42 * CM; // 1.51
  const seatY = FLOOR_Y + 45 * CM; // 1.62 above floor -> 30 cm below tabletop!
  const legH = 45 * CM;
  const backH = 53 * CM; // 98 - 45 = 53 cm above seat -> rises 23 cm above tabletop!

  const lx = seatW * 0.45;
  const lz = seatD * 0.45;

  const legGeo = new THREE.CylinderGeometry(0.028, 0.02, legH, 10);
  const railXGeo = new THREE.CylinderGeometry(0.022, 0.022, seatW * 0.9, 10);
  railXGeo.rotateZ(Math.PI / 2);
  const railZGeo = new THREE.CylinderGeometry(0.022, 0.022, seatD * 0.9, 10);
  railZGeo.rotateX(Math.PI / 2);
  const sidePostGeo = new THREE.CylinderGeometry(0.024, 0.022, backH - seatW * 0.34, 10);
  const crownGeo = new THREE.TorusGeometry(lx, 0.024, 10, 28, Math.PI);
  const ovalGeo = new THREE.TorusGeometry(0.325, 0.02, 10, 32);
  ovalGeo.scale(1.0, 0.43 / 0.325, 1); // 24cm tall x 18cm wide oval medallion (exact ratio 1.33!)
  const spokeHGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.34, 8);
  const spokeXGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.16, 8);
  spokeXGeo.rotateZ(Math.PI / 2);

  // Rounded upholstered ivory cushion
  const cushionGeo = new THREE.BoxGeometry(seatW * 0.88, 0.14, seatD * 0.88);
  disposables.push(legGeo, railXGeo, railZGeo, sidePostGeo, crownGeo, ovalGeo, spokeHGeo, spokeXGeo, cushionGeo);

  // 4 tapered gold legs
  [
    [-lx, -lz],
    [lx, -lz],
    [-lx, lz],
    [lx, lz],
  ].forEach(([x, z]) => {
    const leg = new THREE.Mesh(legGeo, goldMat);
    leg.position.set(x, FLOOR_Y + legH * 0.5, z);
    chair.add(leg);
  });

  // Low side stretchers + rear stretcher (matching Detail A)
  const stY = FLOOR_Y + 14 * CM;
  const stL = new THREE.Mesh(railZGeo, goldMat);
  stL.position.set(-lx, stY, 0);
  const stR = new THREE.Mesh(railZGeo, goldMat);
  stR.position.set(lx, stY, 0);
  const stB = new THREE.Mesh(railXGeo, goldMat);
  stB.position.set(0, stY, -lz);
  chair.add(stL, stR, stB);

  // Seat apron frame
  const fFront = new THREE.Mesh(railXGeo, goldMat);
  fFront.position.set(0, seatY, lz);
  const fBack = new THREE.Mesh(railXGeo, goldMat);
  fBack.position.set(0, seatY, -lz);
  const fLeft = new THREE.Mesh(railZGeo, goldMat);
  fLeft.position.set(-lx, seatY, 0);
  const fRight = new THREE.Mesh(railZGeo, goldMat);
  fRight.position.set(lx, seatY, 0);
  chair.add(fFront, fBack, fLeft, fRight);

  // Plush ivory seat cushion
  const cushion = new THREE.Mesh(cushionGeo, cushionMat);
  cushion.position.set(0, seatY + 0.08, 0.01);
  chair.add(cushion);

  // Open-back oval medallion frame (Detail A — clean, airy, NO solid white egg!)
  const back = new THREE.Group();
  back.position.set(0, seatY + 0.02, -lz);
  back.rotation.x = -0.07;

  const sideH = backH - lx;
  const postL = new THREE.Mesh(sidePostGeo, goldMat);
  postL.position.set(-lx, sideH * 0.5, 0);
  const postR = new THREE.Mesh(sidePostGeo, goldMat);
  postR.position.set(lx, sideH * 0.5, 0);
  const crown = new THREE.Mesh(crownGeo, goldMat);
  crown.position.set(0, sideH, 0);
  const lowBar = new THREE.Mesh(railXGeo, goldMat);
  lowBar.position.set(0, 0.24, 0);

  // Open double-gold oval medallion floating inside the arched frame
  const ovalY = sideH * 0.72 + 0.14;
  const oval = new THREE.Mesh(ovalGeo, goldMat);
  oval.position.set(0, ovalY, 0);

  // Slender struts anchoring the oval medallion cleanly (top, bottom, left, right)
  const spTop = new THREE.Mesh(spokeHGeo, goldMat);
  spTop.scale.y = 0.65;
  spTop.position.set(0, ovalY + 0.52, 0);
  const spBot = new THREE.Mesh(spokeHGeo, goldMat);
  spBot.scale.y = 1.0;
  spBot.position.set(0, ovalY - 0.58, 0);
  const spL = new THREE.Mesh(spokeXGeo, goldMat);
  spL.scale.x = 1.5;
  spL.position.set(-0.48, ovalY, 0);
  const spR = new THREE.Mesh(spokeXGeo, goldMat);
  spR.scale.x = 1.5;
  spR.position.set(0.48, ovalY, 0);

  back.add(postL, postR, crown, lowBar, oval, spTop, spBot, spL, spR);
  chair.add(back);

  return chair;
}

// Section B Flanking Gold Compote Bouquet (Gold urn: H 13cm, Ø 18cm; total H 28cm, W 32cm)
function buildCompoteBouquet(
  goldMat: THREE.Material,
  pal: FloralPalette,
  rand: () => number,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const g = new THREE.Group();

  // Sculptural antique brass pedestal compote urn
  const urnProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.19, 0),
    new THREE.Vector2(0.15, 0.04),
    new THREE.Vector2(0.055, 0.1),
    new THREE.Vector2(0.085, 0.16), // turned knop
    new THREE.Vector2(0.055, 0.21),
    new THREE.Vector2(0.24, 0.26),
    new THREE.Vector2(0.325, 0.37),
    new THREE.Vector2(0.335, 0.46),
    new THREE.Vector2(0.31, 0.47),
  ];
  const urnGeo = new THREE.LatheGeometry(urnProfile, 36);
  const urn = new THREE.Mesh(urnGeo, goldMat);
  g.add(urn);
  disposables.push(urnGeo);

  const rimY = 0.46;

  // Core volume: 1 white hydrangea dome
  const hyd = makeHydrangea(pal, rand, 1.35);
  hyd.position.set(0, rimY + 0.24, 0);
  g.add(hyd);

  // 6 sculpted ivory & blush garden roses
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25;
    const r = 0.25 + (i % 2) * 0.05;
    const rose = makeGardenRose(pal, i % 3 === 1, 0.92 + (i % 2) * 0.14);
    rose.position.set(Math.cos(a) * r, rimY + 0.16 + (i % 2) * 0.08, Math.sin(a) * r);
    rose.rotation.order = 'YXZ';
    rose.rotation.y = -a + Math.PI * 0.5;
    rose.rotation.x = 0.58;
    g.add(rose);
  }

  // 4 cupped ivory ranunculus tucked nicely in between
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.72;
    const ran = makeRanunculus(pal, 0.9);
    ran.position.set(Math.cos(a) * 0.19, rimY + 0.26, Math.sin(a) * 0.19);
    ran.rotation.order = 'YXZ';
    ran.rotation.y = -a + Math.PI * 0.5;
    ran.rotation.x = 0.42;
    g.add(ran);
  }

  // 2 airy astilbe spires
  for (let i = 0; i < 2; i++) {
    const a = i * Math.PI + 0.55;
    const sp = makeSpire(pal, 0.42, disposables);
    sp.position.set(Math.cos(a) * 0.22, rimY + 0.1, Math.sin(a) * 0.22);
    sp.rotation.z = Math.cos(a) * -0.55;
    sp.rotation.x = Math.sin(a) * 0.45;
    g.add(sp);
  }

  // Cascading eucalyptus & Italian ruscus collar draping softly over the gold rim
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.18;
    const reach = 0.56 + (i % 2) * 0.12;
    const br = makeFoliageBranch(
      pal,
      [
        new THREE.Vector3(Math.cos(a) * 0.12, rimY - 0.02, Math.sin(a) * 0.12),
        new THREE.Vector3(Math.cos(a) * (reach * 0.58), rimY + 0.1, Math.sin(a) * (reach * 0.58)),
        new THREE.Vector3(Math.cos(a) * reach, rimY - 0.12, Math.sin(a) * reach),
      ],
      i % 2 === 0,
      5,
      disposables
    );
    g.add(br);
  }

  return g;
}

export interface TableDecorUpdateState {
  time: number;
  bqAmt: number;
  tableAmt: number;
  chairAmt: number;
  runnerAmt: number;
  placeAmt: number;
  candleAmt: number;
  igniteAmt: number;
}

export interface TableDecorController {
  group: THREE.Group;
  update: (state: TableDecorUpdateState) => void;
}

interface FadeEntry {
  mat: THREE.Material & { opacity: number; transparent: boolean; depthWrite: boolean };
  baseOpacity: number;
  baseTransparent: boolean;
  baseDepthWrite: boolean;
}

interface FadeController {
  set: (alpha: number) => void;
  materials: THREE.Material[];
}

function createFadeController(
  target: THREE.Object3D,
  disposables: Array<{ dispose: () => void }>,
  opts?: { skip?: (obj: THREE.Object3D) => boolean; excludeMats?: Set<THREE.Material> }
): FadeController {
  const entries: FadeEntry[] = [];
  const cache = new Map<THREE.Material, THREE.Material>();

  const cloneMat = (orig: THREE.Material) => {
    const cached = cache.get(orig);
    if (cached) return cached;
    const c = orig.clone();
    cache.set(orig, c);
    disposables.push(c);
    const m = c as THREE.Material & {
      opacity: number;
      transparent: boolean;
      depthWrite: boolean;
    };
    entries.push({
      mat: m,
      baseOpacity: m.opacity ?? 1,
      baseTransparent: m.transparent ?? false,
      baseDepthWrite: m.depthWrite ?? true,
    });
    return c;
  };

  target.traverse((obj) => {
    if (opts?.skip && opts.skip(obj)) return;
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m) => (opts?.excludeMats?.has(m) ? m : cloneMat(m)));
      } else if (obj.material && !opts?.excludeMats?.has(obj.material)) {
        obj.material = cloneMat(obj.material);
      }
    }
  });

  let last = -1;
  const set = (alpha: number) => {
    const a = clamp(alpha);
    if (a === last) return;
    if (Math.abs(a - last) < 0.002 && a !== 0 && a !== 1) return;
    last = a;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      e.mat.opacity = e.baseOpacity * a;
      e.mat.transparent = e.baseTransparent || a < 0.995;
      e.mat.depthWrite = e.baseDepthWrite && a > 0.82;
    }
  };

  set(0);
  return { set, materials: Array.from(cache.values()) };
}

export function createTableDecor(
  scene: THREE.Scene,
  disposables: Array<{ dispose: () => void }>
): TableDecorController {
  const rand = mulberry32(42);
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  const pal = createFloralPalette(disposables);
  const linenTex = createLinenTexture('#e0d5c3', 'rgba(146, 124, 92, 0.12)');
  const menuTex = createMenuTexture();
  const shadowTex = createFloorShadowTexture();
  const flameGlowTex = createFlameGlowTexture();
  disposables.push(linenTex, menuTex, shadowTex, flameGlowTex);

  const tableclothMat = new THREE.MeshPhysicalMaterial({
    color: '#e0d5c3',
    map: linenTex,
    roughness: 0.9,
    metalness: 0,
    sheen: 0.22,
    sheenColor: new THREE.Color('#f4ead8'),
    sheenRoughness: 0.85,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });

  const runnerMat = new THREE.MeshPhysicalMaterial({
    color: '#c7ae87',
    roughness: 0.56,
    metalness: 0.1,
    sheen: 0.48,
    sheenColor: new THREE.Color('#ecdbc0'),
    sheenRoughness: 0.45,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: '#c9a259',
    metalness: 0.88,
    roughness: 0.26,
  });

  const matteGoldMat = new THREE.MeshStandardMaterial({
    color: '#bc9b60',
    metalness: 0.82,
    roughness: 0.34,
  });

  const cushionMat = new THREE.MeshPhysicalMaterial({
    color: '#e2d6c3',
    roughness: 0.86,
    sheen: 0.3,
    sheenColor: new THREE.Color('#f4ead8'),
  });

  const ceramicMat = new THREE.MeshPhysicalMaterial({
    color: '#efe8db',
    roughness: 0.26,
    clearcoat: 0.55,
    clearcoatRoughness: 0.2,
  });

  const menuMat = new THREE.MeshStandardMaterial({
    map: menuTex,
    roughness: 0.78,
  });

  const napkinMat = new THREE.MeshPhysicalMaterial({
    color: '#e3d7c3',
    roughness: 0.88,
    sheen: 0.28,
    sheenColor: new THREE.Color('#f6ecda'),
  });

  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: '#ebe6dc',
    transparent: true,
    opacity: 0.32,
    roughness: 0.06,
    metalness: 0.12,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const vaseGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#eef2f0',
    transparent: true,
    opacity: 0,
    roughness: 0.06,
    metalness: 0.14,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: '#c4d2ce',
    transparent: true,
    opacity: 0,
    roughness: 0.08,
    clearcoat: 0.9,
    depthWrite: false,
  });

  const waxMat = new THREE.MeshPhysicalMaterial({
    color: '#eae0cd',
    roughness: 0.52,
    sheen: 0.22,
    emissive: new THREE.Color('#a46820'),
    emissiveIntensity: 0,
  });

  const votiveGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#cfa968',
    transparent: true,
    opacity: 0.54,
    roughness: 0.22,
    metalness: 0.2,
    emissive: new THREE.Color('#ff9d2e'),
    emissiveIntensity: 0,
    depthWrite: false,
  });

  const floorMat = new THREE.MeshStandardMaterial({
    color: '#181411',
    roughness: 0.72,
    metalness: 0.1,
    transparent: true,
    opacity: 0,
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  const runnerEndMat = runnerMat.clone();
  disposables.push(
    tableclothMat,
    runnerMat,
    runnerEndMat,
    goldMat,
    matteGoldMat,
    cushionMat,
    ceramicMat,
    menuMat,
    napkinMat,
    crystalMat,
    vaseGlassMat,
    waterMat,
    waxMat,
    votiveGlassMat,
    floorMat,
    shadowMat
  );

  // =========================================================
  // 1. SECTION A: FOOTED CRYSTAL GLASS URN VASE (H 26cm x Ø 16cm)
  // =========================================================
  const vaseGroup = new THREE.Group();
  root.add(vaseGroup);

  const vaseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.24, 0.0), // flared pedestal foot
    new THREE.Vector2(0.21, 0.032),
    new THREE.Vector2(0.085, 0.095),
    new THREE.Vector2(0.118, 0.165), // sculptural crystal knop
    new THREE.Vector2(0.08, 0.225),
    new THREE.Vector2(0.22, 0.34), // graceful rounded goblet belly
    new THREE.Vector2(0.29, 0.56),
    new THREE.Vector2(0.26, 0.78), // gentle waist beneath lip
    new THREE.Vector2(0.305, VASE_H), // flared opening Ø ~17cm
  ];
  const vaseGeo = new THREE.LatheGeometry(vaseProfile, 48);
  const vaseMesh = new THREE.Mesh(vaseGeo, vaseGlassMat);
  vaseMesh.position.y = TABLE_TOP_Y;
  vaseGroup.add(vaseMesh);

  const vaseRimGeo = new THREE.TorusGeometry(0.305, 0.008, 12, 48);
  vaseRimGeo.rotateX(Math.PI / 2);
  const vaseRim = new THREE.Mesh(vaseRimGeo, goldMat);
  vaseRim.position.y = VASE_RIM_Y;
  vaseGroup.add(vaseRim);

  const vaseFootRingGeo = new THREE.TorusGeometry(0.24, 0.009, 12, 48);
  vaseFootRingGeo.rotateX(Math.PI / 2);
  const vaseFootRing = new THREE.Mesh(vaseFootRingGeo, goldMat);
  vaseFootRing.position.y = TABLE_TOP_Y + 0.01;
  vaseGroup.add(vaseFootRing);

  // Crystal water body inside the goblet bowl (starts above the pedestal stem!)
  const waterGeo = new THREE.CylinderGeometry(0.268, 0.22, 0.39, 36);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = TABLE_TOP_Y + 0.49;
  vaseGroup.add(waterMesh);

  const meniscusGeo = new THREE.RingGeometry(0.08, 0.268, 36);
  meniscusGeo.rotateX(-Math.PI / 2);
  const meniscus = new THREE.Mesh(meniscusGeo, crystalMat);
  meniscus.position.y = WATER_TOP_Y;
  vaseGroup.add(meniscus);

  // Spiral hand-tied stems visible gracefully through the clear crystal glass
  for (let s = 0; s < 14; s++) {
    const a = (s / 14) * Math.PI * 2;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a + 1.1) * 0.14, TABLE_TOP_Y + 0.31, Math.sin(a + 1.1) * 0.14),
      new THREE.Vector3(Math.cos(a + 0.5) * 0.09, TABLE_TOP_Y + 0.56, Math.sin(a + 0.5) * 0.09),
      new THREE.Vector3(Math.cos(a) * 0.18, VASE_RIM_Y + 0.05, Math.sin(a) * 0.18),
    ]);
    const stGeo = new THREE.TubeGeometry(curve, 10, 0.01, 5, false);
    disposables.push(stGeo);
    vaseGroup.add(new THREE.Mesh(stGeo, pal.stem));
  }

  disposables.push(vaseGeo, vaseRimGeo, vaseFootRingGeo, waterGeo, meniscusGeo);
  const vaseFade = createFadeController(vaseGroup, disposables, {
    excludeMats: new Set<THREE.Material>([vaseGlassMat, waterMat]),
  });

  // =========================================================
  // 2. SECTION A: LUSH 4-TIER CENTRAL BOUQUET (H 60cm, W 52cm)
  // =========================================================
  interface BouquetPart {
    group: THREE.Group;
    fade: FadeController;
    startOffset: THREE.Vector3;
    delay: number;
    phase: number;
  }
  const bouquetParts: BouquetPart[] = [];

  const registerPart = (
    obj: THREE.Object3D,
    tx: number,
    ty: number,
    tz: number,
    rx: number,
    ry: number,
    rz: number,
    delay: number
  ) => {
    const wrap = new THREE.Group();
    obj.position.set(tx, ty, tz);
    obj.rotation.order = 'YXZ';
    obj.rotation.set(rx, ry, rz);
    wrap.add(obj);
    root.add(wrap);
    const fade = createFadeController(wrap, disposables);
    const dirA = Math.atan2(tz, tx || 0.01);
    bouquetParts.push({
      group: wrap,
      fade,
      startOffset: new THREE.Vector3(Math.cos(dirA) * 0.65, 0.72, Math.sin(dirA) * 0.65),
      delay,
      phase: bouquetParts.length * 0.93,
    });
  };

  // Tier 1: 3 full white Hydrangea masses framing the center volume
  [
    { a: 0.35, r: 0.36, y: 0.24, s: 1.48 },
    { a: 2.45, r: 0.38, y: 0.2, s: 1.44 },
    { a: 4.55, r: 0.36, y: 0.25, s: 1.52 },
  ].forEach((h, i) => {
    const hyd = makeHydrangea(pal, rand, h.s);
    registerPart(
      hyd,
      Math.cos(h.a) * h.r,
      VASE_RIM_Y + h.y,
      Math.sin(h.a) * h.r,
      0.35,
      -h.a,
      0,
      0.04 + i * 0.05
    );
  });

  // Tier 1: 11 companion O'Hara garden roses (ivory & soft blush-peach matching reference photo)
  for (let i = 0; i < 11; i++) {
    const ring = i < 5 ? 0 : 1;
    const j = ring === 0 ? i : i - 5;
    const count = ring === 0 ? 5 : 6;
    const a = (j / count) * Math.PI * 2 + ring * 0.52 + 0.15;
    const r = ring === 0 ? 0.28 : 0.48;
    const y = ring === 0 ? 0.39 : 0.18 + (j % 2) * 0.08;
    const rose = makeGardenRose(pal, i % 3 === 1, ring === 0 ? 1.12 : 1.04);
    registerPart(
      rose,
      Math.cos(a) * r,
      VASE_RIM_Y + y,
      Math.sin(a) * r,
      ring === 0 ? 0.44 : 0.72,
      -a + Math.PI * 0.5,
      0,
      0.08 + i * 0.032
    );
  }

  // Tier 2: 8 tight-swirled ivory ranunculus accents
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.42;
    const r = i % 2 === 0 ? 0.38 : 0.56;
    const y = i % 2 === 0 ? 0.46 : 0.26;
    const ran = makeRanunculus(pal, 0.96 + (i % 3) * 0.08);
    registerPart(
      ran,
      Math.cos(a) * r,
      VASE_RIM_Y + y,
      Math.sin(a) * r,
      i % 2 === 0 ? 0.38 : 0.65,
      -a + Math.PI * 0.5,
      0,
      0.16 + i * 0.028
    );
  }

  // Tier 3: 5 airy white Astilbe/Delphinium spires breaking the dome line gracefully
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.28;
    const spire = makeSpire(pal, 0.76 + (i % 2) * 0.14, disposables);
    registerPart(
      spire,
      Math.cos(a) * 0.24,
      VASE_RIM_Y + 0.22,
      Math.sin(a) * 0.24,
      Math.sin(a) * 0.52,
      0,
      Math.cos(a) * -0.52,
      0.24 + i * 0.04
    );
  }

  // Tier 4: 12 arching eucalyptus & trailing Italian ruscus foliage branches cascading below rim
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.12;
    const reach = 0.74 + (i % 3) * 0.15;
    const drop = i % 2 === 0 ? -0.22 : 0.04;
    const br = makeFoliageBranch(
      pal,
      [
        new THREE.Vector3(Math.cos(a) * 0.1, VASE_RIM_Y - 0.04, Math.sin(a) * 0.1),
        new THREE.Vector3(Math.cos(a) * (reach * 0.55), VASE_RIM_Y + 0.22, Math.sin(a) * (reach * 0.55)),
        new THREE.Vector3(Math.cos(a) * reach, VASE_RIM_Y + drop, Math.sin(a) * reach),
      ],
      i % 2 === 0,
      6,
      disposables
    );
    registerPart(br, 0, 0, 0, 0, 0, 0, 0.12 + i * 0.025);
  }

  // =========================================================
  // 3. LONG IVORY BANQUET TABLE, GROUNDED FLOOR & SHADOW
  // =========================================================
  const tableGroup = new THREE.Group();
  root.add(tableGroup);

  const floorGeo = new THREE.CircleGeometry(18, 64);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = FLOOR_Y;
  root.add(floor);

  const shadowGeo = new THREE.PlaneGeometry(TABLE_LEN + 4.8, TABLE_DEPTH + 4.6);
  shadowGeo.rotateX(-Math.PI / 2);
  const floorShadow = new THREE.Mesh(shadowGeo, shadowMat);
  floorShadow.position.y = FLOOR_Y + 0.012;
  root.add(floorShadow);
  disposables.push(floorGeo, shadowGeo);

  const tableTopGeo = new THREE.BoxGeometry(TABLE_LEN, 0.09, TABLE_DEPTH);
  const tableTop = new THREE.Mesh(tableTopGeo, tableclothMat);
  tableTop.position.y = TABLE_TOP_Y - 0.045;
  tableGroup.add(tableTop);
  disposables.push(tableTopGeo);

  const frontSkirt = createTailoredSkirt(TABLE_LEN, TABLE_H, 68, 10, 0.048, tableclothMat, disposables);
  frontSkirt.position.set(0, TABLE_TOP_Y - TABLE_H * 0.5, TABLE_DEPTH * 0.5);
  tableGroup.add(frontSkirt);

  const backSkirt = createTailoredSkirt(TABLE_LEN, TABLE_H, 68, 10, 0.048, tableclothMat, disposables);
  backSkirt.rotation.y = Math.PI;
  backSkirt.position.set(0, TABLE_TOP_Y - TABLE_H * 0.5, -TABLE_DEPTH * 0.5);
  tableGroup.add(backSkirt);

  const rightSkirt = createTailoredSkirt(TABLE_DEPTH, TABLE_H, 26, 4, 0.045, tableclothMat, disposables);
  rightSkirt.rotation.y = Math.PI * 0.5;
  rightSkirt.position.set(TABLE_LEN * 0.5, TABLE_TOP_Y - TABLE_H * 0.5, 0);
  tableGroup.add(rightSkirt);

  const leftSkirt = createTailoredSkirt(TABLE_DEPTH, TABLE_H, 26, 4, 0.045, tableclothMat, disposables);
  leftSkirt.rotation.y = -Math.PI * 0.5;
  leftSkirt.position.set(-TABLE_LEN * 0.5, TABLE_TOP_Y - TABLE_H * 0.5, 0);
  tableGroup.add(leftSkirt);

  // =========================================================
  // 4. EIGHT BLUEPRINT-ACCURATE GOLD OVAL-BACK CHAIRS (60 cm c-to-c)
  // =========================================================
  const chairs: Array<{
    group: THREE.Group;
    fade: FadeController;
    baseZ: number;
    side: number;
    delay: number;
  }> = [];
  const seatXs = [-90 * CM, -30 * CM, 30 * CM, 90 * CM]; // -3.24, -1.08, 1.08, 3.24

  seatXs.forEach((sx, xi) => {
    [1, -1].forEach((side, si) => {
      const ch = buildGoldOvalChair(goldMat, cushionMat, disposables);
      const baseZ = side * (TABLE_DEPTH * 0.5 + 24 * CM); // Tucked comfortably beneath edge
      ch.position.set(sx, 0, baseZ);
      ch.rotation.y = side === 1 ? Math.PI : 0;
      root.add(ch);
      const fade = createFadeController(ch, disposables);
      const rank = Math.abs(sx) < 2 ? 0 : 1;
      chairs.push({
        group: ch,
        fade,
        baseZ,
        side,
        delay: rank * 0.16 + xi * 0.035 + si * 0.04,
      });
    });
  });

  // =========================================================
  // 5. RUNNER (W 26cm), LUSH GARLAND & 2 FLANKING GOLD COMPOTES
  // =========================================================
  const runnerGroup = new THREE.Group();
  root.add(runnerGroup);

  const runnerW = 28 * CM; // 1.0
  const runnerGeo = new THREE.PlaneGeometry(TABLE_LEN + 0.04, runnerW, 64, 14);
  runnerGeo.rotateX(-Math.PI / 2);
  const rPos = runnerGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i);
    const z = rPos.getZ(i);
    const zN = z / (runnerW * 0.5);
    rPos.setY(i, 0.015 + Math.sin(zN * Math.PI * 4 + x * 0.7) * 0.012);
  }
  runnerGeo.computeVertexNormals();
  disposables.push(runnerGeo);
  const runnerTop = new THREE.Mesh(runnerGeo, runnerMat);
  runnerTop.position.y = TABLE_TOP_Y;
  runnerGroup.add(runnerTop);

  // Clean overhanging champagne runner ends matching Side Elevation
  const runnerEndR = createTailoredSkirt(runnerW, 38 * CM, 18, 2, 0.036, runnerEndMat, disposables);
  runnerEndR.rotation.y = Math.PI * 0.5;
  runnerEndR.position.set(TABLE_LEN * 0.5 + 0.045, TABLE_TOP_Y - 19 * CM, 0);
  root.add(runnerEndR);

  const runnerEndL = createTailoredSkirt(runnerW, 38 * CM, 18, 2, 0.036, runnerEndMat, disposables);
  runnerEndL.rotation.y = -Math.PI * 0.5;
  runnerEndL.position.set(-TABLE_LEN * 0.5 - 0.045, TABLE_TOP_Y - 19 * CM, 0);
  root.add(runnerEndL);

  // Flanking gold compote arrangements (Section B — placed symmetrically at ±60cm = ±2.16)
  const compotes: Array<{ group: THREE.Group; fade: FadeController; delay: number }> = [];
  [-60 * CM, 60 * CM].forEach((cx, ci) => {
    const comp = buildCompoteBouquet(goldMat, pal, rand, disposables);
    comp.position.set(cx, TABLE_TOP_Y + 0.012, 0);
    root.add(comp);
    compotes.push({
      group: comp,
      fade: createFadeController(comp, disposables),
      delay: 0.18 + ci * 0.12,
    });
  });

  // Section C: Lush continuous Italian ruscus + silver dollar eucalyptus + 12 spray rose clusters
  // Bucketed into 4 symmetric distance zones so foliage blooms smoothly outward from center
  const garlandGroup = new THREE.Group();
  root.add(garlandGroup);
  const garlandZoneCount = 4;
  const garlandZones = Array.from({ length: garlandZoneCount }, (_, zi) => {
    const zg = new THREE.Group();
    garlandGroup.add(zg);
    return { group: zg, delay: 0.18 + zi * 0.12, fade: null as unknown as FadeController };
  });
  for (let i = 0; i < 64; i++) {
    const gx = lerp(-TABLE_LEN * 0.48, TABLE_LEN * 0.48, i / 63);
    if (Math.abs(gx) < 0.34) continue; // Clearance for central footed vase
    const distN = clamp(Math.abs(gx) / (TABLE_LEN * 0.48));
    const zoneIdx = Math.min(garlandZoneCount - 1, Math.floor(distN * garlandZoneCount));
    const zg = garlandZones[zoneIdx].group;
    const gz = Math.sin(gx * 1.9 + i * 0.3) * 0.24;
    const isEuc = i % 2 === 0;
    const lf = new THREE.Mesh(
      isEuc ? pal.eucLeafGeo : pal.ruscusLeafGeo,
      isEuc ? pal.eucalyptus : pal.ruscus
    );
    lf.position.set(gx, TABLE_TOP_Y + 0.04 + (i % 3) * 0.015, gz);
    lf.rotation.set(-Math.PI * 0.44 + (i % 3) * 0.08, i * 1.25, (i % 2 === 0 ? 1 : -1) * 0.2);
    lf.scale.setScalar(1.0 + (i % 4) * 0.14);
    zg.add(lf);

    // 12 ivory & blush spray rose accents tucked along the garland
    if (i % 5 === 2 && Math.abs(Math.abs(gx) - 60 * CM) > 0.38) {
      const mini = makeGardenRose(pal, i % 10 === 2, 0.56);
      mini.position.set(gx, TABLE_TOP_Y + 0.08, gz * 0.65);
      zg.add(mini);
    }
  }
  garlandZones.forEach((z) => {
    z.fade = createFadeController(z.group, disposables);
  });

  // =========================================================
  // 6. EIGHT PLACE SETTINGS (Detail C: Ø 33cm Charger, Menu, Gold Flatware, Twin Glasses)
  // =========================================================
  const placeSettings: Array<{ group: THREE.Group; fade: FadeController; delay: number }> = [];

  const chargerGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.32, 0.004),
      new THREE.Vector2(0.46, 0.02),
      new THREE.Vector2(0.58, 0.04),
      new THREE.Vector2(0.58, 0.03),
    ],
    40
  );
  const dinnerGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, 0.012),
      new THREE.Vector2(0.28, 0.018),
      new THREE.Vector2(0.38, 0.046),
      new THREE.Vector2(0.44, 0.056),
    ],
    36
  );
  const plateRimGeo = new THREE.TorusGeometry(0.44, 0.006, 8, 36);
  plateRimGeo.rotateX(Math.PI / 2);
  const napGeo = new THREE.BoxGeometry(0.32, 0.036, 0.48);
  const menuGeo = new THREE.BoxGeometry(0.24, 0.006, 0.36);

  const handleGeo = new THREE.BoxGeometry(0.024, 0.009, 0.54);
  const bladeGeo = new THREE.BoxGeometry(0.032, 0.006, 0.24);
  const spoonGeo = new THREE.SphereGeometry(0.042, 8, 6);
  spoonGeo.scale(0.82, 0.24, 1.32);

  const gobletGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.095, 0.0),
      new THREE.Vector2(0.014, 0.02),
      new THREE.Vector2(0.012, 0.24),
      new THREE.Vector2(0.092, 0.34),
      new THREE.Vector2(0.112, 0.48),
      new THREE.Vector2(0.09, 0.6),
    ],
    22
  );
  const gobletRimGeo = new THREE.TorusGeometry(0.09, 0.004, 8, 22);
  gobletRimGeo.rotateX(Math.PI / 2);

  const fluteGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.075, 0.0),
      new THREE.Vector2(0.012, 0.018),
      new THREE.Vector2(0.01, 0.28),
      new THREE.Vector2(0.048, 0.36),
      new THREE.Vector2(0.056, 0.62),
      new THREE.Vector2(0.048, 0.72),
    ],
    18
  );

  disposables.push(
    chargerGeo,
    dinnerGeo,
    plateRimGeo,
    napGeo,
    menuGeo,
    handleGeo,
    bladeGeo,
    spoonGeo,
    gobletGeo,
    gobletRimGeo,
    fluteGeo
  );

  seatXs.forEach((sx, xi) => {
    [1, -1].forEach((side, si) => {
      const sg = new THREE.Group();
      const sz = side * (TABLE_DEPTH * 0.5 - 24 * CM);
      sg.position.set(sx, TABLE_TOP_Y, sz);
      if (side === -1) sg.rotation.y = Math.PI;

      const charger = new THREE.Mesh(chargerGeo, goldMat);
      charger.position.y = 0.008;
      const dinner = new THREE.Mesh(dinnerGeo, ceramicMat);
      dinner.position.y = 0.01;
      const rim = new THREE.Mesh(plateRimGeo, goldMat);
      rim.position.y = 0.066;
      const nap = new THREE.Mesh(napGeo, napkinMat);
      nap.position.set(0, 0.072, 0);
      const menu = new THREE.Mesh(menuGeo, menuMat);
      menu.position.set(0, 0.095, 0);

      // Left forks, right knife + soup spoon (Detail C)
      const fork1 = new THREE.Mesh(handleGeo, goldMat);
      fork1.position.set(-0.68, 0.014, 0.02);
      const fork2 = new THREE.Mesh(handleGeo, goldMat);
      fork2.position.set(-0.76, 0.014, 0.05);
      fork2.scale.z = 0.86;
      const knife = new THREE.Mesh(handleGeo, goldMat);
      knife.position.set(0.68, 0.014, 0.02);
      const blade = new THREE.Mesh(bladeGeo, goldMat);
      blade.position.set(0.68, 0.018, -0.14);
      const spoonHandle = new THREE.Mesh(handleGeo, goldMat);
      spoonHandle.position.set(0.77, 0.014, 0.06);
      spoonHandle.scale.z = 0.84;
      const spoonBowl = new THREE.Mesh(spoonGeo, goldMat);
      spoonBowl.position.set(0.77, 0.018, -0.16);

      // Twin crystal stemmed glasses at upper-right
      const goblet = new THREE.Mesh(gobletGeo, crystalMat);
      goblet.position.set(0.42, 0.008, -0.44);
      const gRim = new THREE.Mesh(gobletRimGeo, matteGoldMat);
      gRim.position.set(0.42, 0.608, -0.44);
      const flute = new THREE.Mesh(fluteGeo, crystalMat);
      flute.position.set(0.62, 0.008, -0.34);

      sg.add(charger, dinner, rim, nap, menu, fork1, fork2, knife, blade, spoonHandle, spoonBowl, goblet, gRim, flute);
      root.add(sg);

      const rank = Math.abs(sx) < 2 ? 0 : 1;
      placeSettings.push({
        group: sg,
        fade: createFadeController(sg, disposables),
        delay: rank * 0.16 + (xi % 2) * 0.05 + si * 0.04,
      });
    });
  });

  // =========================================================
  // 7. DETAIL D: 8 TAPER CANDLES (38/42/46 cm) & 8 LOW VOTIVES (6.5 cm)
  // =========================================================
  interface CandleItem {
    group: THREE.Group;
    fade: FadeController;
    warmMat: THREE.MeshPhysicalMaterial;
    warmBase: number;
    flame: THREE.Mesh;
    glow: THREE.Sprite;
    delay: number;
    phase: number;
  }
  const candles: CandleItem[] = [];

  const holderGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.11, 0),
      new THREE.Vector2(0.08, 0.024),
      new THREE.Vector2(0.02, 0.07),
      new THREE.Vector2(0.018, 0.44),
      new THREE.Vector2(0.054, 0.49),
      new THREE.Vector2(0.042, 0.56),
    ],
    22
  );
  const taperGeo = new THREE.CylinderGeometry(0.024, 0.032, 0.88, 14);
  const votiveGeo = new THREE.CylinderGeometry(0.095, 0.082, 6.5 * CM, 16);
  const flameGeo = new THREE.ConeGeometry(0.03, 0.12, 10);
  flameGeo.translate(0, 0.06, 0);

  const flameMat = new THREE.MeshBasicMaterial({ color: '#ffdb88' });
  const glowMatBase = new THREE.SpriteMaterial({
    map: flameGlowTex,
    color: '#ffba52',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  disposables.push(holderGeo, taperGeo, votiveGeo, flameGeo, flameMat, glowMatBase);

  const taperSpecs = [
    { x: -1.16, z: -0.22, h: 46 * CM, delay: 0.04 },
    { x: 1.16, z: 0.22, h: 42 * CM, delay: 0.08 },
    { x: -1.62, z: 0.24, h: 38 * CM, delay: 0.12 },
    { x: 1.62, z: -0.24, h: 46 * CM, delay: 0.16 },
    { x: -2.92, z: -0.2, h: 42 * CM, delay: 0.22 },
    { x: 2.92, z: 0.2, h: 38 * CM, delay: 0.26 },
    { x: -3.72, z: 0.18, h: 46 * CM, delay: 0.3 },
    { x: 3.72, z: -0.18, h: 42 * CM, delay: 0.34 },
  ];

  taperSpecs.forEach((sp, i) => {
    const cg = new THREE.Group();
    cg.position.set(sp.x, TABLE_TOP_Y + 0.012, sp.z);
    const sY = sp.h / 1.44;
    const holder = new THREE.Mesh(holderGeo, goldMat);
    holder.scale.y = sY;
    const taper = new THREE.Mesh(taperGeo, waxMat);
    taper.position.y = 0.54 * sY + 0.43;
    const flameY = 0.54 * sY + 0.88;
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.y = flameY;
    const gMat = glowMatBase.clone();
    disposables.push(gMat);
    const glow = new THREE.Sprite(gMat);
    glow.position.y = flameY + 0.05;
    glow.scale.setScalar(0.5);
    cg.add(holder, taper, flame, glow);
    root.add(cg);
    const fade = createFadeController(cg, disposables, {
      skip: (obj) => obj === flame || obj === glow,
    });
    candles.push({
      group: cg,
      fade,
      warmMat: taper.material as THREE.MeshPhysicalMaterial,
      warmBase: 0.22,
      flame,
      glow,
      delay: sp.delay,
      phase: i * 1.41,
    });
  });

  const votiveSpecs = [
    { x: -0.78, z: 0.26, delay: 0.08 },
    { x: 0.78, z: -0.24, delay: 0.12 },
    { x: -1.86, z: -0.26, delay: 0.18 },
    { x: 1.86, z: 0.26, delay: 0.22 },
    { x: -2.68, z: 0.22, delay: 0.26 },
    { x: 2.68, z: -0.22, delay: 0.3 },
    { x: -3.45, z: -0.18, delay: 0.34 },
    { x: 3.45, z: 0.18, delay: 0.38 },
  ];

  votiveSpecs.forEach((sp, i) => {
    const vg = new THREE.Group();
    vg.position.set(sp.x, TABLE_TOP_Y + 0.012, sp.z);
    const cup = new THREE.Mesh(votiveGeo, votiveGlassMat);
    cup.position.y = 3.25 * CM;
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.y = 0.16;
    flame.scale.setScalar(0.7);
    const gMat = glowMatBase.clone();
    disposables.push(gMat);
    const glow = new THREE.Sprite(gMat);
    glow.position.y = 0.2;
    glow.scale.setScalar(0.38);
    vg.add(cup, flame, glow);
    root.add(vg);
    const fade = createFadeController(vg, disposables, {
      skip: (obj) => obj === flame || obj === glow,
    });
    candles.push({
      group: vg,
      fade,
      warmMat: cup.material as THREE.MeshPhysicalMaterial,
      warmBase: 0.72,
      flame,
      glow,
      delay: sp.delay,
      phase: i * 1.9 + 0.6,
    });
  });

  // Warm flickering candlelight pools across the Ivory & Gold banquet scene
  const candleLightL = new THREE.PointLight('#ffc872', 0, 14, 1.6);
  candleLightL.position.set(-2.3, TABLE_TOP_Y + 1.5, 0.3);
  const candleLightR = new THREE.PointLight('#ffc872', 0, 14, 1.6);
  candleLightR.position.set(2.3, TABLE_TOP_Y + 1.5, -0.2);
  const candleLightC = new THREE.PointLight('#ffd28c', 0, 10, 1.6);
  candleLightC.position.set(0, TABLE_TOP_Y + 1.35, 0.7);
  root.add(candleLightL, candleLightR, candleLightC);

  // =========================================================
  // UPDATE / SILKY CHOREOGRAPHED TRANSITIONS
  // =========================================================
  const update = ({
    time,
    bqAmt,
    tableAmt,
    chairAmt,
    runnerAmt,
    placeAmt,
    candleAmt,
    igniteAmt,
  }: TableDecorUpdateState) => {
    const active = bqAmt > 0.002 || tableAmt > 0.002;
    root.visible = active;
    if (!active) return;

    // 1. Footed crystal urn vase (glass, water, gold rims & spiral stems) fades smoothly together
    const vaseE = easeInOutCubic(smooth(0.0, 0.42, bqAmt));
    vaseGroup.visible = vaseE > 0.004;
    vaseGroup.position.y = (1 - vaseE) * -0.28;
    vaseGlassMat.opacity = 0.3 * vaseE;
    waterMat.opacity = 0.24 * vaseE;
    vaseFade.set(vaseE);

    // 2. 4-tier central bouquet fades & glides gracefully into the vase
    bouquetParts.forEach((item) => {
      const t = clamp((bqAmt - item.delay) / 0.54);
      const alpha = easeInOutCubic(t);
      const move = easeOutCubic(t);
      item.group.visible = alpha > 0.004;
      if (!item.group.visible) return;
      item.fade.set(alpha);
      const sway = Math.sin(time * 0.75 + item.phase) * 0.01 * move;
      item.group.position.set(
        lerp(item.startOffset.x, 0, move),
        lerp(item.startOffset.y, 0, move),
        lerp(item.startOffset.z, 0, move)
      );
      item.group.rotation.set(sway, 0, sway * 0.6);
      item.group.scale.setScalar(lerp(0.86, 1, move));
    });

    // 3. Soft floor, contact shadow & tailored linen tablecloth fade in gently
    const tblE = easeInOutCubic(tableAmt);
    tableGroup.visible = tblE > 0.004;
    tableGroup.position.y = (1 - tblE) * -0.18;
    tableclothMat.opacity = tblE;
    tableclothMat.transparent = tblE < 0.995;
    tableclothMat.depthWrite = tblE > 0.78;
    floor.visible = tblE > 0.004;
    floorShadow.visible = tblE > 0.004;
    floorMat.opacity = easeInOutCubic(smooth(0.0, 0.78, tblE));
    floorMat.transparent = floorMat.opacity < 0.995;
    shadowMat.opacity = easeInOutCubic(smooth(0.14, 0.92, tblE)) * 0.88;

    // 4. Blueprint-proportioned gold oval-back chairs fade & glide softly into place
    chairs.forEach(({ group, fade, baseZ, side, delay }) => {
      const t = clamp((chairAmt - delay) / 0.58);
      const alpha = easeInOutCubic(t);
      const move = easeOutCubic(t);
      group.visible = alpha > 0.004;
      if (!group.visible) return;
      fade.set(alpha);
      group.position.z = baseZ + side * (1 - move) * 0.48;
      group.position.y = (1 - move) * -0.1;
      group.scale.setScalar(lerp(0.96, 1, move));
    });

    // 5. Champagne runner unfurls outward & overhangs ends smoothly with soft opacity fade
    const runE = easeInOutCubic(clamp(runnerAmt * 1.18));
    const runDropE = easeInOutCubic(clamp((runnerAmt - 0.48) / 0.52));
    runnerGroup.visible = runE > 0.004;
    runnerGroup.scale.set(Math.max(0.001, runE), 1, 1);
    const runOp = easeInOutCubic(smooth(0.0, 0.44, runnerAmt));
    runnerMat.opacity = runOp;
    runnerMat.transparent = runOp < 0.995;

    const endOp = easeInOutCubic(smooth(0.42, 0.88, runnerAmt));
    runnerEndR.visible = endOp > 0.004;
    runnerEndL.visible = endOp > 0.004;
    runnerEndMat.opacity = endOp;
    runnerEndMat.transparent = endOp < 0.995;
    runnerEndR.scale.set(1, Math.max(0.001, lerp(0.25, 1, runDropE)), 1);
    runnerEndL.scale.set(1, Math.max(0.001, lerp(0.25, 1, runDropE)), 1);
    runnerEndR.position.y = TABLE_TOP_Y - 19 * CM * lerp(0.25, 1, runDropE);
    runnerEndL.position.y = TABLE_TOP_Y - 19 * CM * lerp(0.25, 1, runDropE);

    // Garland blooms outward in 4 silky distance waves from the center urn vase
    garlandGroup.visible = runnerAmt > 0.14;
    if (garlandGroup.visible) {
      garlandZones.forEach((z) => {
        const t = clamp((runnerAmt - z.delay) / 0.46);
        const alpha = easeInOutCubic(t);
        const move = easeOutCubic(t);
        z.group.visible = alpha > 0.004;
        if (!z.group.visible) return;
        z.fade.set(alpha);
        z.group.position.y = (1 - move) * 0.08;
      });
    }

    // Flanking gold compotes fade & settle gracefully onto the runner
    compotes.forEach(({ group, fade, delay }) => {
      const t = clamp((runnerAmt - delay) / 0.56);
      const alpha = easeInOutCubic(t);
      const move = easeOutCubic(t);
      group.visible = alpha > 0.004;
      if (!group.visible) return;
      fade.set(alpha);
      group.position.y = TABLE_TOP_Y + 0.012 + (1 - move) * 0.16;
      group.scale.setScalar(lerp(0.92, 1, move));
    });

    // 6. Place settings fade & settle quietly from center outward
    placeSettings.forEach(({ group, fade, delay }) => {
      const t = clamp((placeAmt - delay) / 0.56);
      const alpha = easeInOutCubic(t);
      const move = easeOutCubic(t);
      group.visible = alpha > 0.004;
      if (!group.visible) return;
      fade.set(alpha);
      group.position.y = TABLE_TOP_Y + (1 - move) * 0.14;
      group.scale.setScalar(lerp(0.94, 1, move));
    });

    // 7. Taper candles & amber votives fade in gently before igniting in warm waves
    let litTotal = 0;
    candles.forEach(({ group, fade, warmMat, warmBase, flame, glow, delay, phase }) => {
      const t = clamp((candleAmt - delay) / 0.52);
      const alpha = easeInOutCubic(t);
      const move = easeOutCubic(t);
      group.visible = alpha > 0.004;
      if (!group.visible) return;
      fade.set(alpha);
      group.position.y = TABLE_TOP_Y + 0.012 + (1 - move) * 0.12;
      group.scale.setScalar(lerp(0.93, 1, move));

      const lit = easeInOutCubic(smooth(delay, delay + 0.34, igniteAmt)) * alpha;
      litTotal += lit;
      warmMat.emissiveIntensity = lit * warmBase;
      const flick =
        0.9 + Math.sin(time * 9.2 + phase) * 0.1 + Math.sin(time * 16.4 + phase * 2.1) * 0.06;
      flame.visible = lit > 0.02;
      flame.scale.set(lit * 0.9, Math.max(0.01, lit * flick), lit * 0.9);
      flame.rotation.z = Math.sin(time * 6.2 + phase) * 0.1;
      (glow.material as THREE.SpriteMaterial).opacity = lit * 0.58 * flick;
      glow.scale.setScalar(lerp(0.2, 0.46, lit) * (0.94 + flick * 0.1));
    });

    const avgLit = litTotal / Math.max(1, candles.length);
    candleLightL.intensity = avgLit * 2.1 * (0.94 + Math.sin(time * 7.2) * 0.06);
    candleLightR.intensity = avgLit * 2.1 * (0.94 + Math.sin(time * 6.6 + 1.4) * 0.06);
    candleLightC.intensity = avgLit * 1.15 * (0.94 + Math.sin(time * 5.8 + 0.7) * 0.06);
  };

  return { group: root, update };
}
