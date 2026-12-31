/** Australian Business Number helpers. */

const WEIGHTS = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];

/** Digits only, so "51 824 753 556" and "51824753556" are the same number. */
export function normalizeAbn(value: string): string {
  return (value ?? '').replace(/\D/g, '');
}

/** True for an 11-digit number that passes the ABN check-digit rule. */
export function isValidAbn(value: string): boolean {
  const digits = normalizeAbn(value);
  if (digits.length !== 11) return false;
  const numbers = digits.split('').map(Number);
  numbers[0] -= 1;
  const sum = numbers.reduce((total, n, i) => total + n * WEIGHTS[i], 0);
  return sum % 89 === 0;
}

/** "51824753556" → "51 824 753 556". */
export function formatAbn(value: string): string {
  const d = normalizeAbn(value);
  if (d.length !== 11) return value;
  return `${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8)}`;
}
