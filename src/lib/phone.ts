/**
 * International phone numbers (E.164): a leading "+", the country code, then
 * the number — 8 to 15 digits in total. Spaces, dashes, dots and brackets are
 * accepted while typing and stripped before saving.
 */
export const PHONE_EXAMPLE = "+61 412 345 678";
export const PHONE_HINT = `Include your country code, e.g. ${PHONE_EXAMPLE} for Australia.`;
export const PHONE_ERROR = `Start with + and your country code, e.g. ${PHONE_EXAMPLE}.`;

export function normalizePhone(raw: string): string {
  return raw.trim().replace(/[\s().-]/g, "");
}

export function isValidInternationalPhone(raw: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(normalizePhone(raw));
}
