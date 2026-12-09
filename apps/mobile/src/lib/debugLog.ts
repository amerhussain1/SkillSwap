/**
 * Dev-only diagnostic logging for the auth screens.
 *
 * Everything is gated behind __DEV__, so these calls are stripped from
 * release builds. Prefixes ([auth] / [google] / [signin]) make it easy to
 * filter the Metro console:
 *
 *   npx react-native start | grep -E "\[auth\]|\[google\]|\[signin\]"
 */
export function debugLog(tag: string, ...args: unknown[]): void {
  if (__DEV__) {
    console.warn(`[${tag}]`, ...args);
  }
}

/** Human-readable one-line summary of an unknown error for logs. */
export function describeError(err: unknown): string {
  if (err instanceof Error) {
    return `${err.name}: ${err.message}`;
  }
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}
