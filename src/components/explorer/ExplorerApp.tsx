"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { categoryLabel, levelById, levels, levelSummary, searchUnits, shops, unitById, unitsOn, type Bhk } from "@/lib/building";
import { areaNote, flags, site } from "@/lib/config";
import { metres, residentialPlan, roomList } from "@/lib/plans";
import { downloadPlan } from "@/lib/download";
import { groupOf, groups } from "@/lib/groups";
import { distance, landmarks } from "@/lib/places";
import { track } from "@/lib/analytics";
import { useDownload, useEnquiry, useExplorer, type Preset } from "@/lib/store";
import { Icon } from "../Icon";
import { PlanSVG } from "../PlanSVG";
import { tourIds, tourLength, TOURS } from "@/lib/tour";
import { Tour } from "./Tour";

const Scene = dynamic(() => import("./Scene"), { ssr: false });
const presets: [Preset, string][] = [["hero", "Full building"], ["entrance", "Entrance"], ["facade", "Other façade"], ["podium", "Amenity podium"], ["aerial", "Bird’s eye"], ["terrace", "Terrace"], ["area", "Neighbourhood"]];

class Boundary extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}
const hasWebGL = () => { try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } };

export function ExplorerApp() {
  const s = useExplorer(), show = useEnquiry((x) => x.show), ask = useDownload((x) => x.ask);
  const root = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null);
  const [ready, setReady] = useState(false), [fail, setFail] = useState(false), [checked, setChecked] = useState(false), [sheet, setSheet] = useState(false), [folded, setFolded] = useState(false), [find, setFind] = useState(false), [full, setFull] = useState(false);
  const l = s.level ? levelById.get(s.level)! : null, u = s.unit ? unitById.get(s.unit) : undefined, shop = s.unit?.startsWith("S") ? shops.find((x) => x.id === s.unit) : undefined;
  const residential = l?.category === "typical" || l?.category === "refuge";
  const depth = useRef<string>("building");
  const onReady = useCallback(() => setReady(true), []);

  useEffect(() => { // open directly at a floor or home from a shared link
    const ok = hasWebGL(); setFail(!ok); setChecked(true);
    const read = (initial: boolean) => {
      const q = new URLSearchParams(location.search), unit = q.get("unit"), floor = q.get("floor"), bhk = Number(q.get("bhk")) as Bhk, st = useExplorer.getState();
      if (initial) st.set({ view: "building", level: null, unit: null, flat: false, bhk: [2, 3, 4].includes(bhk) ? bhk : 0 });
      if (unit && unitById.has(unit)) st.openUnit(unit); else if (floor && levelById.has(floor)) st.openFloor(floor);
      else if (!ok) st.openFloor("12"); else if (!initial) st.set({ view: "building", level: null, unit: null });
      depth.current = useExplorer.getState().view;
    };
    const back = () => read(false);
    read(true); track("explorer_opened");
    addEventListener("popstate", back); return () => removeEventListener("popstate", back);
  }, []);
  useEffect(() => {
    if (!checked) return;
    const q = new URLSearchParams(); if (s.view === "unit" && u) q.set("unit", u.id); else if (s.view === "floor" && s.level) q.set("floor", s.level);
    // moving between building, floor and home adds a Back step; stepping through floors does not
    history[depth.current === s.view || s.tour !== null ? "replaceState" : "pushState"](null, "", q.size ? `?${q}` : location.pathname);
    depth.current = s.view;
  }, [checked, s.view, s.level, s.tour, u]);
  useEffect(() => { const f = () => { const on = !!document.fullscreenElement; setFull(on); if (!on) { const x = useExplorer.getState(); x.set({ presenting: false }); if (x.tour !== null) x.endTour(); } }; document.addEventListener("fullscreenchange", f); return () => document.removeEventListener("fullscreenchange", f); }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]") || /INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName)) return;
      const x = useExplorer.getState();
      if (x.tour !== null) {
        const d = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key]; // also what hand-held presentation remotes send
        if (d) { e.preventDefault(); x.goTour(x.tour + d); } else if (e.key === " " && !(e.target as HTMLElement).closest("button, a")) { e.preventDefault(); x.playTour(); } else if (e.key === "Escape") x.endTour();
        return;
      }
      if (e.key === "PageUp" || (x.presenting && e.key === "ArrowUp")) { e.preventDefault(); x.step(1); }
      if (e.key === "PageDown" || (x.presenting && e.key === "ArrowDown")) { e.preventDefault(); x.step(-1); }
      if (e.key === "Escape") { if (x.view !== "building") x.back(); else if (x.level) x.selectLevel(null); else x.set({ presenting: false }); }
    };
    addEventListener("keydown", key); return () => removeEventListener("keydown", key);
  }, []);
  const fullscreen = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await root.current?.requestFullscreen(); } catch { /* not offered on some phones */ } };
  const present = async () => { const on = !s.presenting; s.set({ presenting: on }); if (!on && s.tour !== null) s.endTour(); try { if (on && !document.fullscreenElement) await root.current?.requestFullscreen(); else if (!on && document.fullscreenElement) await document.exitFullscreen(); } catch { /* the page-filling layout still applies */ } };
  const plan2d = (s.flat || fail) && l && s.view !== "building";
  const title = u && s.view !== "building" ? `Apartment ${u.id}` : shop ? `Shop ${shop.number}` : l ? l.name : site.name;
  // on phones the panel stays closed over a floor or home, and opens when there is a choice to act on
  useEffect(() => { setSheet(s.view === "building" ? !!s.level : s.view === "floor" && !!s.unit); }, [s.view, s.level, s.unit]);
  const chosen = groups.filter((g) => s.groups.includes(g.id)); // the list follows the categories chosen on the map
  const pickLevel = (id: string) => { if (s.view === "building" && !fail) s.selectLevel(id === s.level ? null : id); else s.openFloor(id); };

  const film = s.tour !== null && !!TOURS[s.tourId].stops[s.tour].look.shot, touring = s.tour !== null && (s.playing || film); // while a tour plays, only the model and the caption are on screen; the film stays that way when paused
  const takeOver = (e: React.SyntheticEvent) => { if (s.playing && touring && !(e.target as HTMLElement).closest("[data-tour], dialog")) s.set({ playing: false }); };

  return (
    <div ref={root} className={`explorer ${s.presenting ? "presenting" : ""} ${touring ? "touring" : ""}`} data-ready={ready || undefined} onPointerDownCapture={takeOver} onWheelCapture={takeOver}>
      {checked && !fail && <Boundary onFail={() => { setFail(true); if (useExplorer.getState().view === "building") useExplorer.getState().openFloor("12"); }}><Scene onReady={onReady} /></Boundary>}
      {!ready && !fail && <div role="status" className="absolute inset-0 z-10 grid place-items-center bg-emerald-900 text-ivory"><div className="text-center"><img src="/images/logo-eden.webp" alt="" className="mx-auto w-40" /><p className="mt-6 text-sm">Building the 3D model…</p></div></div>}
      {plan2d && <div className="absolute inset-0 z-[6] grid place-items-center overflow-auto bg-ivory px-4 pb-44 pt-20 md:pb-20 md:pl-28 md:pr-88"><PlanSVG svgRef={svg} level={l} unit={s.unit} only={s.view === "unit" ? s.unit ?? undefined : undefined} onSelect={s.view === "floor" ? s.selectUnit : undefined} className="max-h-full w-full" /></div>}

      {/* Breadcrumbs and mode controls */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-start justify-between gap-2">
        <nav aria-label="Explorer position" className="glass pointer-events-auto flex max-w-full items-center">
          {s.view !== "building" && !(fail && s.view === "floor") && <button className="tool" onClick={s.back} aria-label={s.view === "unit" ? "Back to floor" : "Back to building"}><Icon name="back" /></button>}
          {!fail && <button className="tool" aria-current={s.view === "building"} onClick={s.toBuilding}>Building</button>}
          {l && <button className="tool" aria-current={s.view === "floor"} onClick={() => s.openFloor(l.id)}>{l.name}</button>}
          {u && s.view !== "building" && <button className="tool" aria-current={s.view === "unit"} onClick={() => s.openUnit(u.id)}>{u.id}</button>}
        </nav>
        {!fail && s.view === "building" && !l && !s.exploded && !s.bhk && (
          <div role="group" aria-label="Names on the map" className="order-last flex w-full min-w-0 overflow-x-auto md:order-none md:w-auto md:flex-1">
            <div className="glass pointer-events-auto flex shrink-0 md:mx-auto">{groups.map((g) => <button key={g.id} className="tool" aria-pressed={s.groups.includes(g.id)} onClick={() => s.toggleGroup(g.id)}>{g.name}</button>)}</div>
          </div>
        )}
        <div className="glass pointer-events-auto flex flex-wrap">
          <button aria-label="Find a home" className="tool" aria-pressed={find} onClick={() => setFind(!find)}><Icon name="search" /><span className="hidden sm:inline">Find a home</span></button>
          {!fail && <button className="tool" aria-pressed={s.night} onClick={() => s.set({ night: !s.night })} aria-label="Evening lighting"><Icon name={s.night ? "moon" : "sun"} /><span className="hidden lg:inline">{s.night ? "Evening" : "Day"}</span></button>}
          {!fail && <button className="tool hidden md:inline-flex" aria-pressed={s.presenting} onClick={present} aria-label="Sales presentation mode"><Icon name="screen" /><span className="hidden lg:inline">Present</span></button>}
          <button className="tool" aria-pressed={full} onClick={fullscreen} aria-label="Fullscreen"><Icon name="full" /></button>
        </div>
      </div>

      <FloorRail onPick={pickLevel} large={s.presenting} />
      {find && <Finder close={() => setFind(false)} />}

      {/* Information panel */}
      <aside aria-label="Details" className={`glass absolute inset-x-3 bottom-[7.4rem] z-20 md:inset-x-auto md:bottom-auto md:right-3 md:top-20 md:flex md:max-h-[calc(100%-10rem)] md:flex-col ${s.presenting ? "md:text-lg" : ""} ${folded ? "" : s.presenting ? "md:w-[27rem]" : "md:w-80"}`}>
        <button className="flex w-full cursor-pointer items-center justify-between px-4 py-2.5 text-left md:hidden" aria-expanded={sheet} onClick={() => setSheet(!sheet)}><span className="font-display text-xl">{title}</span><Icon name={sheet ? "down" : "up"} /></button>
        <h2 className="hidden shrink-0 md:block"><button className="group flex w-full cursor-pointer items-center justify-between gap-4 py-2 pr-2 pl-5 text-left text-3xl" aria-expanded={!folded} aria-controls="explorer-details" title={folded ? "Show details" : "Collapse"} onClick={() => setFolded(!folded)}>{title}<span className="grid size-11 shrink-0 place-items-center border border-emerald-700 group-hover:bg-emerald-700"><Icon name={folded ? "down" : "up"} /></span></button></h2>
        <div id="explorer-details" className={`${sheet ? "block" : "hidden"} max-h-[34dvh] overflow-y-auto px-4 pb-4 ${folded ? "md:hidden" : "md:block"} md:max-h-none md:min-h-0 md:px-5 md:pb-5`} aria-live="polite">
          {u && s.view !== "building" ? (
            <>
              <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[.9em]"><dt className="text-emerald-200">Layout</dt><dd>{u.layout}</dd><dt className="text-emerald-200">Floor</dt><dd>{l!.name}</dd><dt className="text-emerald-200">Outlook</dt><dd>{u.outlook.join(", ")}</dd><dt className="text-emerald-200">Area</dt><dd>{areaNote}</dd></dl>
              {s.view === "floor" ? <button className="btn btn-gold mt-4 w-full" onClick={() => s.openUnit(u.id)}>Explore apartment</button> : flags.showRoomDimensions && (
                <details className="mt-4" open={!s.presenting ? undefined : true}><summary className="cursor-pointer py-1 text-sm font-semibold">Room sizes</summary><table className="mt-1 w-full text-[.85em]"><tbody>{roomList(residentialPlan(l!), u.suffix, u.bhk).map((r, i) => <tr key={i} className="border-t border-emerald-800"><th scope="row" className="py-1 text-left font-normal">{r.label}</th><td className="text-right tabular-nums">{metres(r.dim)}</td></tr>)}</tbody></table></details>
              )}
              <div className="mt-4 grid gap-2"><button className={`btn ${s.view === "unit" ? "btn-gold" : "btn-line"}`} onClick={() => show("enquiry", { level: u.level, unit: u.id })}>Enquire now</button><div className="grid grid-cols-2 gap-2"><button className="btn btn-line px-2 text-sm" onClick={() => show("pricing", { level: u.level, unit: u.id })}>Request pricing</button><button className="btn btn-line px-2 text-sm" onClick={() => show("site_visit", { level: u.level, unit: u.id })}>Book a visit</button></div></div>
              <p className="mt-3 text-[.76rem] leading-snug text-emerald-200">Furniture and finishes are illustrative. Shown for exploration; ask us about availability.</p>
            </>
          ) : shop ? (
            <><p className="mt-1 text-[.9em]">Ground floor commercial unit. {areaNote}</p><button className="btn btn-gold mt-4 w-full" onClick={() => show("commercial", { level: "G", unit: shop.id })}>Enquire about this shop</button></>
          ) : l ? (
            <>
              <p className="mt-1 text-[.9em]">{categoryLabel[l.category]}{levelSummary(l) !== categoryLabel[l.category] && !levelSummary(l).startsWith("11") ? `. ${levelSummary(l)}` : ""}.</p>
              <p className="text-[.9em] text-emerald-200">{l.elevation.toFixed(2)} m above ground</p>
              {s.view === "building" ? <button className="btn btn-gold mt-4 w-full" onClick={() => s.openFloor()}>Explore floor</button> : <p className="mt-3 text-[.85em]">{residential ? "Select an apartment on the plan or below." : l.id === "G" ? "Select a shop on the plan." : ""}</p>}
              {residential && <ul className="mt-3 grid grid-cols-3 gap-1.5">{unitsOn(l.id).map((x) => <li key={x.id}><button className="tool w-full flex-col gap-0 border border-emerald-700" onClick={() => { s.openFloor(l.id); s.selectUnit(x.id); }}><b className="text-[.95rem]">{x.id}</b><span>{x.bhk} BHK</span></button></li>)}</ul>}
              {l.id === "G" && s.view === "floor" && <ul className="mt-3 grid grid-cols-4 gap-1.5">{shops.map((x) => <li key={x.id}><button className="tool w-full border border-emerald-700 px-1" aria-label={`Shop ${x.number}`} onClick={() => s.selectUnit(x.id)}>{x.number}</button></li>)}</ul>}
            </>
          ) : (
            <>
              <p className="mt-1 text-[.9em]">Turn the building, then choose a floor from the model or the list.</p>
              <h3 className="mt-4 font-sans text-sm font-semibold">Show homes by size</h3>
              <div className="mt-2 grid grid-cols-3 gap-1.5">{([2, 3, 4] as Bhk[]).map((b) => <button key={b} className="tool border border-emerald-700" aria-pressed={s.bhk === b} onClick={() => s.set({ bhk: s.bhk === b ? 0 : b })}>{b} BHK</button>)}</div>
              {!!s.bhk && <p className="mt-2 text-[.85em]" role="status">{searchUnits({ bhk: s.bhk }).length} homes of this size, highlighted in gold.</p>}
              <h3 className="mt-4 font-sans text-sm font-semibold">{chosen.length ? chosen.map((g) => g.name).join(", ") : "Nearby places"}</h3>
              <ul className="mt-1">{landmarks.filter((p) => !p.proposed && (!chosen.length || p.id === s.place || s.groups.includes(groupOf(p)!))).map((p) => <li key={p.id}><button className="tool w-full justify-between! gap-3 px-2! text-left" aria-pressed={s.place === p.id} onClick={() => s.showPlace(p.id)}><span className="whitespace-normal">{p.name}</span><span className="shrink-0 tabular-nums opacity-80">{distance(p.dist)}</span></button>{s.place === p.id && <button className="tool w-full border border-gold" onClick={() => s.showPlace(p.id, !s.close)}>{s.close ? "See it with the tower" : "Look closer"}</button>}</li>)}</ul>
              <p className="mt-2 text-xs text-emerald-200">Straight-line distances. Areas with a dashed outline are proposed and not built yet. Heights of surrounding buildings are approximate. Map data © <a className="link" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>.</p>
            </>
          )}
        </div>
      </aside>

      {/* View tools */}
      {s.tour !== null ? <Tour /> : s.presenting && s.view === "building" && !l && !fail && ready ? (
        <div role="group" aria-label="Tours" className="absolute bottom-6 left-1/2 z-20 flex -translate-x-1/2 gap-3">{tourIds.map((id) => <button key={id} type="button" className="btn btn-gold text-lg whitespace-nowrap" onClick={() => s.startTour(id)}><Icon name="play" />{TOURS[id].name}<span className="text-sm font-medium">{tourLength(id)}</span></button>)}</div>
      ) : !s.presenting || s.view !== "building" ? (
        <div className="glass absolute inset-x-3 bottom-3 z-20 flex overflow-x-auto md:inset-x-auto md:left-1/2 md:max-w-[calc(100%-8rem)] md:-translate-x-1/2" role="toolbar" aria-label="View controls">
          {s.view === "building" ? (
            <>{presets.map(([k, t]) => <button key={k} className="tool" aria-pressed={s.preset === k && !l && !s.place} onClick={() => s.setPreset(k)}>{t}</button>)}<button className="tool" aria-pressed={s.exploded} onClick={() => s.set({ exploded: !s.exploded, place: null })}><Icon name="layers" />Separate floors</button><button className="tool" onClick={() => { s.selectLevel(null); s.set({ bhk: 0, exploded: false, groups: [] }); s.resetCamera(); }}><Icon name="reset" />Reset</button></>
          ) : (
            <>
              {s.view === "floor" && <><button className="tool" disabled={l?.id === "G"} onClick={() => s.step(-1)} aria-label="Floor below"><Icon name="down" /></button><button className="tool" disabled={l?.id === "T"} onClick={() => s.step(1)} aria-label="Floor above"><Icon name="up" /></button></>}
              {!fail && <button className="tool" aria-pressed={s.flat} onClick={() => s.set({ flat: !s.flat })}>{s.flat ? "Show 3D" : "Show 2D plan"}</button>}
              {!plan2d && <><button className="tool" aria-pressed={s.top} onClick={() => s.set({ top: !s.top })}><Icon name="top" />From above</button>{l?.category !== "terrace" && <button className="tool" aria-pressed={s.furniture} onClick={() => s.set({ furniture: !s.furniture })}><Icon name="sofa" />{l?.category === "parking" ? "Vehicles" : "Furniture"}</button>}<button className="tool" aria-pressed={s.labels} onClick={() => s.set({ labels: !s.labels })}><Icon name="tag" />Labels</button><button className="tool" onClick={s.resetCamera}><Icon name="reset" />Reset</button></>}
              {residential && <button className="tool" onClick={() => { const title = s.view === "unit" && u ? `Apartment ${u.id}` : l!.name, sub = s.view === "unit" && u ? `${u.layout}, ${l!.name}` : categoryLabel[l!.category], id = u?.id ?? l!.id; ask(`Floor plan: ${title}`, async () => { if (!svg.current) { s.set({ flat: true }); await new Promise((r) => setTimeout(r, 120)); } if (svg.current) { await downloadPlan(svg.current, title, sub); track("plan_downloaded", { id }); } }); }}><Icon name="download" />Download plan</button>}
            </>
          )}
        </div>
      ) : null}
      {fail && <p className="glass absolute inset-x-3 top-18 z-20 px-4 py-2 text-sm md:left-28 md:right-auto">This device cannot show the 3D model, so you are seeing the interactive floor plans. Every home is still here.</p>}
      {ready && s.view === "building" && !l && !s.presenting && <p className="hint pointer-events-none absolute bottom-20 left-24 z-10 hidden bg-emerald-950/80 px-3 py-1.5 text-xs text-ivory md:block">Drag to turn. Scroll to zoom. Right-drag to move. <Link href="/floor-plans" className="link pointer-events-auto">Prefer 2D plans?</Link></p>}
    </div>
  );
}

function FloorRail({ onPick, large }: { onPick: (id: string) => void; large: boolean }) {
  const { level, hover, set, view, bhk } = useExplorer(), list = useRef<HTMLUListElement>(null);
  useEffect(() => { // keep the chosen floor in view without moving the page
    const el = list.current, b = el?.querySelector<HTMLElement>(`[data-l="${level}"]`);
    if (el && b) el.scrollTo({ top: b.offsetTop - el.clientHeight / 2, left: b.offsetLeft - el.clientWidth / 2, behavior: "smooth" });
  }, [level]);
  return (
    <nav aria-label="Floors" className="glass absolute inset-x-3 bottom-[3.9rem] z-20 md:inset-x-auto md:bottom-20 md:left-3 md:top-20">
      <ul ref={list} className="relative flex h-full overflow-auto md:flex-col [scrollbar-width:thin]">
        {[...levels].reverse().map((l) => {
          const has = !bhk || unitsOn(l.id).some((u) => u.bhk === bhk);
          return (
            <li key={l.id} data-l={l.id} className="md:grow">
              <button className={`tool h-full w-full ${large ? "min-h-11 px-5 text-lg" : "md:min-h-7 md:px-3"} ${hover === l.id ? "bg-emerald-700" : ""} ${has ? "" : "opacity-45"}`} aria-current={level === l.id} aria-label={`${l.name}, ${levelSummary(l)}`}
                onPointerEnter={(e) => e.pointerType === "mouse" && view === "building" && set({ hover: l.id })} onPointerLeave={() => set({ hover: null })} onClick={() => onPick(l.id)}>
                <span className="w-5 text-center font-semibold tabular-nums">{l.short}</span><span aria-hidden="true" className={`h-1.5 rounded-full ${l.category === "refuge" ? "w-2.5 border border-gold" : l.category === "typical" ? "w-4 bg-gold/70" : l.category === "amenity" ? "w-4 bg-[#6cb6cc]" : "w-1.5 bg-ivory/50"}`} />
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Finder({ close }: { close: () => void }) {
  const s = useExplorer(), [q, setQ] = useState(""), [bhk, setBhk] = useState<Bhk | 0>(0), [out, setOut] = useState("");
  const found = searchUnits({ query: q, bhk, outlook: out });
  return (
    <section aria-label="Find a home" className="absolute inset-x-3 top-16 z-30 max-h-[70%] overflow-y-auto bg-paper p-4 text-ink shadow-xl md:left-auto md:right-3 md:top-20 md:w-96">
      <div className="flex items-center justify-between"><h2 className="text-2xl text-emerald-900">Find a home</h2><button className="grid size-11 cursor-pointer place-items-center" onClick={close} aria-label="Close search"><Icon name="close" /></button></div>
      <label className="mt-2 block text-sm font-semibold">Apartment number<input autoFocus className="field mt-1" inputMode="numeric" value={q} onChange={(e) => setQ(e.target.value.replace(/\D/g, "").slice(0, 4))} /></label>
      <div className="mt-3 flex flex-wrap gap-2">{([0, 2, 3, 4] as const).map((b) => <button key={b} className="chip" aria-pressed={bhk === b} onClick={() => setBhk(b)}>{b ? `${b} BHK` : "Any size"}</button>)}</div>
      <label className="mt-3 block text-sm font-semibold">Outlook<select className="field mt-1" value={out} onChange={(e) => setOut(e.target.value)}><option value="">Any</option><option>Central Park</option><option>Hill view</option><option>Podium garden</option><option>15 m road</option></select></label>
      <p className="mt-3 text-sm" role="status">{found.length} homes</p>
      <ul className="mt-2 grid grid-cols-4 gap-1.5">{found.map((u) => <li key={u.id}><button className="w-full cursor-pointer border border-[#b9b19f] py-1.5 text-center text-sm hover:bg-gold-light" onClick={() => { s.openUnit(u.id); close(); }}><b className="block">{u.id}</b><span className="text-xs">{u.bhk} BHK</span></button></li>)}</ul>
      {!found.length && <p className="text-sm">No home matches. Homes start on the 5th floor, for example 501 or 1203.</p>}
    </section>
  );
}
