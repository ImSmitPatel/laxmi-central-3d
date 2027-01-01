"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { EnquireButton } from "./EnquiryDialog";
import { Icon } from "./Icon";
import { nav } from "@/lib/nav";

export function Header() {
  const path = usePathname(), [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const cur = (h: string) => (path === h ? "page" : undefined);
  return (
    <header className="sticky top-0 z-40 bg-emerald-900 text-ivory">
      <div className="mx-auto flex h-18 max-w-[100rem] items-center gap-5 px-5">
        <Link href="/" prefetch={path === "/explore" ? false : undefined} aria-label="Laxmi Central, home" className="mr-auto shrink-0"><img src="/images/logo-laxmi-central.webp" alt="Laxmi Central" width={900} height={109} className="h-auto w-40 sm:w-48" /></Link>
        <nav aria-label="Main" className="hidden items-center gap-6 text-[.88rem] font-medium xl:flex">{nav.map(([h, l]) => <Link key={h} href={h} aria-current={cur(h)} className="py-2 underline-offset-8 hover:underline aria-[current=page]:underline aria-[current=page]:decoration-gold">{l}</Link>)}</nav>
        <Link href="/explore" aria-current={cur("/explore")} className="btn btn-gold hidden min-h-11 sm:inline-flex">Explore in 3D</Link>
        <EnquireButton intent="site_visit" className="btn btn-line hidden min-h-11 lg:inline-flex">Book a site visit</EnquireButton>
        <button type="button" className="grid size-11 cursor-pointer place-items-center xl:hidden" aria-expanded={open} aria-controls="menu" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}><Icon name={open ? "close" : "menu"} size={24} /></button>
      </div>
      {open && <nav id="menu" aria-label="Menu" className="absolute inset-x-0 top-full grid max-h-[calc(100dvh-4.5rem)] gap-1 overflow-y-auto bg-emerald-950 px-5 py-5 text-lg xl:hidden">{[["/explore", "Explore in 3D"], ...nav, ["/about", "About the developer"], ["/contact", "Contact and site visits"]].map(([h, l]) => <Link key={h} href={h} aria-current={cur(h)} className="border-b border-emerald-800 py-3 aria-[current=page]:text-gold">{l}</Link>)}</nav>}
    </header>
  );
}
