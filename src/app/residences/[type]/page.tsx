import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EnquireButton } from "@/components/EnquiryDialog";
import { PageHead } from "@/components/PageHead";
import { PlanSVG } from "@/components/PlanSVG";
import { levelById, searchUnits, unitById } from "@/lib/building";
import { areaNote, flags } from "@/lib/config";
import { configurations } from "@/lib/content";
import { metres, residentialPlan, roomList } from "@/lib/plans";
type P = { params: Promise<{ type: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => configurations.map((c) => ({ type: c.slug }));
export async function generateMetadata({ params }: P): Promise<Metadata> { const { type } = await params, c = configurations.find((x) => x.slug === type); return c ? { title: `${c.name} homes in Kharghar`, description: `${c.name} floor plans and room sizes at Laxmi Central, Sector 19, Kharghar. ${c.count} homes, ${c.floors}.`, alternates: { canonical: `/residences/${c.slug}` } } : {}; }
export default async function Page({ params }: P) {
  const type = (await params).type, c = configurations.find((x) => x.slug === type);
  if (!c) notFound();
  const shown = c.bhk === 4 ? [c.sample] : c.types;
  return (
    <>
      <PageHead title={`${c.name} homes`}><p>{c.blurb}</p></PageHead>
      <div className="wrap divide-y divide-sand py-8">{shown.map((id) => { const u = unitById.get(id)!, l = levelById.get(u.level)!, rooms = roomList(residentialPlan(l), u.suffix, u.bhk); return (
        <section key={id} className="grid gap-10 py-14 lg:grid-cols-[1.3fr_1fr]"><div className="bg-ivory p-5"><PlanSVG level={l} only={id} className="max-h-[44rem] w-full" /></div><div><h2 className="text-4xl text-emerald-900">{c.bhk === 4 ? "4 BHK corner home" : `Apartments ending ${u.suffix}`}</h2><p className="mt-2 text-mute">{u.layout}. Looks towards {u.outlook.map((o) => (o === "15 m road" ? "the 15 m road" : o === "Podium garden" ? "the podium garden" : o === "Hill view" ? "the hills" : o)).join(" and ")}.</p>
          {flags.showRoomDimensions && <table className="mt-6 w-full"><caption className="sr-only">Room sizes</caption><tbody>{rooms.map((r, i) => <tr key={i} className="border-t border-sand"><th scope="row" className="py-2 text-left font-medium">{r.label}</th><td className="text-right tabular-nums">{metres(r.dim)}</td></tr>)}</tbody></table>}
          <p className="mt-5 bg-ivory px-4 py-3 text-sm">{areaNote}</p><div className="mt-6 flex flex-wrap gap-3"><Link href={`/explore?unit=${id}`} className="btn btn-dark">Open in 3D</Link><EnquireButton intent="pricing" unit={id} level={u.level} className="btn btn-line">Request pricing</EnquireButton></div></div></section>); })}</div>
      <section className="bg-ivory py-14"><div className="wrap"><h2 className="text-3xl">All {c.name} homes</h2><ul className="mt-5 flex flex-wrap gap-2">{searchUnits({ bhk: c.bhk }).map((u) => <li key={u.id}><Link href={`/explore?unit=${u.id}`} className="block border border-[#cfc5b0] bg-white px-3 py-1.5 text-sm font-semibold hover:bg-gold-light">{u.id}</Link></li>)}</ul></div></section>
    </>
  );
}
