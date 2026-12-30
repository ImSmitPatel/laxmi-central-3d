import type { Metadata } from "next";
import Link from "next/link";
import { HomeSearch } from "@/components/HomeSearch";
import { PageHead } from "@/components/PageHead";
import { PlanSVG } from "@/components/PlanSVG";
import { levelById, unitById } from "@/lib/building";
import { areaNote } from "@/lib/config";
import { configurations } from "@/lib/content";
export const metadata: Metadata = { title: "2, 3 and 4 BHK residences", description: "Search all 122 homes at Laxmi Central by size, floor and outlook, and open any of them in 3D.", alternates: { canonical: "/residences" } };
export default function Page() {
  return (
    <>
      <PageHead title="Residences"><p>122 homes across 21 floors, in 2, 3 and 4 BHK layouts. {areaNote}</p></PageHead>
      <section className="wrap divide-y divide-sand py-8">{configurations.map((c) => <article key={c.slug} className="grid items-center gap-8 py-12 md:grid-cols-[1fr_1.2fr]"><div className="grid h-96 place-items-center bg-ivory p-6"><PlanSVG level={levelById.get(unitById.get(c.sample)!.level)!} only={c.sample} plain className="size-full" /></div><div><h2 className="text-4xl text-emerald-900 md:text-5xl">{c.name}</h2><p className="mt-2 font-medium text-gold-ink">{c.count} homes, {c.floors}</p><p className="mt-4 max-w-[54ch] text-mute">{c.blurb}</p><div className="mt-7 flex flex-wrap gap-3"><Link href={`/residences/${c.slug}`} className="btn btn-dark">See {c.name} plans</Link><Link href={`/explore?unit=${c.sample}`} className="btn btn-line">Open {c.sample} in 3D</Link></div></div></article>)}</section>
      <section id="search" className="bg-ivory py-16 md:py-24"><div className="wrap"><h2 className="mb-8 text-4xl md:text-5xl">Find a home</h2><HomeSearch /></div></section>
    </>
  );
}
