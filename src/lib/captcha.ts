import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

/** A deliberately simple sum. The answer travels signed, so nothing is stored and any server instance can check it. */
const secret = () => process.env.CAPTCHA_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "laxmi-central-basic-captcha";
const sign = (answer: number, expires: number) => createHmac("sha256", secret()).update(`${answer}:${expires}`).digest("hex");
const LIFE = 15 * 60_000;

export function newCaptcha(now = Date.now()) {
  const a = randomInt(2, 10), b = randomInt(1, 10), expires = now + LIFE;
  return { question: `${a} + ${b}`, token: `${expires}.${sign(a + b, expires)}` };
}
export function checkCaptcha(token: string, answer: string, now = Date.now()) {
  const [expires, mac] = token.split(".");
  if (!mac || !/^\d{1,3}$/.test(answer.trim()) || !(Number(expires) > now)) return false;
  const want = Buffer.from(sign(Number(answer), Number(expires))), got = Buffer.from(mac);
  return want.length === got.length && timingSafeEqual(want, got);
}
