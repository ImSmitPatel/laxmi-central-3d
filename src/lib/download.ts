import { site } from "./config";
/** Rasterises the on-screen plan into a branded PNG. Contains no apartment area. */
export async function downloadPlan(svg: SVGSVGElement, title: string, subtitle: string) {
  const copy = svg.cloneNode(true) as SVGSVGElement, vb = svg.viewBox.baseVal, W = 2000, pad = 120, top = 260, foot = 150;
  let w = W - pad * 2, h = (w * vb.height) / vb.width;
  if (h > 2200) { w *= 2200 / h; h = 2200; }
  copy.setAttribute("width", String(w)); copy.setAttribute("height", String(h)); copy.removeAttribute("class");
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml" }));
  try {
    const img = new Image(); img.src = url; await img.decode();
    const c = document.createElement("canvas"); c.width = W; c.height = top + h + foot;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fbf7ee"; g.fillRect(0, 0, W, c.height); g.fillStyle = "#06382b"; g.fillRect(0, 0, W, 180);
    g.fillStyle = "#e5c582"; g.font = "600 58px Georgia, serif"; g.fillText(`${site.name} – ${title}`, pad, 92);
    g.fillStyle = "#fbf7ee"; g.font = "30px Arial, sans-serif"; g.fillText(subtitle, pad, 142);
    g.drawImage(img, (W - w) / 2, top, w, h);
    g.fillStyle = "#4b5a54"; g.font = "24px Arial, sans-serif";
    g.fillText(`Indicative plan, not to scale. Subject to change and approval. MahaRERA ${site.rera}  |  ${site.phone}`, pad, c.height - 60);
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png"); a.download = `laxmi-central-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`; a.click();
  } finally { URL.revokeObjectURL(url); }
}
