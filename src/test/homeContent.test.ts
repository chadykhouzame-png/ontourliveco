import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FEATURES, HOME_FAQS } from "@/content/homeContent";

const read = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

describe("homepage claims", () => {
  it("never presents payments, reviews or audience figures as already working", () => {
    for (const title of ["Card payments", "Two-way reviews", "Audience figures"]) {
      const feature = FEATURES.find((f) => f.title === title);
      expect(feature, title).toBeDefined();
      expect(feature!.status, title).not.toBe("live");
    }
  });

  it("keeps the FAQ search markup identical to the questions shown on the page", () => {
    const html = read("index.html");
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    const faq = blocks.find((b) => b["@type"] === "FAQPage");
    expect(faq.mainEntity.map((e: any) => ({ q: e.name, a: e.acceptedAnswer.text }))).toEqual(HOME_FAQS);
  });

  it("asks venues for a first name and a last name, never a full name", () => {
    const source = read("src/pages/FirstLight.tsx");
    expect(source).not.toMatch(/Full name/i);
    expect(source).toMatch(/firstName: "First name"/);
  });
});
