import * as THREE from "three";
import { flyoverHeight } from "./flyoverLine";

/** Names written along a road, like on a street map. Lines follow the middle of the road, west to east, in site metres (+y north). */
const NAMES: { text: string; tall?: number; line: [number, number][] }[] = [
  { text: "Mumbai Pune Hwy", tall: 44, line: [[-1288, -2406], [-1016, -2166], [-866, -2034], [-735, -1920]] }, // on the flyover, sized to its deck
  { text: "Mumbai Pune Hwy", line: [[-268, -1523], [-256, -1518], [-181, -1493], [-136, -1490], [-93, -1494], [-37, -1510], [97, -1577], [330, -1718]] },
  { text: "Mumbai Pune Hwy", line: [[330, -1718], [549, -1854], [678, -1927], [737, -1962], [941, -2062], [1177, -2201]] },
];
const TALL = 72, PX = 160; // letter strip: metres across the road, pixels in the picture

export interface RoadNames { group: THREE.Group; /** Turns each name the right way up for the viewer. */ face: (camera: THREE.Camera) => void }

export function roadNames(): RoadNames {
  const group = new THREE.Group(), made: { along: THREE.Vector3; ways: THREE.Mesh[] }[] = [], maps = new Map<string, { mat: THREE.Material; long: number }>();
  const right = new THREE.Vector3();
  for (const { text, line, tall = TALL } of NAMES) {
    const { mat, long: full } = maps.get(text) ?? paint(text), long = (full * tall) / TALL; maps.set(text, { mat, long: full });
    const path = new THREE.CurvePath<THREE.Vector2>();
    line.slice(1).forEach((p, i) => path.add(new THREE.LineCurve(new THREE.Vector2(...line[i]), new THREE.Vector2(...p))));
    const L = path.getLength(), from = (L - long) / 2, n = 40;
    const at = (d: number) => path.getPointAt(THREE.MathUtils.clamp(d / L, 0, 1));
    const ways = [1, -1].map((s) => {
      const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
      for (let i = 0; i <= n; i++) {
        const d = from + (long * i) / n, c = at(d), t = at(d + 30).sub(at(d - 30)).normalize(), up = flyoverHeight(c.x, c.y), h = up ? up + 1.4 : -0.27; // a wide tangent keeps letters smooth through bends
        for (const e of [1, -1]) {
          pos.push(c.x - t.y * e * (tall / 2), h, -(c.y + t.x * e * (tall / 2))); nor.push(0, 1, 0);
          uv.push(s > 0 ? i / n : 1 - i / n, (1 + e * s) / 2);
        }
        if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      const m = new THREE.Mesh(g, mat); m.renderOrder = -3; m.raycast = () => {}; group.add(m);
      return m;
    });
    const a = at(from), b = at(from + long);
    made.push({ along: new THREE.Vector3(b.x - a.x, 0, a.y - b.y), ways });
  }
  const face = (camera: THREE.Camera) => {
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    for (const { along, ways } of made) { const ok = right.dot(along) >= 0; ways[0].visible = ok; ways[1].visible = !ok; }
  };
  return { group, face };
}

function paint(text: string) {
  const c = document.createElement("canvas"), x = c.getContext("2d")!, font = `600 ${PX * 0.68}px ${getComputedStyle(document.body).fontFamily}`;
  x.font = font; x.wordSpacing = "14px"; c.width = Math.ceil(x.measureText(text).width) + 60; c.height = PX;
  x.font = font; x.wordSpacing = "14px"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round";
  x.strokeStyle = "#f4f1e4"; x.lineWidth = 26; x.strokeText(text, c.width / 2, PX * 0.53);
  x.fillStyle = "#06392d"; x.fillText(text, c.width / 2, PX * 0.53);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 16;
  return { mat: new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }) as THREE.Material, long: (c.width / PX) * TALL };
}
