import { BrochureButton } from "@/components/DownloadDialog";
import type { Metadata } from "next";
import { EnquiryForm } from "@/components/EnquiryForm";
import { PageHead } from "@/components/PageHead";
import { areaNote, site, whatsappLink } from "@/lib/config";
export const metadata: Metadata = { title: "Contact and site visits", description: "Book a site visit, request pricing or speak to the Laxmi Central sales team.", alternates: { canonical: "/contact" } };
export default function Page() {
  return (
    <>
      <PageHead title="Come and see it"><p>Tell us what you are looking for. {areaNote}</p></PageHead>
      <section className="wrap grid gap-14 py-16 lg:grid-cols-[1.5fr_1fr]"><div className="relative"><EnquiryForm intent="site_visit" /></div><aside><h2 className="text-3xl">Talk to us directly</h2><p className="mt-4 font-display text-3xl text-emerald-900"><a href={site.phoneHref}>{site.phone}</a></p><p className="mt-3"><a className="link font-semibold" href={whatsappLink(`Hello, I would like to visit ${site.name}.`)} target="_blank" rel="noopener">Message us on WhatsApp</a></p><h2 className="mt-10 text-3xl">Site address</h2><address className="mt-3 not-italic">{site.address.map((a) => <span key={a} className="block">{a}</span>)}</address><h2 className="mt-10 text-3xl">Brochure</h2><p className="mt-3"><BrochureButton className="link cursor-pointer text-left font-semibold">Download the brochure (PDF, 11 MB)</BrochureButton></p></aside></section>
    </>
  );
}
