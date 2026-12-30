"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { site } from "@/lib/config";
import { useDownload } from "@/lib/store";
import { Icon } from "./Icon";

/** Short form shown before every download. Details are kept for the visit, so a second download only needs the sum. */
export function DownloadDialog() {
  const { open, item, close } = useDownload(), ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (open && !d?.open) d?.showModal(); if (!open && d?.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} onClose={close} onClick={(e) => e.target === ref.current && close()} aria-labelledby="download-title" className="m-auto max-h-[92dvh] w-[min(30rem,calc(100%-1.5rem))] overflow-y-auto bg-paper p-0 text-ink backdrop:bg-emerald-950/70">
      {open && <div className="p-6 sm:p-8"><div className="mb-5 flex items-start justify-between gap-4"><div><h2 id="download-title" className="text-3xl text-emerald-900">Download</h2><p className="mt-1 text-mute">{item}</p></div><button type="button" onClick={close} aria-label="Close" className="grid size-11 shrink-0 cursor-pointer place-items-center hover:bg-sand"><Icon name="close" /></button></div><DownloadForm key={item} /></div>}
    </dialog>
  );
}

function DownloadForm() {
  const id = useId(), { item, person, run, close, remember } = useDownload(), form = useRef<HTMLFormElement>(null);
  const [sum, setSum] = useState<{ question: string; token: string } | null>(null), [errors, setErrors] = useState<Record<string, string>>({}), [state, setState] = useState<"idle" | "sending" | "done" | "error" | "busy">("idle");
  const refresh = useCallback(async () => {
    setSum(null);
    try { const r = await fetch("/api/captcha", { cache: "no-store" }); if (!r.ok) throw new Error(); setSum(await r.json()); } catch { setState("error"); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "sending") return;
    if (!sum) { setState("idle"); void refresh(); return; }
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setState("sending"); setErrors({});
    try {
      const res = await fetch("/api/download", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, token: sum.token, item, source: location.pathname }) });
      const out = await res.json();
      if (out.ok) { remember({ name: f.name, email: f.email, phone: f.phone }); await run?.(); track("file_downloaded", { item }); setState("done"); return; }
      if (out.fields) {
        setErrors(out.fields); setState("idle");
        if (out.fields.captcha) { const c = form.current?.elements.namedItem("captcha") as HTMLInputElement | null; if (c) c.value = ""; void refresh(); }
        (form.current?.elements.namedItem(["name", "email", "phone", "captcha"].find((k) => out.fields[k]) ?? "") as HTMLElement | null)?.focus?.();
        return;
      }
      setState(out.error === "rate_limited" ? "busy" : "error");
    } catch { setState("error"); }
  }
  if (state === "done") return <div role="status"><p className="border-l-4 border-gold bg-ivory p-4">Thank you. Your download has started.</p><button type="button" className="btn btn-dark mt-5 w-full" onClick={close}>Close</button></div>;
  const F = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div><label htmlFor={id + name} className="mb-1.5 block text-sm font-semibold">{label}</label>
      <input id={id + name} name={name} className="field" required aria-invalid={errors[name] ? true : undefined} aria-describedby={errors[name] ? id + name + "e" : undefined} {...props} />
      {errors[name] && <p id={id + name + "e"} className="mt-1 text-sm font-medium text-[#a5281b]">{errors[name]}</p>}</div>
  );
  return (
    <form ref={form} onSubmit={submit} noValidate className="grid gap-4">
      {F("name", "Full name", { autoComplete: "name", maxLength: 80, defaultValue: person?.name })}
      {F("email", "Email", { type: "email", autoComplete: "email", maxLength: 120, defaultValue: person?.email })}
      {F("phone", "Mobile number", { type: "tel", inputMode: "tel", autoComplete: "tel", maxLength: 20, defaultValue: person?.phone })}
      {F("captcha", sum ? `Quick check: what is ${sum.question}?` : "Quick check: loading…", { inputMode: "numeric", autoComplete: "off", maxLength: 3 })}
      {(state === "error" || state === "busy") && <p role="alert" className="border-l-4 border-[#a5281b] bg-ivory p-4 text-sm">{state === "busy" ? "Too many downloads in a short time. Please wait a few minutes." : "Something went wrong. Please try again,"}{state === "error" && <> or call <a className="link font-semibold" href={site.phoneHref}>{site.phone}</a>.</>}</p>}
      <button className="btn btn-dark" disabled={state === "sending"}>{state === "sending" ? "Checking…" : "Download"}</button>
      <p className="text-sm text-mute">By downloading, you agree that {site.brand} may contact you about this project. See our <a href="/privacy" className="link">privacy notice</a>.</p>
    </form>
  );
}

export function BrochureButton({ className, children }: { className?: string; children: React.ReactNode }) {
  const ask = useDownload((s) => s.ask);
  return <button type="button" className={className} onClick={() => ask("Project brochure (PDF, 11 MB)", () => { const a = document.createElement("a"); a.href = site.brochure; a.download = ""; a.click(); })}>{children}</button>;
}
