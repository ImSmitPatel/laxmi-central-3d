import type { Metadata } from "next";
import Link from "next/link";
import { Img } from "@/components/Img";
import { PageHead } from "@/components/PageHead";
import { site } from "@/lib/config";
export const metadata: Metadata = { title: "Project overview", description: "A G+25 residential tower with shops, three parking levels and a fourth-floor amenity podium in Sector 19, Kharghar.", alternates: { canonical: "/overview" } };
const facts = [["Address", site.address.join(", ")], ["Building", "Ground plus 25 storeys"], ["Homes", "122 homes in 2, 3 and 4 BHK layouts, from the 5th floor up"], ["Commercial", "11 shops on the ground floor"], ["Parking", "Three podium levels, 1st to 3rd floor"], ["Amenities", "Open podium on the 4th floor"], ["Lifts", "Two passenger lifts and one fire lift"], ["Plot", "2,283 sq. m."], ["Terrace level", "83.70 m"], ["Architect", site.architect], ["RCC consultant", site.structural], ["MahaRERA", site.rera]];
export default function Page() {
  return (
    <>
      <PageHead title="One tower, on its own block"><p>Laxmi Central stands on a plot with roads on all four sides. Homes begin above a five-level podium, clear of the street.</p></PageHead>
      <section className="wrap grid gap-12 py-16 md:grid-cols-[1fr_1.1fr] md:py-24"><Img name="render-27" alt="Laxmi Central from above, showing roads on all sides and the podium garden" sizes="(min-width: 768px) 45vw, 100vw" className="w-full" /><dl>{facts.map(([k, v]) => <div key={k} className="grid grid-cols-[8.5rem_1fr] gap-4 border-t border-sand py-3.5"><dt className="font-semibold text-emerald-900">{k}</dt><dd>{v}</dd></div>)}</dl></section>
      <section className="bg-ivory py-16 md:py-24"><div className="wrap grid items-center gap-12 md:grid-cols-2"><div><h2 className="text-4xl md:text-5xl">Built around light and outlook</h2><p className="mt-5 max-w-[54ch] text-mute">Four homes on each typical floor look towards Central Park. The other two look south over the podium garden. Two ventilation shafts bring air to bathrooms at the centre of the plan.</p><p className="mt-4 max-w-[54ch] text-mute">On the 8th, 13th, 18th and 23rd floors one home gives way to an open refuge area, and its neighbour gains a fourth bedroom.</p><div className="mt-8 flex flex-wrap gap-3"><Link href="/explore" className="btn btn-dark">Explore in 3D</Link><Link href="/floor-plans" className="btn btn-line">Floor plans</Link></div></div><Img name="render-10" alt="The tower rising over the podium garden" sizes="(min-width: 768px) 45vw, 100vw" className="w-full" /></div></section>
    </>
  );
}
