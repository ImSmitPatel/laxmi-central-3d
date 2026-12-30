import type { Metadata } from "next";
import Link from "next/link";
import { EnquireButton } from "@/components/EnquiryDialog";
import { Img } from "@/components/Img";
import { PageHead } from "@/components/PageHead";
import { PlanSVG } from "@/components/PlanSVG";
import { levelById, shops } from "@/lib/building";
export const metadata: Metadata = { title: "Commercial spaces", description: "Eleven ground-floor shops with road frontage in Sector 19, Kharghar.", alternates: { canonical: "/commercial" } };
export default function Page() {
  return (
    <>
      <PageHead title="Eleven shops on the street"><p>Ground-floor units along the 15 m roads, with full-height glass fronts and 122 homes above.</p></PageHead>
      <figure><Img name="retail" alt="Glass shopfronts along the podium" sizes="100vw" className="max-h-[38rem] w-full object-cover" /><figcaption className="wrap py-3 text-sm text-mute">Artistic impression. The retail brands shown are illustrative and do not indicate confirmed tenants.</figcaption></figure>
      <section className="wrap grid gap-12 py-14 lg:grid-cols-[1.4fr_1fr]"><div className="bg-ivory p-4"><PlanSVG level={levelById.get("G")!} className="w-full" /></div><div><h2 className="text-4xl">Choose a unit</h2><p className="mt-4 text-mute">Unit areas and terms are shared directly by the sales team.</p><ul className="mt-6 grid grid-cols-3 gap-2">{shops.map((s) => <li key={s.id}><EnquireButton intent="commercial" unit={s.id} level="G" className="chip w-full">Shop {s.number}</EnquireButton></li>)}</ul><Link href="/explore?floor=G" className="btn btn-dark mt-8">See the ground floor in 3D</Link></div></section>
    </>
  );
}
