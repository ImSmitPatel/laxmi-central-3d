"use client";
import { create } from "zustand";
import { levelById, levels, unitById, type Bhk } from "./building";
import { track } from "./analytics";
import type { Group } from "./groups";
import { clock, TOURS, type TourId } from "./tour";

export type View = "building" | "floor" | "unit";
export type Preset = "hero" | "entrance" | "facade" | "podium" | "aerial" | "terrace" | "area" | "schools";
interface Explorer {
  view: View; level: string | null; unit: string | null; hover: string | null; hoverUnit: string | null;
  night: boolean; exploded: boolean; bhk: Bhk | 0; furniture: boolean; flat: boolean; presenting: boolean; top: boolean; labels: boolean;
  preset: Preset; cameraTick: number;
  /** Tours of the presenter view: which one, the stop being shown, or null when there is no tour, and whether it moves on by itself. */
  tourId: TourId; tour: number | null; playing: boolean; startTour: (id: TourId) => void; goTour: (i: number) => void; playTour: () => void; endTour: () => void;
  /** Nearby landmarks: the categories whose names are shown, and the one the camera is showing. */
  groups: Group[]; toggleGroup: (g: Group) => void; place: string | null; close: boolean; showPlace: (id: string, close?: boolean) => void;
  selectLevel: (id: string | null) => void;
  openFloor: (id?: string) => void;
  selectUnit: (id: string | null) => void;
  openUnit: (id: string) => void;
  back: () => void;
  toBuilding: () => void;
  step: (d: 1 | -1) => void;
  setPreset: (p: Preset) => void;
  resetCamera: () => void;
  set: (p: Partial<Explorer>) => void;
}
export const useExplorer = create<Explorer>((set, get) => ({
  view: "building", level: null, unit: null, hover: null, hoverUnit: null,
  night: false, exploded: false, bhk: 0, furniture: true, flat: false, presenting: false, top: false, labels: true,
  preset: "hero", cameraTick: 0, groups: [], place: null, close: false, tourId: "guided", tour: null, playing: false,
  startTour: (tourId) => { set({ tourId, tour: null }); get().goTour(0); set({ playing: true }); },
  goTour: (i) => {
    const k = TOURS[get().tourId].stops[i]?.look; if (!k) return;
    if (i !== get().tour) clock.spent = 0;
    set((s) => ({ tour: i, view: k.unit ? "unit" : k.floor ? "floor" : "building", level: k.unit ? unitById.get(k.unit)!.level : k.floor ?? null, unit: k.unit ?? null, hover: null, hoverUnit: null, preset: k.preset ?? "hero", place: k.place ?? null, close: !!k.close, night: !!k.night, exploded: !!k.exploded, groups: k.groups ?? [], bhk: 0, top: false, flat: false, furniture: true, labels: true, cameraTick: s.cameraTick + 1 }));
  },
  playTour: () => { const s = get(); if (!s.playing) s.goTour(s.tour ?? 0); set({ playing: !s.playing }); }, // carrying on returns to the stop's own view first
  endTour: () => set((s) => ({ tour: null, playing: false, view: "building", level: null, unit: null, hoverUnit: null, preset: "hero", place: null, close: false, night: false, exploded: false, groups: [], cameraTick: s.cameraTick + 1 })),
  showPlace: (id, close = false) => { set((s) => ({ place: id, close, level: null, unit: null, bhk: 0, exploded: false, cameraTick: s.cameraTick + 1 })); track("place_viewed", { place: id }); },
  toggleGroup: (g) => {
    const s = get(), on = !s.groups.includes(g);
    set({ groups: on ? [...s.groups, g] : s.groups.filter((x) => x !== g) });
    if (on && (s.preset !== "area" || s.place)) s.setPreset("area"); // step back to where the places can be seen
    if (on) track("place_category_shown", { category: g });
  },
  selectLevel: (id) => { set({ level: id, unit: null, place: null }); if (id) track("floor_selected", { floor: id }); },
  openFloor: (id) => {
    const level = id ?? get().level;
    if (!level || !levelById.has(level)) return;
    const keep = get().unit && unitById.get(get().unit!)?.level === level ? get().unit : null;
    set((s) => ({ view: "floor", level, unit: keep, hover: null, hoverUnit: null, top: false, cameraTick: s.cameraTick + 1 }));
    track("floor_opened", { floor: level });
  },
  selectUnit: (id) => { set({ unit: id }); if (id) track("apartment_selected", { unit: id }); },
  openUnit: (id) => {
    const u = unitById.get(id);
    if (!u) return;
    set((s) => ({ view: "unit", unit: id, level: u.level, hoverUnit: null, top: false, cameraTick: s.cameraTick + 1 }));
    track("configuration_viewed", { unit: id, configuration: u.layout });
  },
  back: () => {
    const { view } = get(); // selection is kept when moving backwards
    if (view === "unit") set((s) => ({ view: "floor", top: false, cameraTick: s.cameraTick + 1 }));
    else if (view === "floor") get().toBuilding();
  },
  toBuilding: () => set((s) => ({ view: "building", hoverUnit: null, flat: false, top: false, cameraTick: s.cameraTick + 1 })),
  step: (d) => {
    const i = levelById.get(get().level ?? "")?.index ?? (d > 0 ? -1 : 27);
    const next = levels[i + d];
    if (!next) return;
    if (get().view === "building") get().selectLevel(next.id); else get().openFloor(next.id);
  },
  setPreset: (preset) => set((s) => ({ preset, place: null, level: null, unit: null, cameraTick: s.cameraTick + 1 })),
  resetCamera: () => set((s) => ({ preset: "hero", place: null, top: false, cameraTick: s.cameraTick + 1 })),
  set: (p) => set(p),
}));

export type Intent = "enquiry" | "pricing" | "site_visit" | "commercial";
interface EnquiryState { open: boolean; intent: Intent; level?: string; unit?: string; show: (i: Intent, c?: { level?: string | null; unit?: string | null }) => void; close: () => void }
export const useEnquiry = create<EnquiryState>((set) => ({
  open: false, intent: "enquiry",
  show: (intent, c) => {
    set({ open: true, intent, level: c?.level ?? undefined, unit: c?.unit ?? undefined });
    track(intent === "pricing" ? "pricing_requested" : intent === "site_visit" ? "site_visit_requested" : "enquiry_opened", { unit: c?.unit ?? "" });
  },
  close: () => set({ open: false }),
}));

/** The form in front of downloads: what is being downloaded, and what to run once the form is accepted. */
interface Person { name: string; email: string; phone: string }
interface DownloadState { open: boolean; item: string; run: (() => void | Promise<void>) | null; person: Person | null; ask: (item: string, run: () => void | Promise<void>) => void; remember: (p: Person) => void; close: () => void }
export const useDownload = create<DownloadState>((set) => ({
  open: false, item: "", run: null, person: null,
  ask: (item, run) => { set({ open: true, item, run }); track("download_requested", { item }); },
  remember: (person) => set({ person }), // in memory only: gone when the page is closed
  close: () => set({ open: false, run: null }),
}));
