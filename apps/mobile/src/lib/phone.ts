/** Normalizes user input toward E.164 without assuming a country code. */
export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('00')) {
    return `+${trimmed.slice(2).replace(/\D/g, '')}`;
  }
  const digits = trimmed.replace(/[^\d]/g, '');
  if (trimmed.startsWith('+')) return `+${digits}`;
  return digits ? `+${digits}` : '';
}

/** Formats for readability while keeping digits (e.g. +92 300 1234567). */
export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length <= 3) return `+${digits}`;
  const groups: string[] = [];
  let rest = digits;
  groups.push(rest.slice(0, 3));
  rest = rest.slice(3);
  while (rest.length > 0) {
    groups.push(rest.slice(0, 3));
    rest = rest.slice(3);
  }
  return `+${groups.join(' ')}`;
}
