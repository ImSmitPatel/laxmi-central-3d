"use client";
import { useEffect, useId, useRef, useState } from "react";
import { levelById, levels, unitById } from "@/lib/building";
import { site, whatsappLink } from "@/lib/config";
import { track } from "@/lib/analytics";
import type { Intent } from "@/lib/store";

const intents: { id: Intent; label: string }[] = [{ id: "enquiry", label: "General enquiry" }, { id: "pricing", label: "Request pricing" }, { id: "site_visit", label: "Book a site visit" }, { id: "commercial", label: "Commercial space" }];
const placeName = (unit?: string) => (unit?.startsWith("S") ? `Shop ${+unit.slice(1)}` : unit ? `Apartment ${unit}` : "");

export function EnquiryForm({ intent: initial = "enquiry", level, unit }: { intent?: Intent; level?: string; unit?: string }) {
  const id = useId(), started = useRef(0), form = useRef<HTMLFormElement>(null);
  const [intent, setIntent] = useState<Intent>(initial), [state, setState] = useState<"idle" | "sending" | "done" | "offline" | "error">("idle"), [errors, setErrors] = useState<Record<string, string>>({}), [wa, setWa] = useState("");
  const [today, setToday] = useState("");
  useEffect(() => { started.current = Date.now(); setToday(new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)); }, []);
  const u = unit ? unitById.get(unit) : undefined, shop = unit?.startsWith("S");
  const about = [placeName(unit), level && levelById.get(level)?.name].filter(Boolean).join(", ");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const summary = `Hello, I am ${f.name}. ${intents.find((i) => i.id === intent)!.label}${f.unit ? ` for ${placeName(f.unit)}` : ""}${f.configuration ? ` (${f.configuration})` : ""} at ${site.name}.${f.visitDate ? ` Preferred date: ${f.visitDate}.` : ""}${f.message ? ` ${f.message}` : ""}`;
    setWa(whatsappLink(summary)); setState("sending"); setErrors({});
    try {
      // autofill can finish the form in a moment, so wait out the server's anti-spam interval instead of losing the lead
      await new Promise((r) => setTimeout(r, Math.max(0, 2700 - (Date.now() - started.current))));
      const data = { ...f, intent, consent: f.consent === "on", elapsed: Date.now() - started.current, source: location.pathname };
      const res = await fetch("/api/enquiry", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const out = await res.json();
      if (out.ok) { setState("done"); track("enquiry_submitted", { intent, unit: f.unit ?? "" }); return; }
      if (out.fields) { setErrors(out.fields); setState("idle"); (form.current?.elements.namedItem(Object.keys(out.fields)[0]) as HTMLElement | null)?.focus?.(); return; }
      setState(out.error === "not_configured" ? "offline" : "error");
    } catch { setState("error"); }
  }
  if (state === "done") return (
    <div role="status" className="border-l-4 border-gold bg-ivory p-6"><h3 className="text-2xl">Thank you. We have your request.</h3><p className="mt-2">Our sales team will call you to {intent === "site_visit" ? "confirm your visit" : "help with the details"}. If it is urgent, call <a className="link" href={site.phoneHref}>{site.phone}</a>.</p></div>
  );
  const F = (name: string, label: string, input: (p: { id: string; name: string; className: string; "aria-invalid"?: boolean; "aria-describedby"?: string }) => React.ReactNode, wide = false) => (
    <div className={wide ? "sm:col-span-2" : ""}>
      <label htmlFor={id + name} className="mb-1.5 block text-sm font-semibold">{label}</label>
      {input({ id: id + name, name, className: "field", "aria-invalid": errors[name] ? true : undefined, "aria-describedby": errors[name] ? id + name + "e" : undefined })}
      {errors[name] && <p id={id + name + "e"} className="mt-1 text-sm font-medium text-[#a5281b]">{errors[name]}</p>}
    </div>
  );
  return (
    <form ref={form} onSubmit={submit} noValidate className="grid gap-5 text-ink sm:grid-cols-2">
      {about && <p className="bg-ivory px-4 py-3 text-sm font-medium sm:col-span-2">About: {about}{u ? `, ${u.layout}` : ""}</p>}
      <fieldset className="sm:col-span-2"><legend className="mb-1.5 text-sm font-semibold">How can we help?</legend><div className="flex flex-wrap gap-2">{intents.map((i) => <button key={i.id} type="button" className="chip" aria-pressed={intent === i.id} onClick={() => setIntent(i.id)}>{i.label}</button>)}</div></fieldset>
      {F("name", "Full name", (p) => <input {...p} autoComplete="name" required maxLength={80} />)}
      {F("phone", "Mobile number", (p) => <input {...p} type="tel" inputMode="tel" autoComplete="tel" required maxLength={20} />)}
      {F("email", "Email (optional)", (p) => <input {...p} type="email" autoComplete="email" maxLength={120} />)}
      {F("configuration", "Preferred configuration", (p) => <select {...p} key={intent === "commercial" ? "c" : "r"} defaultValue={u ? `${u.bhk} BHK` : shop || intent === "commercial" ? "Shop" : ""}><option value="">No preference</option><option>2 BHK</option><option>3 BHK</option><option>4 BHK</option><option>Shop</option></select>)}
      {F("floor", "Preferred floor", (p) => <select {...p} defaultValue={level ?? ""}><option value="">No preference</option>{levels.filter((l) => l.category === "typical" || l.category === "refuge" || l.id === "G" || l.id === level).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>)}
      {F("unit", "Apartment or shop number (optional)", (p) => <input {...p} defaultValue={unit ?? ""} placeholder="1203" maxLength={6} />)}
      {intent === "site_visit" && F("visitDate", "Preferred date", (p) => <input {...p} type="date" min={today} required />, true)}
      {F("message", "Message (optional)", (p) => <textarea {...p} rows={3} maxLength={1000} />, true)}
      <div className="absolute -left-[9999px]" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <div className="sm:col-span-2"><label className="flex items-start gap-3 text-sm"><input type="checkbox" name="consent" className="mt-1 size-5 shrink-0 accent-emerald-900" aria-invalid={!!errors.consent} /><span>I agree to be contacted by {site.brand} about this enquiry. See our <a href="/privacy" className="link">privacy notice</a>.</span></label>{errors.consent && <p className="mt-1 text-sm font-medium text-[#a5281b]">{errors.consent}</p>}</div>
      {(state === "offline" || state === "error") && (
        <div role="alert" className="border-l-4 border-[#a5281b] bg-ivory p-4 text-sm sm:col-span-2"><p className="font-semibold">Your request was not sent.</p><p className="mt-1">{state === "offline" ? "Online enquiries are not switched on yet." : "Something went wrong on our side."} Send the same details on <a className="link font-semibold" href={wa} target="_blank" rel="noopener">WhatsApp</a> or call <a className="link font-semibold" href={site.phoneHref}>{site.phone}</a>.</p></div>
      )}
      <button className="btn btn-dark sm:col-span-2" disabled={state === "sending"}>{state === "sending" ? "Sending…" : intent === "site_visit" ? "Request site visit" : intent === "pricing" ? "Request pricing" : "Send enquiry"}</button>
    </form>
  );
}
