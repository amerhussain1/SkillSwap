import { E164_REGEX } from "./constants";

/** Returns initials for an avatar fallback: "Ayesha Khan" → "AK". */
export function initialsFromName(name: string | null | undefined): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function titleCase(value: string): string {
  return value
    .toLowerCase()
    .split(/\s+/)
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : word))
    .join(" ");
}

export function digitsOnly(phone: string): string {
  return phone.replace(/[^\d]/g, "");
}

/** Builds an authorized wa.me link. Only call after the contact RPC succeeded. */
export function buildWhatsAppUrl(phone: string, message?: string): string {
  const digits = digitsOnly(phone);
  if (digits.length < 8) {
    throw new Error("Invalid phone number for WhatsApp.");
  }
  const base = `https://wa.me/${digits}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

export function isValidPhone(phone: string): boolean {
  return E164_REGEX.test(phone.trim());
}

/** Human-friendly phone masking for admin/list surfaces (keeps last 3 digits). */
export function maskPhone(phone: string): string {
  const digits = digitsOnly(phone);
  if (digits.length <= 3) return "***";
  return `+${"*".repeat(Math.max(0, digits.length - 3))}${digits.slice(-3)}`;
}

export function formatRelativeTime(iso: string, now: Date = new Date()): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "";
  const diff = now.getTime() - then;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  return new Date(iso).toLocaleDateString();
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return `${count} ${count === 1 ? singular : plural ?? `${singular}s`}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function ratingLabel(average: number | null | undefined): string {
  if (average === null || average === undefined || Number.isNaN(average)) return "New";
  return average.toFixed(1);
}
