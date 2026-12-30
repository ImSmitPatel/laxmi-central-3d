import type { Metadata } from "next";
import { ExplorerApp } from "@/components/explorer/ExplorerApp";
export const metadata: Metadata = { title: "Explore the building in 3D", description: "Turn the Laxmi Central tower, open any of its 27 levels and step into all 122 homes in an interactive 3D model.", alternates: { canonical: "/explore" } };
export default function Page() { return <><h1 className="sr-only">Explore Laxmi Central in 3D</h1><ExplorerApp /></>; }
