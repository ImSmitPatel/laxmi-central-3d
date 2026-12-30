import type { MetadataRoute } from "next";
import { site } from "@/lib/config";
export default function sitemap(): MetadataRoute.Sitemap { return ["", "/explore", "/overview", "/residences", "/residences/2-bhk", "/residences/3-bhk", "/residences/4-bhk", "/floor-plans", "/amenities", "/location", "/gallery", "/commercial", "/about", "/contact"].map((p) => ({ url: site.url + p, changeFrequency: "monthly", priority: p === "" ? 1 : 0.7 })); }
