import { z } from "zod";
import { levelById, shops, unitById } from "./building.ts";

const blank = (v: unknown) => (v === "" || v === null ? undefined : v);
const phone = z.string().trim().transform((v) => v.replace(/[\s()-]/g, "")).pipe(z.string().regex(/^(\+?\d{8,15})$/, "Enter a valid mobile number"));
export const enquirySchema = z.object({
  intent: z.enum(["enquiry", "pricing", "site_visit", "commercial"]),
  name: z.string().trim().min(2, "Enter your full name").max(80),
  phone,
  email: z.preprocess(blank, z.email("Enter a valid email address").max(120).optional()),
  configuration: z.preprocess(blank, z.enum(["2 BHK", "3 BHK", "4 BHK", "Shop"]).optional()),
  floor: z.preprocess(blank, z.string().refine((v) => levelById.has(v), "Unknown floor").optional()),
  unit: z.preprocess(blank, z.string().refine((v) => unitById.has(v) || shops.some((s) => s.id === v), "That number is not a home in this building").optional()),
  visitDate: z.preprocess(blank, z.iso.date("Choose a date").optional()),
  message: z.preprocess(blank, z.string().trim().max(1000, "Keep your message under 1,000 characters").optional()),
  consent: z.literal(true, "Please agree so we can contact you"),
  source: z.preprocess(blank, z.string().max(200).optional()),
}).refine((d) => d.intent !== "site_visit" || d.visitDate, { path: ["visitDate"], message: "Choose a preferred date" });
export type Enquiry = z.output<typeof enquirySchema>;
/** The short form in front of every download. */
export const downloadSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(80),
  email: z.string().trim().pipe(z.email("Enter a valid email address").max(120)),
  phone,
  captcha: z.string().trim().min(1, "Enter the answer to the sum").max(3),
  item: z.string().trim().min(1).max(120),
  source: z.preprocess(blank, z.string().max(200).optional()),
});
