// Pure-helper tests for the admin dashboard. Runs with plain Node
// (`npm test` -> `node --test test/`); no framework, no browser, no
// Supabase connection needed. Node 20.19+/24 strips the erasable
// TypeScript in src/lib/format.ts automatically.
import assert from "node:assert/strict";
import test from "node:test";
import {
  displayName,
  formatDate,
  formatDateTime,
  formatRating,
  parsePage,
} from "../src/lib/format.ts";

test("formatDateTime renders a readable date/time and passes bad input through", () => {
  const out = formatDateTime("2026-12-08T10:30:00.000Z");
  assert.match(out, /08 Dec 2026/);
  assert.equal(formatDateTime(null), "—");
  assert.equal(formatDateTime("not-a-date"), "not-a-date");
});

test("formatDate renders a readable date", () => {
  assert.match(formatDate("2026-12-08T10:30:00.000Z"), /08 Dec 2026/);
  assert.equal(formatDate(undefined), "—");
});

test("formatRating formats to one decimal place", () => {
  assert.equal(formatRating(4.256), "4.3 / 5");
  assert.equal(formatRating(5), "5.0 / 5");
  assert.equal(formatRating(null), "—");
});

test("displayName prefers the display name, then @username, then Unknown user", () => {
  assert.equal(displayName("Ayesha Khan", "ayesha"), "Ayesha Khan");
  assert.equal(displayName(null, "ayesha"), "@ayesha");
  assert.equal(displayName("  ", "  "), "Unknown user");
  assert.equal(displayName(null, null), "Unknown user");
});

test("parsePage accepts valid pages and defaults anything else to 1", () => {
  assert.equal(parsePage("3"), 3);
  assert.equal(parsePage(undefined), 1);
  assert.equal(parsePage("0"), 1);
  assert.equal(parsePage("-2"), 1);
  assert.equal(parsePage("abc"), 1);
  assert.equal(parsePage(["2"]), 1);
});
