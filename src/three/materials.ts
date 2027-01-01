import * as THREE from "three";
import { hash } from "./kit";

export const C = {
  stone: "#c3b199", ledge: "#eedfc6", chajja: "#dfcdb0", slate: "#4a5460", frame: "#23272b", copper: "#a97250", copperDark: "#6f452f",
  green: "#2f6b34", sign: "#2f7d46", concrete: "#b9b4aa", paving: "#b5aea2", asphalt: "#4a4c4f", wall: "#f4efe6", wallTop: "#0f3d30", grass: "#6f8f4e",
} as const;

function canvas(size: number, draw: (c: CanvasRenderingContext2D, s: number) => void, metres: number, srgb = true) {
  const el = document.createElement("canvas");
  el.width = el.height = size;
  draw(el.getContext("2d")!, size);
  const t = new THREE.CanvasTexture(el);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(1 / metres);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const speck = (c: CanvasRenderingContext2D, s: number, n: number, colors: string[], r: [number, number], a = 1) => {
  c.globalAlpha = a;
  for (let i = 0; i < n; i++) {
    c.fillStyle = colors[i % colors.length];
    c.beginPath(); c.arc(hash(i, 1) * s, hash(i, 2) * s, r[0] + hash(i, 3) * (r[1] - r[0]), 0, 7); c.fill();
  }
  c.globalAlpha = 1;
};

function sky(night: boolean) {
  const el = document.createElement("canvas"); el.width = 512; el.height = 256;
  const c = el.getContext("2d")!, g = c.createLinearGradient(0, 0, 0, 256);
  const stops = night
    ? [[0, "#0a1420"], [0.3, "#16283a"], [0.44, "#41495c"], [0.5, "#9a6a50"], [0.506, "#4d4645"], [0.57, "#4d4645"], [1, "#0c1110"]]
    : [[0, "#5d93c4"], [0.3, "#a3c4de"], [0.46, "#e9ecea"], [0.495, "#f0ebe0"], [0.503, "#e6e8e2"], [0.57, "#e6e8e2"], [1, "#8b8f76"]];
  stops.forEach(([o, k]) => g.addColorStop(o as number, k as string));
  c.fillStyle = g; c.fillRect(0, 0, 512, 256);
  if (!night) { const s = c.createRadialGradient(120, 70, 2, 120, 70, 70); s.addColorStop(0, "rgba(255,246,222,1)"); s.addColorStop(1, "rgba(255,246,222,0)"); c.fillStyle = s; c.fillRect(0, 0, 512, 128); }
  const t = new THREE.CanvasTexture(el); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Makes the glow follow the vertex colours, so lit walls keep their own colour. */
function lamplit(m: THREE.MeshStandardMaterial) {
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb;"); };
  return m;
}
/** Neutral wall with windows for the surrounding buildings, 4 bays by 4 storeys. The lit version drives evening windows. */
function windows(lit: boolean) {
  const t = canvas(256, (c, s) => {
    c.fillStyle = lit ? "#000" : "#fff"; c.fillRect(0, 0, s, s);
    const q = s / 4;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const on = hash(i, j + 31) > 0.52;
      if (lit) { if (on) { c.fillStyle = hash(j, i) > 0.5 ? "#fff" : "#b99"; c.fillRect(i * q + 14, j * q + 16, q - 28, q - 32); } continue; }
      c.fillStyle = "#6d7a80"; c.fillRect(i * q + 14, j * q + 16, q - 28, q - 32); c.fillStyle = "#e9e6df"; c.fillRect(i * q + q / 2 - 1, j * q + 16, 2, q - 32); c.fillStyle = "#d9d5cb"; c.fillRect(0, j * q + q - 7, s, 5);
    }
  }, 13);
  return t;
}

function create() {
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
  const wood = canvas(512, (c, s) => {
    const rows = 6;
    for (let i = 0; i < rows; i++) for (let j = 0; j < 2; j++) {
      const k = hash(i, j + 9), y = (i * s) / rows, x = (j + (i % 2) / 2) * (s / 2);
      c.fillStyle = `hsl(${25 + k * 5} ${40 + k * 8}% ${40 + k * 11}%)`;
      for (const o of [0, -s]) { c.fillRect(x + o, y, s / 2, s / rows); }
      c.globalAlpha = 0.09; c.strokeStyle = "#2c1505";
      for (let q = 0; q < 9; q++) { const yy = y + (hash(q, i * 7 + j) * s) / rows; for (const o of [0, -s]) { c.beginPath(); c.moveTo(x + o, yy); c.bezierCurveTo(x + o + s / 6, yy + 3, x + o + s / 3, yy - 3, x + o + s / 2, yy); c.stroke(); } }
      c.globalAlpha = 0.4; for (const o of [0, -s]) c.strokeRect(x + o, y, s / 2, s / rows); c.globalAlpha = 1;
    }
  }, 1.8);
  const marble = canvas(512, (c, s) => {
    c.fillStyle = "#ece5d8"; c.fillRect(0, 0, s, s);
    for (let i = 0; i < 14; i++) { c.globalAlpha = 0.1 + hash(i) * 0.14; c.strokeStyle = i % 3 ? "#b9a98f" : "#9c8f7d"; c.lineWidth = 1 + hash(i, 2) * 2; c.beginPath(); c.moveTo(hash(i, 3) * s, 0); c.bezierCurveTo(hash(i, 4) * s, s / 3, hash(i, 5) * s, s / 1.6, hash(i, 6) * s, s); c.stroke(); }
    c.globalAlpha = 0.35; c.strokeStyle = "#bfb19a"; c.lineWidth = 2; c.strokeRect(0, 0, s, s); c.globalAlpha = 1;
  }, 1.2);
  const tile = canvas(256, (c, s) => { c.fillStyle = "#cfd3d1"; c.fillRect(0, 0, s, s); speck(c, s, 260, ["#b7bdbb", "#e1e4e2"], [1, 4], 0.35); c.strokeStyle = "#9da5a3"; c.lineWidth = 3; c.strokeRect(0, 0, s, s); }, 0.6);
  const leaves = canvas(256, (c, s) => { c.fillStyle = "#1f4a22"; c.fillRect(0, 0, s, s); speck(c, s, 1500, ["#2f6b2c", "#3f8238", "#245426", "#5b9a45", "#18401c"], [2, 7]); }, 1.6);
  const grass = canvas(256, (c, s) => { c.fillStyle = "#6c8d4c"; c.fillRect(0, 0, s, s); speck(c, s, 1800, ["#5d7f40", "#7da05a", "#66884a", "#87a862"], [1, 4], 0.6); }, 3);
  const paver = canvas(256, (c, s) => { c.fillStyle = "#bdb5a8"; c.fillRect(0, 0, s, s); speck(c, s, 500, ["#aaa296", "#cbc4b8"], [1, 3], 0.5); c.strokeStyle = "#978f83"; c.lineWidth = 2; for (let i = 0; i < 4; i++) { c.strokeRect((i % 2) * (s / 2), ((i / 2) | 0) * (s / 2), s / 2, s / 2); } }, 1.2);
  const deck = canvas(256, (c, s) => { for (let i = 0; i < 8; i++) { c.fillStyle = `hsl(24 38% ${36 + hash(i) * 9}%)`; c.fillRect(0, (i * s) / 8, s, s / 8 - 3); c.fillStyle = "#2d1a10"; c.fillRect(0, ((i + 1) * s) / 8 - 3, s, 3); } }, 1.2);
  const curtain = canvas(256, (c, s) => {
    const g = c.createLinearGradient(0, 0, 0, s); g.addColorStop(0, "#8f8a80"); g.addColorStop(0.25, "#d3cabb"); g.addColorStop(1, "#e4dccd"); c.fillStyle = g; c.fillRect(0, 0, s, s);
    for (let i = 0; i < 24; i++) { c.globalAlpha = 0.05 + hash(i, 4) * 0.12; c.fillStyle = i % 2 ? "#6d665b" : "#fff"; c.fillRect((i * s) / 24, 0, s / 40, s); }
    c.globalAlpha = 1;
  }, 1.2);

  const opaque = std({ vertexColors: true });
  const glass = std({ color: "#e4dcd6", map: curtain, roughness: 0.12, metalness: 0.45, envMapIntensity: 1.25 });
  const lit = glass.clone(); lit.emissive = new THREE.Color("#ffc680"); lit.emissiveMap = curtain; lit.emissiveIntensity = 0;
  return {
    opaque,
    soft: std({ vertexColors: true, roughness: 0.7 }),
    glass, lit,
    ghost: new THREE.MeshStandardMaterial({ color: "#d9d2c3", transparent: true, opacity: 0.1, depthWrite: false, roughness: 0.6 }),
    rampGhost: std({ vertexColors: true, transparent: true, opacity: 0.26 }), // raised ramp: rooms below stay visible
    clear: new THREE.MeshStandardMaterial({ color: "#a9cfd8", transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide }),
    copper: std({ color: C.copper, roughness: 0.6, metalness: 0.08 }),
    copperBack: std({ color: C.copperDark, roughness: 0.8 }),
    leaves: std({ map: leaves, bumpMap: leaves, bumpScale: 3, roughness: 1 }),
    sign: std({ color: C.sign, roughness: 0.5, emissive: "#3dbb67", emissiveIntensity: 0 }),
    shop: std({ color: "#aebabd", roughness: 0.08, metalness: 0.35, emissive: "#ffd7a0", emissiveIntensity: 0.08 }),
    wood: std({ map: wood, roughness: 0.5 }), marble: std({ map: marble, roughness: 0.28 }), tile: std({ map: tile, roughness: 0.4 }),
    grass: std({ map: grass, roughness: 1 }), paver: std({ map: paver }), deck: std({ map: deck, roughness: 0.7 }),
    asphalt: std({ color: C.asphalt, roughness: 0.95 }), concrete: std({ color: C.concrete }), water: std({ color: "#2f9fbd", roughness: 0.06, metalness: 0.25, emissive: "#0f6f8d", emissiveIntensity: 0.25 }),
    track: std({ color: "#6b6f74" }), court: std({ color: "#b04a3f", roughness: 0.75 }), play: std({ color: "#d9a457", roughness: 0.95 }), garden: std({ color: "#5d8246", roughness: 1 }),
    ground: std({ color: "#99a077", roughness: 1 }), city: std({ vertexColors: true, map: windows(false), emissive: new THREE.Color("#ffcf8f"), emissiveMap: windows(true), emissiveIntensity: 0, roughness: 0.9 }),
    flat: std({ vertexColors: true, roughness: 1, depthWrite: false }), roof: std({ vertexColors: true, roughness: 1 }),
    // Evening lighting of the metro and railway stations: panes are dark by day and glow at night; lamplit surfaces glow in their own colours
    pane: std({ color: "#20262c", roughness: 0.4, emissive: "#ffe0a6", emissiveIntensity: 0 }), lamplit: lamplit(std({ vertexColors: true, roughness: 1, emissive: "#ffdca8", emissiveIntensity: 0 })),
    crown: std({ color: "#ffffff", vertexColors: true, roughness: 1, flatShading: true }),
    pick: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
    skyDay: sky(false), skyNight: sky(true),
  };
}
export type Materials = ReturnType<typeof create>;
let cache: Materials | null = null;
/** Created once in the browser and shared by every model. */
export const materials = () => (cache ??= create());

export function setNight(m: Materials, k: number) {
  m.lit.emissiveIntensity = k * 1.35;
  m.sign.emissiveIntensity = k * 1.1;
  m.shop.emissiveIntensity = 0.08 + k * 1.25;
  m.city.emissiveIntensity = k * 0.9;
  m.pane.emissiveIntensity = k * 1.4;
  m.lamplit.emissiveIntensity = k * 0.65;
  m.water.emissiveIntensity = 0.25 + k * 0.6;
}
