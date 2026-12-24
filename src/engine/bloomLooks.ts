import * as THREE from 'three';

export interface BloomLook {
  len: number;
  wid: number;
  round: number;
  cup: number;
  curl: number;
  roll: number;
  ripple: number;
  base: THREE.Color;
  mid: THREE.Color;
  tip: THREE.Color;
  sheen: THREE.Color;
  glowCol: THREE.Color;
  glowAmt: number;
  vein: number;
  rim: number;
  rough: number;
  irid: number;
  skyTop: THREE.Color;
  skyBot: THREE.Color;
  skyGlow: THREE.Color;
  neb: number;
  stars: number;
  fogD: number;
  key: THREE.Color;
  keyI: number;
  rimC: THREE.Color;
  rimI: number;
  coreC: THREE.Color;
  coreI: number;
  hemiI: number;
  polA: THREE.Color;
  polB: THREE.Color;
  polOp: number;
  polSize: number;
  bloom: number;
  halo: THREE.Color;
  haloOp: number;
  water: number;
  stemCol: THREE.Color;
  stemEm: THREE.Color;
  stemEmI: number;
  fil: THREE.Color;
  filEmI: number;
  accent: THREE.Color;
}

type LookDef = {
  [K in keyof BloomLook]: BloomLook[K] extends THREE.Color ? string : number;
};

function makeLook(def: LookDef): BloomLook {
  return {
    len: def.len,
    wid: def.wid,
    round: def.round,
    cup: def.cup,
    curl: def.curl,
    roll: def.roll,
    ripple: def.ripple,
    base: new THREE.Color(def.base),
    mid: new THREE.Color(def.mid),
    tip: new THREE.Color(def.tip),
    sheen: new THREE.Color(def.sheen),
    glowCol: new THREE.Color(def.glowCol),
    glowAmt: def.glowAmt,
    vein: def.vein,
    rim: def.rim,
    rough: def.rough,
    irid: def.irid,
    skyTop: new THREE.Color(def.skyTop),
    skyBot: new THREE.Color(def.skyBot),
    skyGlow: new THREE.Color(def.skyGlow),
    neb: def.neb,
    stars: def.stars,
    fogD: def.fogD,
    key: new THREE.Color(def.key),
    keyI: def.keyI,
    rimC: new THREE.Color(def.rimC),
    rimI: def.rimI,
    coreC: new THREE.Color(def.coreC),
    coreI: def.coreI,
    hemiI: def.hemiI,
    polA: new THREE.Color(def.polA),
    polB: new THREE.Color(def.polB),
    polOp: def.polOp,
    polSize: def.polSize,
    bloom: def.bloom,
    halo: new THREE.Color(def.halo),
    haloOp: def.haloOp,
    water: def.water,
    stemCol: new THREE.Color(def.stemCol),
    stemEm: new THREE.Color(def.stemEm),
    stemEmI: def.stemEmI,
    fil: new THREE.Color(def.fil),
    filEmI: def.filEmI,
    accent: new THREE.Color(def.accent),
  };
}

export const BLOOM_LOOKS: Record<'atelier' | 'bud' | 'rosa' | 'lotus' | 'nova' | 'ivory', BloomLook> = {
  // Yabes Atelier login phase: rich wine-burgundy + soft velvety blush rose (zero blowout)
  atelier: makeLook({
    len: 1.44,
    wid: 0.9,
    round: 1,
    cup: 0.65,
    curl: 0.28,
    roll: 0.42,
    ripple: 0.56,
    base: '#b3627a',
    mid: '#d99eae',
    tip: '#ead0d7',
    sheen: '#edd5db',
    glowCol: '#c96f88',
    glowAmt: 0.0,
    vein: 0.56,
    rim: 0.16,
    rough: 0.68,
    irid: 0,
    skyTop: '#24060f',
    skyBot: '#090205',
    skyGlow: '#5e1024',
    neb: 0.42,
    stars: 0.2,
    fogD: 0.024,
    key: '#fff0e4',
    keyI: 1.28,
    rimC: '#e8a8bc',
    rimI: 1.1,
    coreC: '#f2cf72',
    coreI: 0.45,
    hemiI: 0.36,
    polA: '#e8c468',
    polB: '#dfbbc5',
    polOp: 0.72,
    polSize: 1.0,
    bloom: 0.08,
    halo: '#6e142c',
    haloOp: 0.28,
    water: 0,
    stemCol: '#2e5523',
    stemEm: '#000000',
    stemEmI: 0,
    fil: '#e8c65e',
    filEmI: 0.38,
    accent: '#d9be92',
  }),
  bud: makeLook({
    len: 1.12,
    wid: 0.9,
    round: 1,
    cup: 1.18,
    curl: -0.82,
    roll: 0.1,
    ripple: 0.24,
    base: '#4a0d20',
    mid: '#9e2e4c',
    tip: '#d87a94',
    sheen: '#ebb8c6',
    glowCol: '#d95b7e',
    glowAmt: 0.08,
    vein: 0.48,
    rim: 0.28,
    rough: 0.58,
    irid: 0,
    skyTop: '#24060f',
    skyBot: '#090205',
    skyGlow: '#6e142d',
    neb: 0.5,
    stars: 0.22,
    fogD: 0.025,
    key: '#ffeedf',
    keyI: 1.38,
    rimC: '#e8829e',
    rimI: 1.65,
    coreC: '#f2c872',
    coreI: 0.85,
    hemiI: 0.36,
    polA: '#e8c468',
    polB: '#df8ea4',
    polOp: 0.72,
    polSize: 0.98,
    bloom: 0.18,
    halo: '#8a1a38',
    haloOp: 0.34,
    water: 0,
    stemCol: '#2e5523',
    stemEm: '#000000',
    stemEmI: 0,
    fil: '#e8c65e',
    filEmI: 0.35,
    accent: '#d9be92',
  }),
  // Rosa: deep sculpted burgundy-rose petals with soft warm inner glow & velvet rim halo
  rosa: makeLook({
    len: 1.2,
    wid: 0.92,
    round: 1,
    cup: 0.72,
    curl: 0.35,
    roll: 0.92,
    ripple: 0.55,
    base: '#3a0616',
    mid: '#941f3f',
    tip: '#d6607e',
    sheen: '#efaab9',
    glowCol: '#e06082',
    glowAmt: 0.16,
    vein: 0.42,
    rim: 0.34,
    rough: 0.52,
    irid: 0,
    skyTop: '#260711',
    skyBot: '#080205',
    skyGlow: '#7a1632',
    neb: 0.56,
    stars: 0.22,
    fogD: 0.026,
    key: '#ffece0',
    keyI: 1.48,
    rimC: '#e66c8e',
    rimI: 2.0,
    coreC: '#f0c06c',
    coreI: 1.35,
    hemiI: 0.34,
    polA: '#edd074',
    polB: '#e37694',
    polOp: 0.72,
    polSize: 1.0,
    bloom: 0.24,
    halo: '#8f1b3c',
    haloOp: 0.38,
    water: 0,
    stemCol: '#2e5523',
    stemEm: '#000000',
    stemEmI: 0,
    fil: '#f0ce68',
    filEmI: 0.55,
    accent: '#e08ba2',
  }),
  lotus: makeLook({
    len: 1.42,
    wid: 0.44,
    round: 0,
    cup: 0.56,
    curl: 0.25,
    roll: 0,
    ripple: 0.14,
    base: '#d9c0b8',
    mid: '#c9809c',
    tip: '#b83369',
    sheen: '#e8c2d2',
    glowCol: '#c45e88',
    glowAmt: 0.02,
    vein: 0.32,
    rim: 0.22,
    rough: 0.5,
    irid: 0.12,
    skyTop: '#131824',
    skyBot: '#04060a',
    skyGlow: '#782e52',
    neb: 0.38,
    stars: 0.32,
    fogD: 0.024,
    key: '#fff4e6',
    keyI: 1.35,
    rimC: '#e09bb8',
    rimI: 1.6,
    coreC: '#e8be6a',
    coreI: 1.1,
    hemiI: 0.36,
    polA: '#edd89a',
    polB: '#e088b0',
    polOp: 0.72,
    polSize: 1.0,
    bloom: 0.2,
    halo: '#b8688c',
    haloOp: 0.2,
    water: 1,
    stemCol: '#3a6a2c',
    stemEm: '#000000',
    stemEmI: 0,
    fil: '#f0cc6e',
    filEmI: 0.3,
    accent: '#e8a2bc',
  }),
  nova: makeLook({
    len: 2.1,
    wid: 0.26,
    round: 0,
    cup: 0.4,
    curl: 2.6,
    roll: 0.25,
    ripple: 0.9,
    base: '#180833',
    mid: '#6445e6',
    tip: '#7be4f5',
    sheen: '#c4b8f5',
    glowCol: '#56d2ed',
    glowAmt: 0.65,
    vein: 0.14,
    rim: 0.42,
    rough: 0.34,
    irid: 1,
    skyTop: '#0d0724',
    skyBot: '#020108',
    skyGlow: '#3b2694',
    neb: 0.58,
    stars: 1,
    fogD: 0.018,
    key: '#d0c2f5',
    keyI: 1.4,
    rimC: '#6cd8f5',
    rimI: 2.4,
    coreC: '#7de8f7',
    coreI: 3.0,
    hemiI: 0.28,
    polA: '#7de8f7',
    polB: '#d9c498',
    polOp: 0.9,
    polSize: 1.1,
    bloom: 0.42,
    halo: '#604de0',
    haloOp: 0.24,
    water: 0,
    stemCol: '#1b153f',
    stemEm: '#5cd0eb',
    stemEmI: 0.85,
    fil: '#96e8f5',
    filEmI: 2.0,
    accent: '#8bf4ff',
  }),
  // Ivory & Gold banquet finale: realistic warm cream linen, rich gold accents, zero white blowout
  ivory: makeLook({
    len: 1.24,
    wid: 0.9,
    round: 1,
    cup: 0.72,
    curl: 0.28,
    roll: 0.36,
    ripple: 0.32,
    base: '#9f8266',
    mid: '#cfbca4',
    tip: '#e6d8c4',
    sheen: '#dfd0bc',
    glowCol: '#c9a66b',
    glowAmt: 0.0,
    vein: 0.44,
    rim: 0.14,
    rough: 0.68,
    irid: 0,
    skyTop: '#241c16',
    skyBot: '#100c09',
    skyGlow: '#8f7245',
    neb: 0.38,
    stars: 0.08,
    fogD: 0.012,
    key: '#ffefd6',
    keyI: 1.05,
    rimC: '#e6c592',
    rimI: 0.85,
    coreC: '#d9b56a',
    coreI: 0.28,
    hemiI: 0.42,
    polA: '#e0bd72',
    polB: '#e6d8c4',
    polOp: 0.45,
    polSize: 0.72,
    bloom: 0.08,
    halo: '#8a6b3e',
    haloOp: 0.12,
    water: 0,
    stemCol: '#3f543a',
    stemEm: '#000000',
    stemEmI: 0,
    fil: '#d9b86c',
    filEmI: 0.22,
    accent: '#d8ba84',
  }),
};

export function cloneLook(src: BloomLook): BloomLook {
  return {
    ...src,
    base: src.base.clone(),
    mid: src.mid.clone(),
    tip: src.tip.clone(),
    sheen: src.sheen.clone(),
    glowCol: src.glowCol.clone(),
    skyTop: src.skyTop.clone(),
    skyBot: src.skyBot.clone(),
    skyGlow: src.skyGlow.clone(),
    key: src.key.clone(),
    rimC: src.rimC.clone(),
    coreC: src.coreC.clone(),
    polA: src.polA.clone(),
    polB: src.polB.clone(),
    halo: src.halo.clone(),
    stemCol: src.stemCol.clone(),
    stemEm: src.stemEm.clone(),
    fil: src.fil.clone(),
    accent: src.accent.clone(),
  };
}

export function mixLook(out: BloomLook, a: BloomLook, b: BloomLook, t: number): void {
  out.len = a.len + (b.len - a.len) * t;
  out.wid = a.wid + (b.wid - a.wid) * t;
  out.round = a.round + (b.round - a.round) * t;
  out.cup = a.cup + (b.cup - a.cup) * t;
  out.curl = a.curl + (b.curl - a.curl) * t;
  out.roll = a.roll + (b.roll - a.roll) * t;
  out.ripple = a.ripple + (b.ripple - a.ripple) * t;
  out.base.copy(a.base).lerp(b.base, t);
  out.mid.copy(a.mid).lerp(b.mid, t);
  out.tip.copy(a.tip).lerp(b.tip, t);
  out.sheen.copy(a.sheen).lerp(b.sheen, t);
  out.glowCol.copy(a.glowCol).lerp(b.glowCol, t);
  out.glowAmt = a.glowAmt + (b.glowAmt - a.glowAmt) * t;
  out.vein = a.vein + (b.vein - a.vein) * t;
  out.rim = a.rim + (b.rim - a.rim) * t;
  out.rough = a.rough + (b.rough - a.rough) * t;
  out.irid = a.irid + (b.irid - a.irid) * t;
  out.skyTop.copy(a.skyTop).lerp(b.skyTop, t);
  out.skyBot.copy(a.skyBot).lerp(b.skyBot, t);
  out.skyGlow.copy(a.skyGlow).lerp(b.skyGlow, t);
  out.neb = a.neb + (b.neb - a.neb) * t;
  out.stars = a.stars + (b.stars - a.stars) * t;
  out.fogD = a.fogD + (b.fogD - a.fogD) * t;
  out.key.copy(a.key).lerp(b.key, t);
  out.keyI = a.keyI + (b.keyI - a.keyI) * t;
  out.rimC.copy(a.rimC).lerp(b.rimC, t);
  out.rimI = a.rimI + (b.rimI - a.rimI) * t;
  out.coreC.copy(a.coreC).lerp(b.coreC, t);
  out.coreI = a.coreI + (b.coreI - a.coreI) * t;
  out.hemiI = a.hemiI + (b.hemiI - a.hemiI) * t;
  out.polA.copy(a.polA).lerp(b.polA, t);
  out.polB.copy(a.polB).lerp(b.polB, t);
  out.polOp = a.polOp + (b.polOp - a.polOp) * t;
  out.polSize = a.polSize + (b.polSize - a.polSize) * t;
  out.bloom = a.bloom + (b.bloom - a.bloom) * t;
  out.halo.copy(a.halo).lerp(b.halo, t);
  out.haloOp = a.haloOp + (b.haloOp - a.haloOp) * t;
  out.water = a.water + (b.water - a.water) * t;
  out.stemCol.copy(a.stemCol).lerp(b.stemCol, t);
  out.stemEm.copy(a.stemEm).lerp(b.stemEm, t);
  out.stemEmI = a.stemEmI + (b.stemEmI - a.stemEmI) * t;
  out.fil.copy(a.fil).lerp(b.fil, t);
  out.filEmI = a.filEmI + (b.filEmI - a.filEmI) * t;
  out.accent.copy(a.accent).lerp(b.accent, t);
}
