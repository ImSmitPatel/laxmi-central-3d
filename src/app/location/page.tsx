import type { Metadata } from "next";
import { Img } from "@/components/Img";
import { PageHead } from "@/components/PageHead";
import { site } from "@/lib/config";
import { journeys } from "@/lib/content";
export const metadata: Metadata = { title: "Location and connectivity", description: "Sector 19, Kharghar: minutes from Central Park, the metro, the golf course and the Mumbai–Pune Highway.", alternates: { canonical: "/location" } };
export default function Page() {
  return (
    <>
      <PageHead title="Sector 19, Kharghar"><p>Central Park, the metro and the golf course are each about two minutes away.</p></PageHead>
      <figure><div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Illustrated map, scrolls sideways on small screens"><Img name="map-labelled" alt="Illustrated map showing Laxmi Central in Sector 19 with Central Park, the golf course, ISKCON temple, Central Park metro station and nearby schools" sizes="(min-width: 900px) 100vw, 900px" className="w-full min-w-[56rem]" /></div><figcaption className="wrap py-3 text-sm text-mute">Illustrated map from the project brochure. Not to scale.</figcaption></figure>
      <section className="wrap grid gap-12 py-14 md:grid-cols-[1fr_1.4fr]"><div><h2 className="text-4xl md:text-5xl">How close is it?</h2><p className="mt-4 text-mute">Approximate journey times as published in the brochure. Actual times depend on traffic and route.</p><address className="mt-6 not-italic">{site.address.map((a) => <span key={a} className="block">{a}</span>)}</address><a className="btn btn-dark mt-6" target="_blank" rel="noopener" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Sector 19 Kharghar Navi Mumbai 410210")}`}>Open in Google Maps</a></div><dl className="grid content-start sm:grid-cols-2 sm:gap-x-10">{journeys.map(([n, t]) => <div key={n} className="flex justify-between gap-4 border-t border-sand py-3.5"><dt>{n}</dt><dd className="whitespace-nowrap font-semibold text-emerald-900">{t}</dd></div>)}</dl></section>
      <section className="grid md:grid-cols-2">{([["central-park", "Central Park"], ["golf-course", "Golf course"]] as const).map(([n, t]) => <figure key={n} className="relative aspect-[4/3] overflow-hidden"><Img name={n} alt={t + ", Kharghar"} sizes="(min-width: 768px) 50vw, 100vw" className="drift size-full object-cover" /><figcaption className="absolute bottom-0 left-0 bg-emerald-950/85 px-4 py-2 text-ivory">{t}. Artistic impression</figcaption></figure>)}</section>
    </>
  );
}
