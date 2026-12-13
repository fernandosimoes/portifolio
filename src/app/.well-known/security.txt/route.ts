import { RESUME_DATA } from "@/data/resume";

// Prerendered at build time and served from the incremental cache (spec 002).
export const dynamic = "force-static";

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

function buildSecurityTxt(): string {
  const expires = new Date(Date.now() + ONE_YEAR_MS).toISOString();
  return [
    `Contact: mailto:${RESUME_DATA.contact.email}`,
    `Expires: ${expires}`,
    "Preferred-Languages: en, pt",
    "",
  ].join("\n");
}

export function GET(): Response {
  return new Response(buildSecurityTxt(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
