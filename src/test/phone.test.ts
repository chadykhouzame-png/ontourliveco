import { describe, it, expect } from "vitest";
import { isValidInternationalPhone, normalizePhone } from "@/lib/phone";

describe("international phone format", () => {
  it("accepts numbers with a country code, with or without spacing", () => {
    expect(isValidInternationalPhone("+61 412 345 678")).toBe(true);
    expect(isValidInternationalPhone("+61412345678")).toBe(true);
    expect(isValidInternationalPhone("+44 7700-900000")).toBe(true);
    expect(isValidInternationalPhone("+1 415.555.0132")).toBe(true);
  });

  it("rejects local numbers with no country code", () => {
    expect(isValidInternationalPhone("0412 345 678")).toBe(false);
    expect(isValidInternationalPhone("412345678")).toBe(false);
    expect(isValidInternationalPhone("+0412345678")).toBe(false);
    expect(isValidInternationalPhone("+61 4")).toBe(false);
  });

  it("stores the number without spacing", () => {
    expect(normalizePhone(" +61 412 345 678 ")).toBe("+61412345678");
  });
});
