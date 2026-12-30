import type { Metadata } from "next";
import { PageHead } from "@/components/PageHead";
import { site } from "@/lib/config";
export const metadata: Metadata = { title: "Privacy notice", robots: { index: false } };
export default function Page() {
  return <><PageHead title="Privacy notice" /><article className="wrap grid max-w-[46rem] gap-5 py-14"><h2 className="text-2xl">What we collect</h2><p>When you send an enquiry we store your name, mobile number, any email address you give, your message, and the home or floor you asked about. When you download a brochure or plan we store your name, email, mobile number and what you downloaded.</p><h2 className="text-2xl">Why we use it</h2><p>{site.brand} uses these details to answer your enquiry, arrange site visits and contact you about this project. We do not sell them.</p><h2 className="text-2xl">Usage statistics</h2><p>If analytics is switched on, we record which pages and floors are viewed. These records never include your name, number or message.</p><h2 className="text-2xl">Your choices</h2><p>To see, correct or delete your details, call <a className="link" href={site.phoneHref}>{site.phone}</a>.</p></article></>;
}
