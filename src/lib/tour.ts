import type { Group } from "./groups";
import type { ShotId } from "@/three/shots";
import type { Preset } from "./store";

/** What the 3D view shows at a stop. Anything left out goes back to its usual setting, so stops can be played in any order. */
export interface Look { preset?: Preset; place?: string; close?: boolean; floor?: string; unit?: string; night?: boolean; exploded?: boolean; groups?: Group[]; /** A flight from src/three/shots.ts, in place of the usual views. */ shot?: ShotId }
export interface Stop { id: string; title: string; text: string; note?: string; seconds: number; look: Look }

const furniture = "Furniture and finishes are illustrative.", straight = "Straight-line distance. Surroundings are simplified; dashed areas are proposed.", around = "Journey time from the project brochure. Surroundings are simplified; dashed areas are proposed.";
/** The guided tour: captions beside the model. To change a tour, edit its list. Every fact here is also on the site; flat areas are never given. */
export const TOUR: Stop[] = [
  { id: "welcome", title: "Laxmi Central", text: "122 homes and 11 shops on 27 levels, in Sector 19, Kharghar.", note: "Artistic impression.", seconds: 8, look: { preset: "hero" } },
  { id: "park", title: "Central Park is the neighbour", text: "Kharghar’s Central Park is two minutes away.", note: around, seconds: 10, look: { place: "central-park" } },
  { id: "metro", title: "The metro at your doorstep", text: "Central Park metro station is 380 metres from the tower.", note: straight, seconds: 14, look: { place: "central-park-metro-station", close: true } },
  { id: "schools", title: "Four schools within 700 metres", text: "BD Somani, Ramsheth Thakur, Vishwajyot and Sanjivani are all close by.", note: straight, seconds: 10, look: { preset: "schools", groups: ["schools"] } },
  { id: "golf", title: "A golf course below the hills", text: "Kharghar Valley Golf Course is two minutes away.", note: around, seconds: 10, look: { place: "kharghar-valley-golf-course" } },
  { id: "arrival", title: "Arriving home", text: "The entrance lobby is on the ground floor beside the shops, with three levels of parking above.", seconds: 9, look: { preset: "entrance" } },
  { id: "podium", title: "A garden floor, four storeys up", text: "Swimming pool, children’s play area, multipurpose court, party lawn and fitness centre, all on the fourth floor.", seconds: 11, look: { preset: "podium" } },
  { id: "levels", title: "Twenty-seven levels", text: "Homes run from the 5th to the 25th floor: 80 with two bedrooms, 38 with three and 4 with four.", seconds: 10, look: { exploded: true } },
  { id: "floor", title: "Six homes to a typical floor", text: "Four of them look towards Central Park, and two over the podium garden.", note: furniture, seconds: 10, look: { floor: "12" } },
  { id: "two", title: "2 BHK", text: "Two bedrooms, two bathrooms, and a living room that opens straight into the dining space.", note: furniture, seconds: 10, look: { unit: "1204" } },
  { id: "three", title: "3 BHK", text: "Corner homes on the Central Park side, with three bedrooms, three bathrooms and a dressing area.", note: furniture, seconds: 10, look: { unit: "1203" } },
  { id: "four", title: "4 BHK", text: "Only four in the building, on the 8th, 13th, 18th and 23rd floors.", note: furniture, seconds: 10, look: { unit: "1803" } },
  { id: "evening", title: "As the lights come on", text: "The tower in the evening.", note: "Artistic impression.", seconds: 9, look: { preset: "facade", night: true } },
  { id: "visit", title: "Come and see it for yourself", text: "Area details, pricing and availability are shared in person at your site visit.", seconds: 10, look: { preset: "hero", night: true } },
];

/** The drone film: almost full screen, with cuts between flights. */
export const FILM: Stop[] = [
  { id: "open", title: "Laxmi Central", text: "Sector 19, Kharghar", seconds: 10, look: { shot: "open" } },
  { id: "pandavkada", title: "Pandavkada Waterfalls", text: "3.2 km from the tower", seconds: 9, look: { shot: "pandavkada" } },
  { id: "driving-range", title: "Driving Range Waterfall", text: "3.0 km from the tower", seconds: 8, look: { shot: "drivingRange" } },
  { id: "golf", title: "Kharghar Valley Golf Course", text: "1.5 km from the tower, below the hills", seconds: 10, look: { shot: "golf" } },
  { id: "temple", title: "ISKCON Temple", text: "1.4 km from the tower", seconds: 9, look: { shot: "temple" } },
  { id: "central-park", title: "Central Park", text: "The amphitheatre, and open lawns to play on", seconds: 17, look: { shot: "centralPark" } },
  { id: "landing", title: "Navi Mumbai International Airport", text: "20 minutes by the project brochure", seconds: 11, look: { shot: "landing" } },
  { id: "airport", title: "Terminal 1", text: "7.5 km from the tower", seconds: 9, look: { shot: "airport" } },
  { id: "railway", title: "Kharghar railway station", text: "10 minutes by the project brochure", seconds: 19, look: { shot: "railway" } },
  { id: "metro", title: "Into Central Park metro station", text: "380 metres from the tower", seconds: 13, look: { shot: "metro" } },
  { id: "playground", title: "Sector 19 Playground", text: "280 metres from the tower", seconds: 11, look: { shot: "playground" } },
  { id: "arrive", title: "Home", text: "Through the gate and up to the podium parking", seconds: 19, look: { shot: "arrive" } },
  { id: "pool", title: "The fourth-floor pool", text: "With a separate children’s pool and a timber deck", seconds: 10, look: { shot: "pool" } },
  { id: "court", title: "The multipurpose court", text: "Ringed by the jogging track", seconds: 8, look: { shot: "court" } },
  { id: "sunset", title: "Evening, 25th floor", text: "Central Park and the hills", seconds: 11, look: { shot: "sunset", night: true } },
  { id: "finale", title: "Come and see it for yourself", text: "Artistic impression. Distances are in a straight line; surroundings are simplified.", seconds: 14, look: { shot: "finale", night: true } },
];
export const TOURS = {
  guided: { name: "Guided tour", stops: TOUR },
  film: { name: "Drone film", stops: FILM },
} satisfies Record<string, { name: string; stops: Stop[] }>;
export type TourId = keyof typeof TOURS;
export const tourIds = Object.keys(TOURS) as TourId[];
/** Running time, such as "2 min 20 s". */
export const tourLength = (id: TourId) => { const s = Math.round(TOURS[id].stops.reduce((n, x) => n + x.seconds, 0) / 10) * 10; return `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ""}`; };
/** Seconds into the current stop. Kept outside React because the camera reads it on every frame. */
export const clock = { spent: 0 };
