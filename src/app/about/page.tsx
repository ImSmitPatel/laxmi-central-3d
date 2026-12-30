import type { Metadata } from "next";
import { Img } from "@/components/Img";
import { PageHead } from "@/components/PageHead";
import { site } from "@/lib/config";
export const metadata: Metadata = { title: "About the developer", description: "Laxmi Central is a project by Laxmi Group, builders and developers.", alternates: { canonical: "/about" } };
export default function Page() {
  return (
    <>
      <PageHead title="Laxmi Group"><p>Builders and developers of Laxmi Central, codename EDEN, on a CIDCO tender plot in Kharghar.</p></PageHead>
      <section className="wrap grid items-center gap-12 py-16 md:grid-cols-2 md:py-24"><div><div className="inline-block bg-emerald-900 p-8"><img src="/images/logo-laxmi-group.webp" alt="Laxmi Group" width={700} height={247} className="h-auto w-64" /></div><h2 className="mt-10 text-4xl">The team behind the building</h2><dl className="mt-5">{[["Developer", site.brand], ["Architect", site.architect], ["RCC consultant", site.structural], ["Strategic partner", "Realation"], ["MahaRERA registration", site.rera]].map(([k, v]) => <div key={k} className="grid grid-cols-[11rem_1fr] border-t border-sand py-3"><dt className="font-semibold text-emerald-900">{k}</dt><dd>{v}</dd></div>)}</dl></div><Img name="render-01" alt="Laxmi Central from the street corner" sizes="(min-width: 768px) 45vw, 100vw" className="w-full" /></section>
    </>
  );
}
