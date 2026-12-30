import type { Metadata } from "next";
import Link from "next/link";
import { Img } from "@/components/Img";
import { PageHead } from "@/components/PageHead";
import { PlanSVG } from "@/components/PlanSVG";
import { levelById } from "@/lib/building";
import { amenities } from "@/lib/content";
export const metadata: Metadata = { title: "Amenities", description: "Pool, court, play area, jogging track, party lawn and fitness centre on the fourth-floor podium.", alternates: { canonical: "/amenities" } };
export default function Page() {
  return (
    <>
      <PageHead title="The fourth floor belongs to everyone"><p>An open podium with a pool, a court, a play area and a jogging track, lifted above the road and reached by lift from every home.</p></PageHead>
      <section className="wrap grid items-center gap-10 py-16 lg:grid-cols-[1.4fr_1fr]"><div className="bg-ivory p-4"><PlanSVG level={levelById.get("4")!} className="w-full" /></div><div><h2 className="text-4xl">Everything within one loop</h2><p className="mt-4 text-mute">The jogging track circles the play area and court. The pool and its timber deck sit on the sunny south-east corner, with the party lawn just behind.</p><Link href="/explore?floor=4" className="btn btn-dark mt-7">Explore the podium in 3D</Link></div></section>
      <section className="wrap grid gap-x-6 gap-y-12 pb-20 sm:grid-cols-2">{amenities.map((a) => <figure key={a.name} className="rise"><Img name={a.img} alt={a.name} sizes="(min-width: 640px) 38rem, 100vw" className="aspect-[3/2] w-full object-cover" /><figcaption className="mt-4"><h3 className="text-2xl text-emerald-900">{a.name}</h3><p className="mt-1 text-mute">{a.text}</p></figcaption></figure>)}</section>
      <p className="wrap pb-16 text-sm text-mute">The brochure also lists a jogging track, meditation room, library, society office and driver’s room. Images are artistic impressions and the final layout is subject to approval.</p>
    </>
  );
}
