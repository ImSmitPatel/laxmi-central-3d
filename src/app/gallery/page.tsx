import type { Metadata } from "next";
import { Gallery } from "@/components/Gallery";
import { PageHead } from "@/components/PageHead";
export const metadata: Metadata = { title: "Gallery", description: "Architectural renders, interiors, amenities and surroundings of Laxmi Central, Kharghar.", alternates: { canonical: "/gallery" } };
export default function Page() { return <><PageHead title="Gallery"><p>Day, evening and everything in between. All images are artistic impressions, and retail brands shown are illustrative.</p></PageHead><section className="wrap py-14"><Gallery /></section></>; }
