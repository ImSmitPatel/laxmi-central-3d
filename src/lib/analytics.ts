type Win = Window & { gtag?: (...a: unknown[]) => void };
/** Sends an event to GA4 when a measurement id is configured; otherwise does nothing. Never pass personal data. */
export function track(event: string, params: Record<string, string | number> = {}) {
  if (typeof window !== "undefined") (window as Win).gtag?.("event", event, params);
}
