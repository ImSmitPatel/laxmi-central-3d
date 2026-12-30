import { checkCaptcha } from "@/lib/captcha";
import { downloadSchema } from "@/lib/enquiry";
import { fail, fieldErrors, readBody, saveLead, tooMany } from "@/lib/leads";

export async function POST(req: Request) {
  const body = await readBody(req);
  if (body instanceof Response) return body;
  if (tooMany(req, "download", 30)) return fail(429, "rate_limited");
  const parsed = downloadSchema.safeParse(body), fields = parsed.success ? {} : fieldErrors(parsed.error.issues);
  if (!fields.captcha && !checkCaptcha(String(body.token ?? ""), String(body.captcha ?? ""))) fields.captcha = "That answer is not right. Try the new sum";
  if (!parsed.success || Object.keys(fields).length) return fail(422, "validation", fields);
  const d = parsed.data;
  // A storage problem is ours, not the visitor's: they still get their file, and the failure is logged.
  const saved = await saveLead({ intent: "download", name: d.name, phone: d.phone, email: d.email, message: `Downloaded: ${d.item}`, consent: true, source_path: d.source });
  if (saved !== "saved") console.error("download lead not stored:", saved);
  return Response.json({ ok: true });
}
