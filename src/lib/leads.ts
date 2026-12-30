/** Shared by the enquiry and download routes: request checks and the Supabase insert. Server only. */
const WINDOW = 10 * 60_000;
const hits = new Map<string, number[]>(); // per server instance; add a shared limiter if traffic grows

function limited(key: string, limit: number) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW);
  recent.push(now);
  hits.set(key, recent);
  return recent.length > limit;
}
export const fail = (status: number, error: string, fields?: Record<string, string>) => Response.json({ ok: false, error, fields }, { status });
export const tooMany = (req: Request, bucket: string, limit: number) => limited(`${bucket}:${req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local"}`, limit);

/** Reads a small same-site JSON body, or returns the response to send back. */
export async function readBody(req: Request): Promise<Record<string, unknown> | Response> {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== (req.headers.get("x-forwarded-host") ?? req.headers.get("host"))) return fail(403, "forbidden");
  if (Number(req.headers.get("content-length") ?? 0) > 10_000) return fail(413, "too_large");
  try { const body = await req.json(); return body && typeof body === "object" ? body : fail(400, "invalid"); } catch { return fail(400, "invalid"); }
}
export function fieldErrors(issues: readonly { path: PropertyKey[]; message: string }[]) {
  const fields: Record<string, string> = {};
  for (const i of issues) fields[String(i.path[0])] ??= i.message;
  return fields;
}
export async function saveLead(row: Record<string, unknown>): Promise<"saved" | "not_configured" | "storage"> {
  const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
  if (!url || !key) return "not_configured";
  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/rest/v1/enquiries`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify(row),
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) return "saved";
    console.error("lead insert failed", res.status);
  } catch (e) { console.error("lead insert failed", (e as Error).name); }
  return "storage";
}
