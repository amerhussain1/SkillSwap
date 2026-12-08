// Pure formatting helpers used by admin pages. Kept dependency-free so
// they are unit-testable with plain `node --test` (see test/format.test.ts).
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatRating(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `${Number(value).toFixed(1)} / 5`;
}

export function displayName(
  name: string | null | undefined,
  username: string | null | undefined,
): string {
  return name?.trim() ? name : username?.trim() ? `@${username}` : "Unknown user";
}

/** Parse a `page` query value into a safe 1-based page number. */
export function parsePage(value: string | string[] | undefined): number {
  const n = typeof value === "string" ? Number.parseInt(value, 10) : Number.NaN;
  return Number.isFinite(n) && n >= 1 ? n : 1;
}
