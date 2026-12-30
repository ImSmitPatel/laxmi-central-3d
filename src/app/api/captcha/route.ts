import { newCaptcha } from "@/lib/captcha";

export const dynamic = "force-dynamic";
export function GET() { return Response.json(newCaptcha(), { headers: { "Cache-Control": "no-store" } }); }
