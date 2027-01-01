"use client";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { OrbitControls as Orbit } from "three-stdlib";
import { categoryLabel, levelById, levels, levelSummary, unitById, unitsOn, type Level, type Suffix } from "@/lib/building";
import { plans, rampLabel, residentialPlan, roomList } from "@/lib/plans";
import { useExplorer, type Preset } from "@/lib/store";
import { buildExterior } from "@/three/exterior";
import { parkingFloor, apartment, cached, floorModels, type Model } from "@/three/interiors";
import { extrude, ribbon } from "@/three/kit";
import { materials, setNight } from "@/three/materials";
import { placeLabels, type Rect, type Shift } from "@/lib/labels";
import { groupOf } from "@/lib/groups";
import { distance, landmarks } from "@/lib/places";
import { Html } from "./Html";
import { buildAirport, buildSurroundings, loadAirport, loadSurroundings, type Trains } from "@/three/surroundings";
import { inStages } from "@/three/stages";
import { roadNames, type RoadNames } from "@/three/roadNames";
import { peopleOf } from "@/three/people";
import { homeCar, type Actor } from "@/three/actors";
import { poseAt, SHOTS, type Shot } from "@/three/shots";
import { clock, TOURS } from "@/lib/tour";

type V = [number, number, number];
const VIEWS: Record<Preset, { pos: V; at: V }> = {
  hero: { pos: [122, 34, -150], at: [0, 43, 0] },
  entrance: { pos: [17, 6, -70], at: [1, 10.5, 0] },
  facade: { pos: [-116, 40, -158], at: [0, 43, 0] },
  podium: { pos: [22, 52, 74], at: [0, 14, 4] },
  aerial: { pos: [62, 190, 150], at: [0, 40, 0] },
  area: { pos: [640, 400, 620], at: [-380, 0, -60] },
  schools: { pos: [60, 1080, 1130], at: [-190, 0, -90] }, // all four schools, for the guided tour
  terrace: { pos: [50, 122, 52], at: [0, 79, -6] },
};
/** Looks from behind the tower towards a landmark, so both stay in view. */
function placeShot(id: string, close: boolean): { pos: V; at: V } {
  const l = landmarks.find((q) => q.id === id)!, [x, y, h] = l.at;
  if (close && l.kind === "Waterfall") return { at: [x, h - 50, -y], pos: [x + (l.id.startsWith("pandav") ? 520 : 430), h + 15, -y + 60] }; // they face the valley, east
  if (l.kind === "Fuel") return close ? { at: [x - 2, 1, -y - 1], pos: [x + 9, 27, -y - 76] } : { at: [x * 0.5, 26, -y * 0.6], pos: [x + 105, 95, -y - 150] }; // seen from the main road
  if (close && id === "central-park") return { at: [x - 30, 0, -y + 75], pos: [x + 235, 225, -y - 125] }; // the amphitheatre with the park around it
  if (close && l.kind === "Metro") return { at: [x - 1, 13, -y + 92], pos: [x + 42, 40, -y + 168] }; // the train leaving the south end
  if (close && l.id === "sector-19-playground") return { at: [x + 34, 0, -y + 20], pos: [x + 62, 185, -y + 150] };
  if (close && l.id === "children-s-park-sector-19") return { at: [x + 12, 0, -y + 6], pos: [x + 34, 92, -y + 92] };
  if (close && l.kind === "Rail") return { at: [x + 5, 0, -y - 35], pos: [x - 15, 175, -y - 370] }; // across the highway: skywalk and ticket building in front, car park roof behind
  if (l.kind === "Airport") return close ? { at: [x + 15, 8, -y + 5], pos: [x - 490, 145, -y + 30] } : { at: [x + 230, 0, -y - 120], pos: [x + 550, 1900, -y + 2950] }; // whole airport from the south, north up like a map; close up from the entrance side, like the client's photo
  if (close) { const r = { Golf: 900, Park: 420, Temple: 250, Hospital: 640 }[l.kind] ?? 260, n = l.kind === "Temple" ? 25 : 0; return { at: [x, h + 8, -y - n], pos: [x + r * 0.42, h + r * 0.5, -y - n - r * 0.8] }; }
  const D = Math.hypot(x, y), b = D > 900 ? 420 : 330, a = Math.atan2(y, x) + (D > 900 ? 0.12 : 0.5), f = D > 900 ? 0.22 : 0.5;
  return { at: [x * f, D > 900 ? 60 : 20, -y * f], pos: [-Math.cos(a) * b, D > 900 ? 230 : 190, Math.sin(a) * b] };
}
/** The drone flight now showing, if the tour on screen is made of flights. */
const shotOf = (s: { tour: number | null; tourId: keyof typeof TOURS }) => (s.tour === null ? null : TOURS[s.tourId].stops[s.tour].look.shot ?? null);
/** The metro ride joins a train on its way into Central Park station; its clock runs faster so the ride stays short. */
const RIDE = 2.2;
let ride: { start: number; train: number } | null = null;
const FOV = 32;
const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const explodeGap = 2.6;

interface Stage { kind: "building" | "floor" | "unit"; level: string | null; unit: string | null }
const stageKey = (s: Stage) => `${s.kind}:${s.kind === "building" ? "" : s.level}:${s.kind === "unit" ? s.unit : ""}`;

function floorShot(l: Level, aspect: number, top: boolean): { pos: V; at: V } {
  const residential = l.category === "typical" || l.category === "refuge" || l.category === "terrace";
  const at: V = residential ? [0, 0, -7.5] : [0, 0, 0], portrait = aspect < 0.8;
  const d = portrait ? (residential ? 52 : 78) / aspect ** 0.95 : (residential ? 68 : 78) * Math.max(1, 1.45 / aspect);
  if (portrait && residential) return { at, pos: top ? [at[0] + 0.01, d * 1.02, at[2]] : [d * 0.6, d * 0.78, at[2] + d * 0.04] }; // long side runs up the screen
  return { at, pos: top ? [at[0], d * 1.02, at[2] + 0.01] : [at[0] + d * 0.36, d * 0.74, at[2] + d * 0.62] };
}
function unitShot(id: string, aspect: number, top: boolean): { pos: V; at: V } {
  const u = unitById.get(id)!, p = residentialPlan(levelById.get(u.level)!).units[u.suffix].poly;
  const b = new THREE.Box2(); p.forEach(([x, y]) => b.expandByPoint(new THREE.Vector2(x, y)));
  const c = b.getCenter(new THREE.Vector2()), s = Math.max(b.max.x - b.min.x, b.max.y - b.min.y), d = s * 1.9 * Math.max(1, 1.3 / aspect);
  return { at: [c.x, 0.6, -c.y], pos: top ? [c.x, d * 1.08, -c.y + 0.01] : [c.x + d * 0.34, d * 0.8, -c.y + d * 0.56] };
}

function Rig({ stage, setStage, onSlow }: { stage: Stage; setStage: (s: Stage) => void; onSlow: () => void }) {
  const { camera, size, invalidate } = useThree();
  const controls = useRef<Orbit>(null);
  const { view, level, unit, preset, place, close, cameraTick, top, exploded, presenting, tour, tourId, playing } = useExplorer(), touring = tour !== null, flight = shotOf({ tour, tourId });
  const wide = !exploded && !level && (!!place || !!flight || preset === "area" || preset === "schools");
  const tween = useRef<{ t: number; dur: number; p0: THREE.Vector3; a0: THREE.Vector3; p1: THREE.Vector3; a1: THREE.Vector3; arc: number; done?: () => void } | null>(null);
  const first = useRef(true);
  const idle = useRef(0);
  const pace = useRef({ n: 0, sum: 0 });
  const offset = useRef<{ now: [number, number]; to: [number, number]; size: unknown }>({ now: [0, 0], to: [0, 0], size: null });

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const aspect = size.width / size.height;
    const go = (s: { pos: V; at: V }, dur: number, done?: () => void) => {
      const p0 = camera.position.clone(), p1 = new THREE.Vector3(...s.pos); // the tour travels slowly, and rises on the way so it passes over the tower and not through it
      tween.current = { t: 0, dur: reduced() || first.current ? 0.001 : dur * (touring ? 2.5 : 1), p0, a0: c.target.clone(), p1, a1: new THREE.Vector3(...s.at), arc: touring && view === "building" && stage.kind === "building" ? p0.distanceTo(p1) * 0.16 : 0, done };
      first.current = false;
      invalidate();
    };
    const lift = (s: { pos: V; at: V }, e: number): { pos: V; at: V } => ({ pos: [s.pos[0], s.pos[1] + e, s.pos[2]], at: [s.at[0], s.at[1] + e, s.at[2]] });
    const drop = (e: number) => { camera.position.y -= e; c.target.y -= e; };
    const want: Stage = { kind: view, level, unit };
    if (flight) { if (stage.kind !== "building") setStage(want); tween.current = null; first.current = false; invalidate(); return; } // flown in useFrame below

    if (view === "building") {
      const l = level ? levelById.get(level)! : null;
      const shot = () => {
        if (!l) { const v = exploded ? VIEWS.hero : place ? placeShot(place, close) : VIEWS[preset], k = Math.max(1, 0.95 / aspect), from = new THREE.Vector3(...v.at), at: V = exploded ? [0, 74, 0] : v.at; return { at, pos: new THREE.Vector3(...v.pos).sub(from).multiplyScalar(k * (exploded ? 1.75 : 1)).add(new THREE.Vector3(...at)).toArray() as V }; }
        const y = l.elevation + (exploded ? l.index * explodeGap : 0), k = Math.max(1, 1.1 / aspect);
        return { at: [0, y, -2] as V, pos: [66 * k, y + 26, -84 * k] as V };
      };
      if (stage.kind !== "building") {
        const e = levelById.get(stage.level!)!.elevation;
        setStage(want); drop(-e);
      }
      go(shot(), 1.3);
      return;
    }
    const l = levelById.get(level!)!, shot = view === "floor" ? floorShot(l, aspect, top) : unitShot(unit!, aspect, top);
    if (touring) shot.pos = shot.pos.map((p, i) => shot.at[i] + (p - shot.at[i]) * 1.2) as V; // room for the caption beside it
    if (stage.kind === "building") go(lift(shot, l.elevation), 1.15, () => { drop(l.elevation); setStage(want); });
    else if (view === "unit" && stage.kind === "floor") go(shot, 0.9, () => setStage(want));
    else { setStage(want); go(shot, 0.9); }
    // `stage` is read as it was when the view changed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, level, view === "unit" ? unit : null, preset, place, close, cameraTick, top, exploded, size.width > size.height]);

  // centre the model in the space left beside the floor list and information panel
  useEffect(() => {
    const c = camera as THREE.PerspectiveCamera, caption = touring && !flight && playing && size.width >= 768, o = offset.current;
    o.to = [caption ? size.width * -0.15 : size.width >= 1024 && !presenting ? 118 : 0, caption ? size.height * 0.03 : size.width < 768 ? size.height * 0.045 : 0];
    if (!touring || reduced() || o.size !== size) o.now = [...o.to]; // glides only when the tour is paused or carried on
    o.size = size; c.setViewOffset(size.width, size.height, ...o.now, size.width, size.height); invalidate();
  }, [camera, size, presenting, touring, flight, playing, invalidate]);

  useEffect(() => { // each flight has its own lens; the usual one comes back afterwards
    const cam = camera as THREE.PerspectiveCamera, s: Shot | null = flight && SHOTS[flight]; cam.fov = s?.fov ?? FOV; if (s) cam.near = s.near ?? 1; cam.updateProjectionMatrix(); if (!s && controls.current) controls.current.enabled = true; invalidate();
  }, [camera, flight, invalidate]);

  useFrame((_, dt) => {
    const c = controls.current, t = tween.current;
    if (!c) return;
    if (flight) {
      c.enabled = !playing; c.autoRotate = false; if (!playing) return; // paused: free to look around from here
      const p = pace.current; if (dt < 0.25) { p.n++; p.sum += dt; } if (p.n >= 45) { if (p.sum / p.n > 1 / 26) onSlow(); p.n = p.sum = 0; }
      const trains = cityCache?.userData.trains as Trains | undefined, seconds = TOURS[tourId].stops[tour!].seconds, t = reduced() ? seconds / 2 : clock.spent;
      if (flight !== "metro") poseAt(flight, t, seconds, camera.position, c.target);
      else if (trains && ride) { // just ahead of the driver's window
        const on = ride.start + t * RIDE, [x, y] = trains.ahead(on, ride.train, 34.2), [u, v] = trains.ahead(on, ride.train, 52); camera.position.set(x, 13.9, -y); c.target.set(u, 13.5, -v);
      }
      camera.lookAt(c.target); if (!reduced()) invalidate();
      return;
    }
    const cam = camera as THREE.PerspectiveCamera, near = THREE.MathUtils.clamp(camera.position.distanceTo(c.target) * 0.02, 0.5, 12);
    if (Math.abs(near - cam.near) > cam.near * 0.15) { cam.near = near; cam.updateProjectionMatrix(); } // keeps depth precise from a room to the hills
    const o = offset.current, ox = o.to[0] - o.now[0], oy = o.to[1] - o.now[1];
    if (Math.abs(ox) + Math.abs(oy) > 0.5) { const k = Math.min(1, dt * 4); o.now = [o.now[0] + ox * k, o.now[1] + oy * k]; cam.setViewOffset(size.width, size.height, ...o.now, size.width, size.height); invalidate(); }
    if (t) {
      // frame pacing is only meaningful while animating, because idle frames are not drawn
      const p = pace.current; if (dt < 0.25) { p.n++; p.sum += dt; } // longer gaps are a covered window, not a slow device
      if (p.n >= 45) { if (p.sum / p.n > 1 / 26) onSlow(); p.n = p.sum = 0; }
      t.t = Math.min(1, t.t + Math.min(dt, 0.1) / t.dur);
      const k = ease(t.t);
      camera.position.lerpVectors(t.p0, t.p1, k); camera.position.y += Math.sin(Math.PI * k) * t.arc; c.target.lerpVectors(t.a0, t.a1, k);
      c.enabled = false;
      if (t.t >= 1) { tween.current = null; c.enabled = true; t.done?.(); }
      c.update(); invalidate();
      return;
    }
    if (touring) { c.autoRotate = false; if (playing && !reduced()) { camera.position.sub(c.target).applyAxisAngle(camera.up, Math.min(dt, 0.1) * 0.022).add(c.target); c.update(); invalidate(); } } // a slow drift, the same on every screen
    else if (presenting && stage.kind === "building" && !reduced()) { // slow turntable once the display has been left alone
      idle.current += dt;
      c.autoRotate = idle.current > 6; c.autoRotateSpeed = 0.5; c.update(); invalidate();
    } else c.autoRotate = false;
    // keep the model inside the viewport while panning
    const R = stage.kind === "building" ? (wide ? 3300 : 30) : 16, Y = stage.kind === "building" ? 95 + (exploded ? 70 : 0) : 4, y0 = stage.kind === "building" ? 4 : 0;
    const q = c.target, x = THREE.MathUtils.clamp(q.x, -R, R), y = THREE.MathUtils.clamp(q.y, y0, Y), z = THREE.MathUtils.clamp(q.z, -R, wide && R > 30 ? 8300 : R); // the airport lies further south
    if (x !== q.x || y !== q.y || z !== q.z) { q.set(x, y, z); }
  });
  const b = stage.kind === "building";
  return (
    <OrbitControls
      ref={controls} makeDefault enableDamping dampingFactor={0.08}
      minDistance={flight ? 0.5 : b ? 34 : stage.kind === "floor" ? 14 : 6} maxDistance={b ? (wide ? 4200 : 900) : stage.kind === "floor" ? 230 : 110}
      maxPolarAngle={flight ? Math.PI : b ? (wide ? 1.45 : 1.535) : 1.32} onStart={() => { idle.current = 0; tween.current = null; if (controls.current) controls.current.enabled = true; }}
    />
  );
}

function Lights() {
  const { night, tour, tourId } = useExplorer(), dusk = shotOf({ tour, tourId }) === "sunset"; // the sun is only just down
  const { scene, gl, invalidate } = useThree();
  const M = materials(), sun = useRef<THREE.DirectionalLight>(null), hemi = useRef<THREE.HemisphereLight>(null), k = useRef(night ? 1 : 0);
  useEffect(() => { scene.background = scene.environment = night ? M.skyNight : M.skyDay; scene.fog = new THREE.Fog(night ? "#4d4645" : "#e6e8e2", 1100, 6200); invalidate(); }, [night, scene, M, invalidate]);
  useFrame((_, dt) => {
    const to = night ? (dusk ? 0.42 : 1) : 0;
    if (k.current !== to) { const step = Math.min(dt, 0.05) * 1.4; k.current = reduced() || Math.abs(to - k.current) <= step ? to : k.current + Math.sign(to - k.current) * step; invalidate(); }
    const v = k.current;
    setNight(M, v);
    if (sun.current) { sun.current.intensity = 3.1 * (1 - v) + 0.32 * v; sun.current.color.set("#fff0d8").lerp(new THREE.Color("#8fa9d6"), v); }
    if (hemi.current) hemi.current.intensity = 0.55 * (1 - v) + 0.3 * v;
    scene.environmentIntensity = 0.62 * (1 - v) + 0.75 * v;
    gl.toneMappingExposure = 0.98 + v * 0.25;
  });
  return (
    <>
      <hemisphereLight ref={hemi} args={["#dfeaf3", "#8d8468", 0.55]} />
      <directionalLight ref={sun} position={[120, 130, -70]} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.06}
        shadow-camera-left={-75} shadow-camera-right={75} shadow-camera-top={90} shadow-camera-bottom={-75} shadow-camera-near={20} shadow-camera-far={330} />
    </>
  );
}

const gold = new THREE.MeshStandardMaterial({ color: "#c98f2c", emissive: "#a8741c", emissiveIntensity: 0.35, transparent: true, opacity: 0.86, roughness: 0.4 });
const glow = new THREE.MeshBasicMaterial({ color: "#e3bd70", transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
const strong = new THREE.MeshBasicMaterial({ color: "#e3bd70", transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });

/** Built once outside React: moving meshes into groups must not be repeated by a second render. */
let exteriorCache: ReturnType<typeof makeExterior> | null = null;
function makeExterior() {
  const M = materials(), ext = buildExterior(M), pickRoot = new THREE.Group(), homes = new THREE.Group();
  ext.picks.forEach((p) => pickRoot.add(p));
  ext.homes.forEach((h) => { h.mesh.material = gold; h.mesh.visible = false; homes.add(h.mesh); });
  return { ext, pickRoot, homes };
}
/** True when the tower stands between the camera and a label. */
const tower = new THREE.Box3(new THREE.Vector3(-22, 0, -18), new THREE.Vector3(22, 88, 18)), ray = new THREE.Ray(), hit = new THREE.Vector3();
const POLE: Record<string, number> = { "central-park": 130, "kharghar-valley-golf-course": 165, "iskcon-temple": 85, "central-park-metro-station": 60, "bd-somani-international-school": 95, "pandavkada-waterfalls": 60, "driving-range-waterfall": 60, "kharghar-railway-station": 150 };
/** Labels on screen. Html positions each one at its marker; LabelLayout then shifts them apart. */
const tags = new Map<string, { el: HTMLElement; at: THREE.Vector3; rank: number }>();
function Tag({ id, at, rank, children }: { id: string; at: THREE.Vector3; rank: number; children: React.ReactNode }) {
  const invalidate = useThree((s) => s.invalidate);
  return <Html position={at} center zIndexRange={[4, 0]} style={{ pointerEvents: "none" }}><TagBody id={id} at={at} rank={rank} invalidate={invalidate}>{children}</TagBody></Html>;
}
/** Html removes an old label a moment after its replacement is drawn, so two copies can overlap. Each keeps its own element and removes only its own entry. */
function TagBody({ id, at, rank, invalidate, children }: { id: string; at: THREE.Vector3; rank: number; invalidate: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const tag = { el, at, rank };
    tags.set(id, tag); invalidate();
    return () => { if (tags.get(id) === tag) tags.delete(id); invalidate(); };
  }, [id, at, rank, invalidate]);
  return <div ref={ref} className="tag-shift" style={{ visibility: "hidden" }}>{children}</div>;
}
/** A label inside a floor or home, at [x, height, z]. */
function Note({ id, p: [x, y, z], rank = 3, children }: { id: string; p: V; rank?: number; children: React.ReactNode }) {
  const at = useMemo(() => new THREE.Vector3(x, y, z), [x, y, z]);
  return <Tag id={id} at={at} rank={rank}>{children}</Tag>;
}
/** Shop numbers are small and stay on their own shop; apartment pins are spaced apart like other labels. */
function Pin({ fixed, ...note }: Parameters<typeof Note>[0] & { fixed: boolean }) {
  return fixed ? <Html position={note.p} center zIndexRange={[4, 0]} style={{ pointerEvents: "none" }}>{note.children}</Html> : <Note {...note} />;
}
function LabelLayout({ indoors = false }: { indoors?: boolean }) {
  const { gl, size, invalidate } = useThree(), presenting = useExplorer((s) => s.presenting), last = useRef(new Map<string, Shift | null>()), v = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => { // opening the panel changes the free space without moving the camera
    const seen = new ResizeObserver(() => invalidate());
    gl.domElement.closest(".explorer")?.querySelectorAll(".glass").forEach((e) => seen.observe(e));
    return () => seen.disconnect();
  }, [gl, presenting, invalidate]);
  useFrame(({ camera }) => {
    if (!tags.size) return;
    camera.updateMatrixWorld();
    const o = gl.domElement.getBoundingClientRect(), blocked: Rect[] = [];
    gl.domElement.closest(".explorer")?.querySelectorAll(".glass, .hint").forEach((e) => { const b = e.getBoundingClientRect(); if (b.width) blocked.push([b.left - o.left, b.top - o.top, b.right - o.left, b.bottom - o.top]); });
    const items = [...tags].sort((a, b) => a[1].rank - b[1].rank).flatMap(([id, t]) => {
      ray.origin.copy(camera.position); ray.direction.copy(t.at).sub(camera.position).normalize();
      if (!indoors && id !== "site" && ray.intersectBox(tower, hit) && hit.distanceTo(camera.position) < t.at.distanceTo(camera.position)) return [];
      v.copy(t.at).project(camera);
      return v.z > 1 ? [] : [{ id, x: (v.x + 1) * size.width / 2, y: (1 - v.y) * size.height / 2, w: t.el.offsetWidth, h: t.el.offsetHeight, keep: t.rank < 2 }];
    });
    const clear = indoors ? [] : landmarks.filter((l) => l.kind === "Zone").flatMap((l): Rect[] => { // the DRC lettering painted on the ground
      const q = [[-80, -28], [80, -28], [80, 28], [-80, 28]].map(([a, b]) => v.set(l.at[0] + a, 0, -l.at[1] - b).project(camera).clone());
      if (q.some((p) => p.z > 1)) return [];
      const xs = q.map((p) => (p.x + 1) * size.width / 2), ys = q.map((p) => (1 - p.y) * size.height / 2);
      return [[Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]];
    });
    const spots = placeLabels(items, blocked, size.width, size.height, last.current, clear);
    last.current = spots;
    const boxes = items.flatMap((q) => { const d = spots.get(q.id); return d ? [{ ...q, cx: q.x + d.dx, cy: q.y + d.dy }] : []; });
    const stem = (id: string) => { // the line from a raised label down to its marker, stopping at any label in between
      const q = boxes.find((b) => b.id === id)!, from = q.cy + q.h / 2;
      return Math.max(0, boxes.reduce((to, b) => (b !== q && Math.abs(b.cx - q.x) < b.w / 2 && b.cy > q.cy ? Math.min(to, b.cy - b.h / 2) : to), q.y) - from);
    };
    tags.forEach(({ el }, id) => {
      const s = spots.get(id);
      el.style.visibility = s ? "" : "hidden";
      if (!s) return;
      el.style.transform = `translate(${s.dx}px, ${s.dy}px)`;
      el.style.setProperty("--stem-x", `${-s.dx}px`); el.style.setProperty("--stem", `${stem(id)}px`);
    });
  });
  return null;
}
const AIRPORT = "navi-mumbai-international-airport"; // 7 km away: its label shows only when it is picked from the list
const sitePoint = new THREE.Vector3(0, 104, 0);
function Place({ l, bare }: { l: (typeof landmarks)[number]; bare: boolean }) {
  const on = useExplorer((s) => s.place === l.id), show = useExplorer((s) => s.showPlace), big = useExplorer((s) => s.presenting);
  const [x, y, h] = l.at, top = h + (bare ? 58 : POLE[l.id] ?? 45); // close up, the label floats without its pole
  const p = useMemo(() => new THREE.Vector3(x, top, -y), [x, y, top]);
  return (
    <>
      <mesh visible={!bare} position={[x, (h + top) / 2, -y]} material={pole} raycast={() => {}}><cylinderGeometry args={[l.dist > 900 ? 2 : 0.7, l.dist > 900 ? 2 : 0.7, top - h, 6]} /></mesh>
      <Tag id={l.id} at={p} rank={on ? 0 : 2 + l.dist / 1e4}><button type="button" className={`place3d ${on ? "is-on" : ""} ${big ? "pin3d-lg" : ""}`} aria-pressed={on} onClick={() => show(l.id, on && !useExplorer.getState().close)}><b>{l.name}</b><span>{distance(l.dist)}</span></button></Tag>
    </>
  );
}
const pole = new THREE.MeshBasicMaterial({ color: "#d3ad68" });
/** Road names lie on the ground, shown with Transport. */
let roadCache: RoadNames | null = null;
function Roads() {
  const [names] = useState(() => (roadCache ??= roadNames()));
  useFrame(({ camera }) => names.face(camera));
  return <primitive object={names.group} />;
}
/** Keeps the metro trains moving. The picture is redrawn only while a train is in view and has moved far enough to notice, so a still map stays still. */
let metroClock = 0;
function MetroTrains({ trains }: { trains: Trains }) {
  const { gl, camera, size, invalidate } = useThree(), place = useExplorer((s) => s.place), close = useExplorer((s) => s.close);
  useEffect(() => { // someone opening the metro station should not wait at an empty track: the clock skips ahead to a train about to leave towards them
    if (!reduced() && landmarks.find((l) => l.id === place)?.kind === "Metro") metroClock += trains.next(metroClock + (useExplorer.getState().tour !== null ? 2 : 0)); // the tour's camera takes longer to arrive, so its train waits
  }, [place, close, trains]);
  useEffect(() => {
    if (reduced()) return;
    const ball = new THREE.Sphere(new THREE.Vector3(), 36), view = new THREE.Frustum(), m = new THREE.Matrix4(), gap = size.width < 800 ? 30 : 15; // at most about 30 pictures a second on phones
    let id = 0, last = performance.now(), drawn = trains.at(metroClock), stamp = 0, shown = true;
    const seen = new IntersectionObserver(([e]) => { shown = e.isIntersecting; }); seen.observe(gl.domElement);
    const step = (now: number) => {
      id = requestAnimationFrame(step); last = Math.max(last, now - 100);
      const s = useExplorer.getState(), riding = shotOf(s) === "metro";
      if (!riding) ride = null; else ride ??= trains.board(metroClock, TOURS[s.tourId].stops[s.tour!].seconds * RIDE);
      metroClock = riding && ride ? ride.start + clock.spent * RIDE : metroClock + (now - last) / 1000; last = now;
      if (!shown || now - stamp < gap) return;
      const at = trains.at(metroClock), scale = size.height / (2 * Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360));
      view.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const moved = at.some(([x, y], i) => { ball.center.set(x, 13, -y); return (Math.hypot(x - drawn[i][0], y - drawn[i][1]) * scale) / camera.position.distanceTo(ball.center) > 0.5 && view.intersectsSphere(ball); });
      if (moved) { trains.place(metroClock); drawn = at; stamp = now; invalidate(); }
    };
    id = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(id); seen.disconnect(); };
  }, [trains, gl, camera, size, invalidate]);
  return null;
}
/** Puts an actor of the drone film in its place while its own shot is on screen, and hides it the rest of the time. */
function Play({ actor, shot, away }: { actor: Actor; shot: keyof typeof SHOTS; away?: THREE.Object3D }) {
  const { tour, tourId } = useExplorer(), on = shotOf({ tour, tourId }) === shot, { gl, invalidate } = useThree();
  useEffect(() => { actor.group.visible = on; if (away) away.visible = !on; gl.shadowMap.needsUpdate = true; invalidate(); return () => { actor.group.visible = false; if (away) away.visible = true; }; }, [on, actor, away, gl, invalidate]);
  useFrame(() => { if (!on || tour === null) return; const { seconds } = TOURS[tourId].stops[tour]; actor.place(reduced() ? seconds / 2 : Math.max(0, clock.spent), seconds); });
  return null;
}
/** The real neighbourhood. It loads after the tower is on screen, and the tower still works if it cannot load. */
let city$: Promise<THREE.Group> | null = null, airport$: Promise<THREE.Group> | null = null, cityCache: THREE.Group | null = null, airportCache: THREE.Group | null = null;
/** Ground south of the station that comes with the airport. */
const SOUTH = new THREE.Box3(new THREE.Vector3(-5300, -1, 2600), new THREE.Vector3(3600, 40, 9300)), sight = new THREE.Frustum(), lens = new THREE.Matrix4();
function Surroundings() {
  const { groups, level, exploded, bhk, preset, place } = useExplorer(), { gl, camera, scene, invalidate } = useThree(), [city, setCity] = useState(cityCache), [south, setSouth] = useState(airportCache), [wanted, want] = useState(false);
  useEffect(() => {
    if (cityCache) return;
    let live = true;
    city$ ??= loadSurroundings().then((d) => inStages(buildSurroundings(d, materials()))).then(async (g) => { await gl.compileAsync(g, camera, scene).catch(() => {}); return (cityCache = g); });
    city$.then((g) => { if (live) setCity(g); }).catch(() => { city$ = null; });
    return () => { live = false; };
  }, [gl, camera, scene]);
  // The airport is fetched and built only once it is picked, or comes into view from high up
  const film = useExplorer((s) => s.tour !== null && s.tourId === "film"), go = !!city && (wanted || film || place === AIRPORT);
  useEffect(() => {
    if (!go || airportCache) return;
    let live = true;
    airport$ ??= loadAirport().then((a) => inStages(buildAirport(a, materials()))).then((g) => (airportCache = g));
    airport$.then((g) => { if (live) setSouth(g); }).catch(() => { airport$ = null; }); // tried again the next time the map opens
    return () => { live = false; };
  }, [go]);
  const near = useExplorer((q) => !!q.place && q.close), far = place === AIRPORT;
  useFrame(({ scene, camera }) => { // the airport is larger and further off than anything else, so the haze opens up on the way there
    const k = THREE.MathUtils.smoothstep(camera.position.z, 3800, 7000), fog = scene.fog as THREE.Fog | null; if (fog) { fog.near = 1100 + 1900 * k; fog.far = 6200 + 4800 * k; }
    if (!wanted && !airportCache && camera.position.y > 120 && SOUTH.distanceToPoint(camera.position) < 4200 && sight.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsBox(SOUTH)) want(true);
  });
  const labels = !level && !exploded && !bhk;
  useEffect(() => { gl.shadowMap.needsUpdate = true; invalidate(); }, [city, south, labels, groups, gl, invalidate]);
  if (!city) return null;
  return (
    <>
      <primitive object={city} />
      {city.userData.trains && <MetroTrains trains={city.userData.trains} />}
      {city.userData.local && <Play actor={city.userData.local} shot="railway" />}
      {south && <><primitive object={south} /><Play actor={south.userData.plane} shot="landing" away={south.getObjectByName("ready")} /></>}
      {labels && landmarks.filter((l) => !l.proposed && l.kind !== "Fuel" && (l.id === place || (l.id !== AIRPORT && !far && !near && groups.includes(groupOf(l)!)))).map((l) => <Place key={l.id} l={l} bare={near} />)}
      {labels && (preset === "area" || preset === "schools" || place) && <Tag id="site" at={sitePoint} rank={1}><div className="place3d is-site"><b>Laxmi Central</b></div></Tag>}
      {labels && (groups.includes("transport") || groupOf(landmarks.find((l) => l.id === place)) === "transport") && <Roads />}
      {labels && <LabelLayout />}
    </>
  );
}
let carCache: Actor | null = null;
function Building({ visible }: { visible: boolean }) {
  const { level, hover, exploded, bhk, selectLevel, openFloor, set, presenting, tour, tourId, playing } = useExplorer(), shot = shotOf({ tour, tourId }), hands = tour === null || (!playing && !shot); // floors answer to the pointer only when nobody is being shown round
  const { invalidate, gl } = useThree();
  const M = materials(), { ext, pickRoot, homes } = (exteriorCache ??= makeExterior()), k = useRef(exploded ? 1 : 0);
  const place = useMemo(() => () => {
    const off = (i: number) => i * explodeGap * ease(k.current);
    ext.floors.forEach((f, i) => { f.position.y = levels[i].elevation + off(i); ext.picks[i].position.y = f.position.y; });
    ext.homes.forEach((h) => { h.mesh.position.y = levels[h.level].elevation + off(h.level); });
  }, [ext]);
  useEffect(() => { place(); }, [place]);
  useEffect(() => {
    const sel = level ? levelById.get(level)!.index : -1;
    ext.floors.forEach((f, i) => {
      const dim = bhk ? true : sel >= 0 && i !== sel;
      f.traverse((o) => { if (o instanceof THREE.Mesh) { o.material = dim ? M.ghost : o.userData.mat; o.castShadow = !dim && o.userData.mat !== M.clear; } });
    });
    ext.homes.forEach((h) => { h.mesh.visible = !!bhk && h.bhk === bhk; });
    gl.shadowMap.needsUpdate = true; invalidate();
  }, [ext, level, bhk, M, gl, invalidate, visible]);
  useFrame((_, dt) => {
    const to = exploded ? 1 : 0;
    if (k.current === to) return;
    k.current = reduced() ? to : THREE.MathUtils.clamp(k.current + Math.sign(to - k.current) * Math.min(dt, 0.05) * 0.9, 0, 1);
    place(); gl.shadowMap.needsUpdate = true; invalidate();
  });
  const inside = shot === "arrive", parking = useMemo(() => (inside ? cached("arrive", () => parkingFloor(1, true)) : null), [inside]);
  const guest = useMemo(() => (inside ? (carCache ??= homeCar(M)) : null), [inside, M]);
  const crowd = useMemo(() => peopleOf(shot, M), [shot, M]);
  useEffect(() => { // the closed slab over the ramp gives way to the real parking floor while the camera drives up into it
    ext.floors[1].children.forEach((o) => { if (o.userData.mat === M.opaque) o.visible = !inside; }); gl.shadowMap.needsUpdate = true; invalidate();
  }, [inside, ext, M, gl, invalidate]);
  const active = levelById.get(hover ?? level ?? ""), pick = active ? ext.picks[active.index] : null;
  const y = active ? active.elevation + (exploded ? active.index * explodeGap : 0) : 0;
  const move = (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); if (e.pointerType !== "touch" && e.buttons === 0) { const id = e.object.userData.level as string; if (id !== useExplorer.getState().hover) set({ hover: id }); document.body.style.cursor = "pointer"; } };
  const leave = () => { set({ hover: null }); document.body.style.cursor = ""; };
  useEffect(() => () => { document.body.style.cursor = ""; }, []);
  return (
    <group visible={visible}>
      <primitive object={ext.site} />
      {visible && <Surroundings />}
      {ext.floors.map((f, i) => <primitive key={i} object={f} />)}
      <primitive object={homes} />
      {crowd && shot && <><primitive key={shot} object={crowd.group} /><Play actor={crowd} shot={shot} /></>}
      {parking && guest && <><primitive object={guest.group} /><Play actor={guest} shot="arrive" /></>}
      {parking && <group position-y={levels[1].elevation}><Models list={parking} furniture /></group>}
      {visible && hands && <primitive object={pickRoot} onPointerMove={move} onPointerOut={leave}
        onClick={(e: ThreeEvent<MouseEvent>) => { if (e.delta > 5) return; e.stopPropagation(); const id = e.object.userData.level as string; if (id === level) openFloor(id); else selectLevel(id); }} />}
      {pick && active && visible && (
        <>
          <mesh geometry={pick.geometry} material={glow} position={[0, y, 0]} scale={[1.012, pick.scale.y, 1.012]} raycast={() => {}} />
          <Html position={[active.index > 4 ? 23.5 : 24, y + active.height / 2, -12]} zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
            <div className={`tag3d ${presenting ? "tag3d-lg" : ""}`}><strong>{active.name}</strong><span>{categoryLabel[active.category]}</span><span>{levelSummary(active)}</span></div>
          </Html>
        </>
      )}
    </group>
  );
}

function Models({ list, furniture }: { list: Model[]; furniture: boolean }) {
  const M = materials();
  return list.map((x, i) => <mesh key={i} geometry={x.geometry} material={M[x.material] as THREE.Material} castShadow={x.cast} receiveShadow visible={x.tag !== "furniture" || furniture} renderOrder={x.order ?? 0} raycast={() => {}} dispose={null} />);
}
function Refresh({ on }: { on: unknown }) {
  const { gl, invalidate } = useThree();
  useEffect(() => { gl.shadowMap.needsUpdate = true; invalidate(); }, [on, gl, invalidate]);
  return null;
}

function Floor({ level }: { level: Level }) {
  const { furniture, unit, hoverUnit, selectUnit, openUnit, set, labels, view, presenting } = useExplorer();
  const list = useMemo(() => cached(level.category === "parking" ? level.model + level.id : level.model, () => floorModels(level)), [level]);
  const residential = level.category === "typical" || level.category === "refuge";
  const zones = useMemo(() => {
    if (residential) return unitsOn(level.id).map((u) => ({ id: u.id, title: u.id, sub: `${u.bhk} BHK`, poly: residentialPlan(level).units[u.suffix].poly }));
    if (level.id === "G") return Object.entries(plans.ground.shops).map(([k, v]) => ({ id: `S${k}`, title: `Shop ${+k}`, sub: "", poly: v.poly }));
    return [];
  }, [level, residential]);
  const geo = useMemo(() => zones.map((z) => ({ ...z, hit: extrude([z.poly], 0, 1.5), edge: ribbon(z.poly, 0.03, residential ? 1.56 : 1.75, true), top: extrude([z.poly], 0.03, 0.06), c: labelPoint(z.poly) })), [zones, residential]);
  const notes = useMemo<NoteAt[]>(() => [...(level.category === "parking" ? [[rampLabel(level.index), 0, 1.8] as NoteAt] : []), ...(NOTES[level.category] ?? [])], [level]);
  return (
    <group>
      <Models list={list} furniture={furniture} />
      <Refresh on={level.id + furniture} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.35} receiveShadow><circleGeometry args={[90, 48]} /><shadowMaterial opacity={0.18} /></mesh>
      {geo.map((z) => {
        const on = unit === z.id, hot = hoverUnit === z.id;
        return (
          <group key={z.id}>
            <mesh geometry={z.hit} material={materials().pick}
              onPointerMove={(e) => { e.stopPropagation(); if (e.pointerType !== "touch" && !hot) set({ hoverUnit: z.id }); document.body.style.cursor = "pointer"; }}
              onPointerOut={() => { set({ hoverUnit: null }); document.body.style.cursor = ""; }}
              onClick={(e) => { if (e.delta > 5) return; e.stopPropagation(); if (on && residential) openUnit(z.id); else selectUnit(z.id); }} />
            {(on || hot) && <mesh geometry={z.edge} material={on ? strong : glow} raycast={() => {}} renderOrder={4} />}
            {(on || hot) && <mesh geometry={z.top} material={glow} raycast={() => {}} renderOrder={3} />}
            {labels && view === "floor" && (
              <Pin id={z.id} p={[z.c[0], residential ? 1.7 : 0.1, -z.c[1]]} rank={on ? 0 : 1} fixed={!residential}>
                <button type="button" className={`pin3d ${residential ? "" : "pin3d-shop"} ${on ? "is-on" : ""} ${presenting ? "pin3d-lg" : ""}`} aria-pressed={on} aria-label={residential ? undefined : z.title} onClick={() => (on && residential ? openUnit(z.id) : selectUnit(z.id))}
                  onPointerEnter={() => set({ hoverUnit: z.id })} onPointerLeave={() => set({ hoverUnit: null })}>
                  <b>{residential ? `${on ? "✓ " : ""}${z.title}` : z.id === "S11" ? z.title : z.title.slice(5)}</b>{z.sub && <span>{z.sub}</span>}
                </button>
              </Pin>
            )}
          </group>
        );
      })}
      {labels && view === "floor" && notes.map((n) => <Note key={n[0]} id={n[0]} p={[n[1], n[3] ?? 1.8, -n[2]]}><span className="note3d">{n[0]}</span></Note>)}
      {labels && view === "floor" && <LabelLayout indoors />}
    </group>
  );
}
type NoteAt = [string, number, number, number?];
const NOTES: Partial<Record<Level["category"], NoteAt[]>> = {
  ground: [["Entrance lobby", 1.25, 16.9, 2.3], ["Lifts", 3.6, 6.4], ["Ramp to 1st floor", -18.6, 10, 2.4], ["Transformer room", -18.2, -15], ["Fire control", -5.5, 3.1], ["Meter room", -0.7, 3.1], ["Telecom rooms", 5.8, 3.1]],
  parking: [["Lifts and stairs", 0, 6.8], ["Central Park side", 0, 15.4, 2.6]],
  amenity: [["Swimming pool 11 × 8 m", 12.6, -10.4], ["Children’s pool", 16.1, -4.6], ["Poolside deck", 19.6, -9.4, 3.4], ["Multipurpose court", -0.6, -12.2], ["Children’s play area", -14.2, -8.6, 3.6], ["Jogging track", -8.6, -16.2], ["Reflexology path", -18.6, 1.6], ["Party lawn", 18.4, 3.4, 3.4], ["Fitness centre / society office", -8.4, 0.6], ["Driver’s room", -2.6, 1]],
  refuge: [["Refuge area", -4.6, 13.9]],
  terrace: [["Domestic water tank", -8.2, 7.2, 7.6], ["Fire water tank", 8.2, 6.8, 6.6], ["Terrace", 14, 13]],
};
function labelPoint(p: [number, number][]): [number, number] { // area centroid
  let a = 0, x = 0, y = 0;
  p.forEach(([x0, y0], i) => { const [x1, y1] = p[(i + 1) % p.length], c = x0 * y1 - x1 * y0; a += c; x += (x0 + x1) * c; y += (y0 + y1) * c; });
  return [x / (3 * a), y / (3 * a)];
}

function Apartment({ id }: { id: string }) {
  const { furniture, labels } = useExplorer();
  const u = unitById.get(id)!, level = levelById.get(u.level)!;
  const list = useMemo(() => cached(u.model, () => apartment(level, u.suffix as Suffix)), [u, level]);
  const rooms = useMemo(() => roomList(residentialPlan(level), u.suffix, u.bhk), [u, level]);
  return (
    <group>
      <Models list={list} furniture={furniture} />
      <Refresh on={u.model + furniture} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.3} receiveShadow><circleGeometry args={[60, 48]} /><shadowMaterial opacity={0.2} /></mesh>
      {labels && rooms.filter((r) => r.label !== "Bathroom" && r.label !== "Dressing").map((r, i) => (
        <Note key={i} id={r.label} p={[(r.rect[0] + r.rect[2]) / 2, 1.5, -(r.rect[1] + r.rect[3]) / 2]}><span className="note3d">{r.label}</span></Note>
      ))}
      {labels && <LabelLayout indoors />}
    </group>
  );
}

function World({ onReady, onSlow }: { onReady: () => void; onSlow: () => void }) {
  const [stage, setStage] = useState<Stage>({ kind: "building", level: null, unit: null });
  const { gl, scene } = useThree();
  const { night } = useExplorer();
  useEffect(() => { gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true; onReady(); }, [gl, onReady]);
  const b = stage.kind === "building";
  useEffect(() => { // interiors sit on a quiet studio backdrop
    const M = materials();
    scene.background = b ? (night ? M.skyNight : M.skyDay) : new THREE.Color(night ? "#10201b" : "#e9e2d4");
  }, [b, night, scene]);
  return (
    <>
      <Lights />
      <Rig stage={stage} setStage={(s) => { if (stageKey(s) !== stageKey(stage)) setStage(s); }} onSlow={onSlow} />
      <Building visible={b} />
      {stage.kind === "floor" && <Floor level={levelById.get(stage.level!)!} />}
      {stage.kind === "unit" && <Apartment id={stage.unit!} />}
    </>
  );
}

export default function Scene({ onReady }: { onReady: () => void }) {
  const [quality, setQuality] = useState(1);
  const small = typeof window !== "undefined" && window.innerWidth < 800;
  return (
    <Canvas shadows={{ type: THREE.PCFShadowMap }} frameloop="demand" dpr={Math.min(typeof window === "undefined" ? 1 : window.devicePixelRatio, small ? 1.5 : 1.75) * quality}
      camera={{ fov: 32, near: 1, far: 12000, position: [122, 34, -150] }} gl={{ antialias: true, powerPreference: "high-performance" }} aria-label="Interactive 3D model of Laxmi Central. Use the floor list for keyboard access.">
      <World onReady={onReady} onSlow={() => setQuality((q) => Math.max(0.6, q - 0.2))} />
    </Canvas>
  );
}
