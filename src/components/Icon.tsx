const P = {
  menu: "M3 6h18M3 12h18M3 18h18", close: "M5 5l14 14M19 5L5 19", back: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", up: "M5 15l7-7 7 7", down: "M5 9l7 7 7-7",
  reset: "M4 12a8 8 0 1 0 2.6-5.9M4 4v5h5", full: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5", moon: "M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z", sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5",
  layers: "M12 3l9 4.5-9 4.5-9-4.5zM3 12l9 4.5 9-4.5M3 16.5L12 21l9-4.5", sofa: "M5 11V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4M3 12a2 2 0 0 1 4 0v3h10v-3a2 2 0 0 1 4 0v6H3zM6 18v2M18 18v2", top: "M4 4h16v16H4zM4 10h9M13 4v11M13 15h7",
  screen: "M3 4h18v12H3zM8 20h8M12 16v4", download: "M12 4v11M7 11l5 5 5-5M4 20h16", search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5", tag: "M4 5h9l7 7-8 8-8-8zM8 9h.01", play: "M7 4.5l12 7.5-12 7.5z", pause: "M8 5v14M16 5v14", phone: "M6 3l3 5-2 2a13 13 0 0 0 7 7l2-2 5 3-1 3a2 2 0 0 1-2 1C10 21 3 14 2 6a2 2 0 0 1 1-2z",
};
export function Icon({ name, size = 18 }: { name: keyof typeof P; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}><path d={P[name]} /></svg>;
}
