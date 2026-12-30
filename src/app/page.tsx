import { BrochureButton } from "@/components/DownloadDialog";
import Link from "next/link";
import { DayEvening } from "@/components/DayEvening";
import { EnquireButton } from "@/components/EnquiryDialog";
import { Img } from "@/components/Img";
import { LevelIndex } from "@/components/LevelIndex";
import { PlanSVG } from "@/components/PlanSVG";
import { levelById, unitById } from "@/lib/building";
import { site } from "@/lib/config";
import { amenities, configurations, journeys } from "@/lib/content";

export default function Home() {
  const ld = { "@context": "https://schema.org", "@type": "ApartmentComplex", name: site.name, url: site.url, telephone: site.phone, numberOfAccommodationUnits: 122, address: { "@type": "PostalAddress", streetAddress: site.address[0], addressLocality: "Kharghar, Navi Mumbai", postalCode: "410210", addressCountry: "IN" } };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <section className="bg-emerald-900 text-ivory lg:grid lg:min-h-[calc(100dvh-4.5rem)] lg:grid-cols-[1fr_minmax(0,46vw)]">
        <div className="flex flex-col justify-between gap-10 px-5 pb-10 pt-10 lg:py-14 lg:pl-[max(1.25rem,calc((100vw-78rem)/2))] lg:pr-14">
          <img src="/images/logo-eden.webp" alt="Codename EDEN" width={861} height={660} className="h-auto w-36 lg:w-44" />
          <div>
            <h1 className="text-[clamp(2.9rem,6.2vw,6.2rem)] leading-[.98]">Where the greens never end</h1>
            <p className="mt-6 max-w-[44ch] text-lg text-emerald-200">2, 3 and 4 BHK homes beside Central Park, Kharghar. Walk through every floor and every home before you visit.</p>
            <div className="mt-8 flex flex-wrap gap-3"><Link href="/explore" className="btn btn-gold">Explore in 3D</Link><EnquireButton intent="site_visit" className="btn btn-line">Book a site visit</EnquireButton></div>
          </div>
          <dl className="grid grid-cols-3 gap-4 border-t border-emerald-700 pt-6">{[["G+25", "storeys"], ["2,283", "sq. m. plot"], ["122", "homes, 11 shops"]].map(([a, b]) => <div key={b} className="flex flex-col-reverse"><dt className="text-sm text-emerald-200">{b}</dt><dd className="font-display text-3xl text-gold-light lg:text-4xl">{a}</dd></div>)}</dl>
        </div>
        <div className="relative h-[115vw] max-h-[46rem] overflow-hidden lg:h-auto lg:max-h-none"><Img name="render-04" eager alt="Laxmi Central tower and podium seen from the street corner" sizes="(min-width: 1024px) 46vw, 100vw" className="hero-in absolute inset-0 size-full object-cover object-[60%_60%]" /><span className="absolute bottom-3 right-3 bg-emerald-950/80 px-2 py-1 text-xs">Artistic impression</span></div>
      </section>

      <section className="bg-emerald-950 py-20 text-ivory md:py-28"><div className="wrap"><h2 className="mb-12 max-w-[18ch] text-4xl md:text-6xl">Twenty-seven levels, each one open to you</h2><LevelIndex /></div></section>

      <section className="wrap py-20 md:py-28">
        <div className="mb-12 grid gap-4 md:grid-cols-2 md:items-end"><h2 className="text-4xl md:text-6xl">Choose the home that fits</h2><p className="max-w-[52ch] text-mute md:justify-self-end">Every plan here is drawn from the architect’s CAD file, so walls, windows and doors sit exactly where they were designed.</p></div>
        <div className="grid gap-x-10 gap-y-14 md:grid-cols-3">
          {configurations.map((c) => (
            <article key={c.slug} className="rise flex flex-col"><Link href={`/residences/${c.slug}`} className="group flex h-full flex-col"><div className="grid h-80 place-items-center bg-ivory p-6 transition-colors group-hover:bg-sand"><PlanSVG level={levelById.get(unitById.get(c.sample)!.level)!} only={c.sample} plain className="h-full max-h-68 w-full" /></div><h3 className="mt-5 text-3xl text-emerald-900">{c.name}</h3><p className="mt-1 text-sm font-medium text-gold-ink">{c.count} homes, {c.floors}</p><p className="mt-3 text-mute">{c.blurb}</p><span className="link mt-4 font-semibold text-emerald-900">See {c.name} plans</span></Link></article>
          ))}
        </div>
      </section>

      <section className="bg-ivory py-20 md:py-28"><div className="wrap grid items-center gap-12 md:grid-cols-[1.15fr_1fr]"><DayEvening /><div><h2 className="text-4xl md:text-6xl">Stone, bronze and living green</h2><p className="mt-6 max-w-[48ch] text-lg text-mute">Deep horizontal ledges shade every window. Below them, a curved podium wrapped in bronze-toned fins and planted panels meets the street with a full run of glass shopfronts.</p><Link href="/overview" className="btn btn-dark mt-8">About the building</Link></div></div></section>

      <section className="py-20 md:py-28">
        <div className="wrap mb-10 flex flex-wrap items-end justify-between gap-6"><h2 className="max-w-[16ch] text-4xl md:text-6xl">A garden floor, four storeys up</h2><Link href="/amenities" className="link font-semibold text-emerald-900">All amenities</Link></div>
        <div className="wrap grid gap-3 md:grid-cols-4 md:grid-rows-2">
          <figure className="relative md:col-span-2 md:row-span-2"><Img name="podium-aerial" alt="Podium garden with pool, court and play area" sizes="(min-width: 768px) 40rem, 100vw" className="size-full object-cover" /><figcaption className="absolute bottom-0 left-0 bg-emerald-950/85 px-3 py-1.5 text-sm text-ivory">The fourth-floor podium</figcaption></figure>
          {amenities.slice(0, 4).map((a) => <figure key={a.name} className="relative aspect-[4/3] overflow-hidden"><Img name={a.img} alt={a.name} sizes="(min-width: 768px) 20rem, 100vw" className="size-full object-cover" /><figcaption className="absolute bottom-0 left-0 bg-emerald-950/85 px-3 py-1.5 text-sm text-ivory">{a.name}</figcaption></figure>)}
        </div>
      </section>

      <section className="bg-emerald-900 text-ivory lg:grid lg:grid-cols-2">
        <div className="relative min-h-80 overflow-hidden"><Img name="central-park" alt="Central Park, Kharghar, with its amphitheatre" sizes="(min-width: 1024px) 50vw, 100vw" className="drift absolute inset-0 size-full object-cover" /></div>
        <div className="px-5 py-16 lg:px-16 lg:py-24"><h2 className="text-4xl md:text-5xl">Central Park is the neighbour</h2><dl className="mt-8">{journeys.filter(([n]) => ["Central Park", "Metro station", "Golf course", "Mumbai–Pune Highway", "Kharghar station", "Navi Mumbai International Airport"].includes(n)).map(([n, t]) => <div key={n} className="flex justify-between gap-4 border-t border-emerald-700 py-3"><dt>{n}</dt><dd className="font-semibold text-gold-light">{t}</dd></div>)}</dl><p className="mt-3 text-sm text-emerald-200">Approximate times from the project brochure.</p><Link href="/location" className="btn btn-line mt-7">See the map</Link></div>
      </section>

      <section className="wrap grid items-center gap-10 py-20 md:grid-cols-2 md:py-28"><Img name="lobby" alt="Entrance lobby with marble floor and seating" sizes="(min-width: 768px) 50vw, 100vw" className="rise w-full" /><div><h2 className="text-4xl md:text-6xl">Come and see it for yourself</h2><p className="mt-5 max-w-[46ch] text-lg text-mute">Area details, pricing and availability are shared in person. Tell us when suits you and our team will set aside the time.</p><div className="mt-8 flex flex-wrap gap-3"><EnquireButton intent="site_visit" className="btn btn-dark">Book a site visit</EnquireButton><BrochureButton className="btn btn-line">Download brochure</BrochureButton></div></div></section>
    </>
  );
}
