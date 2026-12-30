import type { ImageName } from "@/components/Img";
export const configurations = [
  { bhk: 2, slug: "2-bhk", name: "2 BHK", count: 80, floors: "5th to 25th floor", sample: "1201", alt: "1204", blurb: "Two bedrooms, two bathrooms, and a living room that opens straight into the dining space. Offered in two layouts: Type A over the podium garden, Type B facing Central Park.", types: ["1201", "1202", "1204", "1205"] },
  { bhk: 3, slug: "3-bhk", name: "3 BHK", count: 38, floors: "5th to 25th floor", sample: "1203", alt: "1206", blurb: "Corner homes on the Central Park side. Three bedrooms, three bathrooms, a dressing area, and a living and dining room running over six metres from the window.", types: ["1203", "1206"] },
  { bhk: 4, slug: "4-bhk", name: "4 BHK", count: 4, floors: "8th, 13th, 18th and 23rd floors", sample: "1803", alt: "803", blurb: "Only four in the building: 803, 1303, 1803 and 2303. The corner 3 BHK layout with a fourth bedroom and bathroom on the park side.", types: ["803", "1303", "1803", "2303"] },
] as const;

export const amenities: { name: string; img: ImageName; text: string; inDrawings: boolean }[] = [
  { name: "Swimming pool", img: "pool", text: "An 11 × 8 metre pool with a separate children’s pool and a timber deck.", inDrawings: true },
  { name: "Children’s play area", img: "play-area", text: "Swings, slides, a see-saw and a merry-go-round on a soft surface.", inDrawings: true },
  { name: "Multipurpose court", img: "court", text: "One court for ball games and skating, ringed by the jogging track.", inDrawings: true },
  { name: "Party lawn", img: "party-lawn", text: "An open lawn for celebrations beside the pool deck.", inDrawings: true },
  { name: "Reflexology path", img: "reflexology", text: "A textured walking path through the podium planting.", inDrawings: true },
  { name: "Fitness centre", img: "fitness", text: "A glazed gym overlooking the podium garden.", inDrawings: true },
  { name: "Indoor games", img: "indoor-games", text: "Table games and a place to unwind indoors.", inDrawings: false },
  { name: "Multipurpose hall", img: "multipurpose-hall", text: "A room for gatherings, meetings and family occasions.", inDrawings: false },
];

/** Journey times exactly as printed in the project brochure. */
export const journeys: [string, string][] = [
  ["Central Park", "2 min"], ["Golf course", "2 min"], ["Metro station", "2 min"], ["ISKCON temple", "2 min"], ["Gurudwara", "2 min"], ["Schools", "2 min"],
  ["Hospitals and markets", "3–4 min"], ["Upcoming BKC 2", "3 min"], ["Mumbai–Pune Highway", "5 min"], ["Kharghar–Turbhe Link Road", "5 min"], ["Kharghar station", "10 min"], ["Navi Mumbai International Airport", "20 min"],
];

export const gallery: { img: ImageName; caption: string; group: "Exterior" | "Interior" | "Amenities" | "Surroundings" }[] = [
  { img: "render-04", caption: "The tower from the shopfront corner, by day", group: "Exterior" }, { img: "render-04-n", caption: "The same corner in the evening", group: "Exterior" },
  { img: "render-27", caption: "From above, with the podium garden", group: "Exterior" }, { img: "render-10", caption: "The podium garden side", group: "Exterior" },
  { img: "render-29", caption: "The entrance side. Signs in the image are illustrative", group: "Exterior" }, { img: "render-01", caption: "Full height from the corner", group: "Exterior" }, { img: "render-03", caption: "The Central Park side", group: "Exterior" },
  { img: "lobby", caption: "Entrance lobby", group: "Interior" }, { img: "master-bedroom", caption: "Bedroom", group: "Interior" }, { img: "bedroom", caption: "Bedroom with a city outlook", group: "Interior" }, { img: "balcony", caption: "Looking towards the hills", group: "Interior" },
  ...amenities.map((a) => ({ img: a.img, caption: a.name, group: "Amenities" as const })), { img: "podium-aerial", caption: "The fourth-floor podium", group: "Amenities" },
  { img: "central-park", caption: "Central Park, Kharghar", group: "Surroundings" }, { img: "golf-course", caption: "Golf course, Kharghar", group: "Surroundings" }, { img: "valley", caption: "The Kharghar hills in the monsoon", group: "Surroundings" },
];
