import type { Group } from "./groups";
import type { Preset } from "./store";

/** What the 3D view shows at a stop. Anything left out goes back to its usual setting, so stops can be played in any order. */
export interface Look { preset?: Preset; place?: string; close?: boolean; floor?: string; unit?: string; night?: boolean; exploded?: boolean; groups?: Group[] }
export interface Stop { id: string; title: string; text: string; note?: string; seconds: number; look: Look }

const furniture = "Furniture and finishes are illustrative.", straight = "Straight-line distance. Surroundings are simplified; dashed areas are proposed.", around = "Journey time from the project brochure. Surroundings are simplified; dashed areas are proposed.";
/** The guided tour of the presenter view, in order. To change the tour, edit this list. Every fact here is also on the site; flat areas are never given. */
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
