"use client";
import { useEffect, useRef } from "react";
import { site } from "@/lib/config";
import { useEnquiry, useExplorer } from "@/lib/store";
import { clock, TOURS } from "@/lib/tour";
import { Icon } from "../Icon";

/** Caption and controls of the tours. A tour moves on by itself; touching the model pauses it, so a presenter can take over at any point. */
export function Tour() {
  const { tour, tourId, playing, goTour, playTour, startTour, endTour } = useExplorer(), visit = useEnquiry((x) => x.show), asking = useEnquiry((x) => x.open);
  const bar = useRef<HTMLSpanElement>(null), veil = useRef<HTMLDivElement>(null), stops = TOURS[tourId].stops, at = tour ?? 0, stop = stops[at], last = at === stops.length - 1, film = !!stop.look.shot;
  useEffect(() => { if (bar.current) bar.current.style.transform = "scaleX(0)"; }, [at, tourId]);
  useEffect(() => {
    if (veil.current) veil.current.style.opacity = "0";
    if (!playing || asking) return;
    let id = 0, before = performance.now();
    const tick = (now: number) => { // counted only while the page is being drawn, so a covered window does not run ahead
      clock.spent += Math.min(now - before, 100) / 1000; before = now;
      // the veil gives a short dip to dark between flights
      const t = clock.spent, k = Math.min(1, t / stop.seconds); if (veil.current) veil.current.style.opacity = String(Math.max(0, 1 - t / 0.7, last ? 0 : 1 - (stop.seconds - t) / 0.5)); if (bar.current) bar.current.style.transform = `scaleX(${k})`;
      if (k < 1) id = requestAnimationFrame(tick); else if (!last) goTour(at + 1);
    };
    id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id);
  }, [playing, asking, at, stop, last, goTour]);
  const marks = <ol className="flex gap-1">{stops.map((x, i) => (
    <li key={x.id} className="flex-1"><button type="button" className="block w-full cursor-pointer py-2" aria-label={`Stop ${i + 1}: ${x.title}`} aria-current={i === at ? "step" : undefined} onClick={() => goTour(i)}>
      <span className="block h-1 overflow-hidden bg-emerald-700"><span ref={i === at ? bar : undefined} key={i === at ? "now" : "other"} className="block h-full origin-left bg-gold" style={{ transform: `scaleX(${i < at ? 1 : 0})` }} /></span>
    </button></li>))}</ol>;
  const buttons = <>
    <button type="button" className="tool" disabled={!at} style={at ? undefined : { opacity: 0.4 }} onClick={() => goTour(at - 1)} aria-label="Previous stop"><Icon name="back" /></button>
    {last ? <button type="button" className="tool" onClick={() => startTour(tourId)}><Icon name="reset" />Play again</button>
      : <button type="button" className="tool" onClick={playTour}><Icon name={playing ? "pause" : "play"} />{playing ? "Pause" : "Resume"}</button>}
    <button type="button" className="tool" disabled={last} style={last ? { opacity: 0.4 } : undefined} onClick={() => goTour(at + 1)} aria-label="Next stop"><Icon name="next" /></button>
    <span className="ml-2 text-xs tabular-nums text-emerald-200">{at + 1} of {stops.length}</span>
    <button type="button" className="tool ml-auto" onClick={endTour}><Icon name="close" />End tour</button>
  </>;
  const book = last && <div className="flex flex-wrap items-center gap-3 pt-4"><button type="button" className="btn btn-gold" onClick={() => visit("site_visit")}>Book a site visit</button><a className="btn btn-line" href={site.phoneHref}>{site.phone}</a></div>;
  if (film) return (
    <section data-tour aria-label={TOURS[tourId].name} className="pointer-events-none absolute inset-0 z-30 text-ivory">
      {stop.look.shot === "metro" && <Cab />}
      <div ref={veil} className="absolute inset-0 bg-emerald-950 opacity-0" />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-emerald-950/90 via-emerald-950/45 to-transparent px-6 pt-32 pb-3 md:px-12">
        <div key={stop.id} className="tour-title" aria-live="polite"><h2 className="text-4xl md:text-6xl">{stop.title}</h2><p className="mt-2 max-w-[60ch] text-base md:text-xl">{stop.text}</p></div>
        <div className="pointer-events-auto w-fit">{book}</div>
        <div className="pointer-events-auto mt-4">{marks}<div className="flex items-center">{buttons}</div></div>
      </div>
    </section>
  );
  return (
    <section data-tour aria-label={TOURS[tourId].name} className={`glass absolute inset-x-3 bottom-3 z-30 md:inset-x-auto md:bottom-6 md:left-28 ${playing ? "md:w-[min(34rem,40vw)]" : "md:w-[clamp(20rem,100vw-36rem,34rem)]"}`}>
      <div className="px-5 pt-4">{marks}</div>
      <div className="px-5 pt-2" aria-live="polite"><h2 className="text-3xl md:text-4xl">{stop.title}</h2><p className="mt-2 text-base md:text-lg">{stop.text}</p>{stop.note && <p className="mt-2 text-xs text-emerald-200">{stop.note}</p>}</div>
      <div className="px-5">{book}</div>
      <div className="mt-3 flex items-center border-t border-emerald-800 px-2 py-1">{buttons}</div>
    </section>
  );
}
/** The driver's window of the metro train, drawn over the view. */
function Cab() {
  return (
    <svg className="absolute inset-0 size-full" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
      <path fillRule="evenodd" fill="#1b2023" d="M0 0H1600V900H0ZM150 70Q800 18 1450 70Q1482 74 1490 110L1556 700Q1558 742 1516 748Q800 800 84 748Q42 742 44 700L110 110Q118 74 150 70Z" />
      <path fill="none" stroke="#e0358b" strokeWidth="10" d="M150 62Q800 10 1450 62Q1490 66 1498 108L1564 700" /><path fill="none" stroke="#e0358b" strokeWidth="10" d="M150 62Q110 66 102 108L36 700" />
    </svg>
  );
}
