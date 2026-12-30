"use client";
import { useEffect, useRef } from "react";
import { useEnquiry, type Intent } from "@/lib/store";
import { EnquiryForm } from "./EnquiryForm";
import { Icon } from "./Icon";

const title: Record<Intent, string> = { enquiry: "Speak to our sales team", pricing: "Request pricing", site_visit: "Book a site visit", commercial: "Enquire about a shop" };
export function EnquiryDialog() {
  const { open, intent, level, unit, close } = useEnquiry(), ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (open && !d?.open) d?.showModal(); if (!open && d?.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} onClose={close} onClick={(e) => e.target === ref.current && close()} aria-labelledby="enquiry-title" className="m-auto max-h-[92dvh] w-[min(44rem,calc(100%-1.5rem))] overflow-y-auto bg-paper p-0 backdrop:bg-emerald-950/70">
      {open && <div className="p-6 sm:p-9"><div className="mb-6 flex items-start justify-between gap-4"><h2 id="enquiry-title" className="text-3xl text-emerald-900 sm:text-4xl">{title[intent]}</h2><button type="button" onClick={close} aria-label="Close" className="grid size-11 shrink-0 cursor-pointer place-items-center hover:bg-sand"><Icon name="close" /></button></div><EnquiryForm key={intent + unit} intent={intent} level={level} unit={unit} /></div>}
    </dialog>
  );
}
export function EnquireButton({ intent = "enquiry", unit, level, className = "btn btn-gold", children }: { intent?: Intent; unit?: string; level?: string; className?: string; children: React.ReactNode }) {
  const show = useEnquiry((s) => s.show);
  return <button type="button" className={className} onClick={() => show(intent, { unit, level })}>{children}</button>;
}
