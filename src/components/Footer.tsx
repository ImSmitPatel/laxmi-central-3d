import { BrochureButton } from "./DownloadDialog";
import Link from "next/link";
import { site, whatsappLink } from "@/lib/config";
import { nav } from "@/lib/nav";

export function Footer() {
  return (
    <footer className="bg-emerald-950 text-emerald-200">
      <div className="wrap grid gap-12 py-16 md:grid-cols-[1.4fr_1fr_1fr]">
        <div><img src="/images/logo-laxmi-group.webp" alt="Laxmi Group, builders and developers" width={700} height={247} loading="lazy" className="h-auto w-44" /><address className="mt-6 not-italic">{site.address.map((a) => <span key={a} className="block">{a}</span>)}</address><p className="mt-4 text-lg text-ivory"><a href={site.phoneHref} className="link">{site.phone}</a></p><p className="mt-1"><a href={whatsappLink(`Hello, I would like to know more about ${site.name}.`)} target="_blank" rel="noopener" className="link">WhatsApp the sales team</a></p></div>
        <nav aria-label="Footer"><ul className="grid gap-2">{[["/explore", "Explore in 3D"], ...nav].map(([h, l]) => <li key={h}><Link href={h} className="hover:text-ivory hover:underline">{l}</Link></li>)}</ul></nav>
        <ul className="grid content-start gap-2"><li><Link href="/about" className="hover:text-ivory hover:underline">About the developer</Link></li><li><Link href="/contact" className="hover:text-ivory hover:underline">Contact and site visits</Link></li><li><BrochureButton className="cursor-pointer text-left hover:text-ivory hover:underline">Download brochure (PDF, 11 MB)</BrochureButton></li><li><Link href="/privacy" className="hover:text-ivory hover:underline">Privacy notice</Link></li></ul>
      </div>
      <div className="wrap border-t border-emerald-800 py-8 text-sm leading-relaxed">
        <p className="text-ivory">MahaRERA registration no. {site.rera}. Details at <a className="link" href={site.reraUrl} target="_blank" rel="noopener">maharera.maharashtra.gov.in</a>.</p>
        <p className="mt-3 max-w-[95ch]">{site.disclaimer}</p>
        <p className="mt-3">Architect: {site.architect}. RCC consultant: {site.structural}.</p>
      </div>
      <div className="wrap border-t border-emerald-800 py-6 text-sm leading-relaxed">
        <p>© 2026 Copyright <a className="link" href="https://laxmiuniversal.com/index.php" target="_blank" rel="noopener">Laxmi Group</a> All rights reserved - Designed &amp; Developed By <a className="link" href="https://codeclimb.in" target="_blank" rel="noopener">CodeClimb</a></p>
      </div>
    </footer>
  );
}
