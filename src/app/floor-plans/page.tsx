import type { Metadata } from "next";
import { PageHead } from "@/components/PageHead";
import { PlanBrowser } from "@/components/PlanBrowser";
export const metadata: Metadata = { title: "Floor plans", description: "Interactive 2D plans for all 27 levels of Laxmi Central, drawn from the architect’s CAD file.", alternates: { canonical: "/floor-plans" } };
export default function Page() { return <><PageHead title="Floor plans"><p>All 27 levels, drawn from the architect’s file. North, the Central Park side, is at the top of each plan.</p></PageHead><section className="wrap py-14"><PlanBrowser /></section></>; }
