/** Facts and switches in one place. Everything here is taken from the supplied brochure or drawings. */
export const site = {
  name: "Laxmi Central",
  codename: "EDEN",
  brand: "Laxmi Group",
  url: process.env.NEXT_PUBLIC_SITE_URL || (process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
  phone: "+91 80805 08383",
  phoneHref: "tel:+918080508383",
  whatsapp: "918080508383",
  address: ["Plot No. 265, 266, 267, Sector 19", "Kharghar, Navi Mumbai – 410210"],
  mapUrl: "https://maps.app.goo.gl/a4AJp2NvgLnUiyFdA",
  rera: "PM1270002603014",
  reraUrl: "https://maharera.maharashtra.gov.in/",
  architect: "VASTOSPATI Design Group",
  structural: "Adharshila Consultants",
  brochure: "/downloads/laxmi-central-brochure.pdf",
  disclaimer:
    "The visuals and information on this website are indicative of the kind of development that is proposed. Subject to approval of the authorities or in the interest of continuing improvement, the promoters reserve the right to change plans, specifications or features without prior notice or obligation. Images are artistic impressions. Furniture and finishes in 3D models are illustrative. Nothing here constitutes part of an offer or contract, and showing a home does not mean it is available.",
} as const;

export const flags = {
  /** Room sizes as printed in the sales brochure. Apartment areas are never shown on the site. */
  showRoomDimensions: true,
} as const;

export const areaNote = "Area details are shared in person at your site visit.";

export function whatsappLink(text: string) {
  return `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`;
}
