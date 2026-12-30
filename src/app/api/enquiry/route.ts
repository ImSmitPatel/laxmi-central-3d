import { enquirySchema } from "@/lib/enquiry";
import { fail, fieldErrors, readBody, saveLead, tooMany } from "@/lib/leads";

export async function POST(req: Request) {
  const body = await readBody(req);
  if (body instanceof Response) return body;
  const parsed = enquirySchema.safeParse(body);
  if (!parsed.success) return fail(422, "validation", fieldErrors(parsed.error.issues));
  // Spam traps: a hidden field people never see, and a complete form sent faster than our own page ever sends one.
  if (body.website || typeof body.elapsed !== "number" || body.elapsed < 2500) return Response.json({ ok: true });
  if (tooMany(req, "enquiry", 5)) return fail(429, "rate_limited");
  const d = parsed.data;
  const saved = await saveLead({
    intent: d.intent, name: d.name, phone: d.phone, email: d.email, configuration: d.configuration, floor: d.floor,
    unit: d.unit, visit_date: d.visitDate, message: d.message, consent: d.consent, source_path: d.source,
  });
  return saved === "saved" ? Response.json({ ok: true }) : fail(saved === "storage" ? 502 : 503, saved);
}
