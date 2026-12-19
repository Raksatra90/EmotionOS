import test from "node:test";
import assert from "node:assert/strict";

import {
  buildMoodSeries,
  createEntry,
  filterEntries,
  getTrendSummary,
} from "../emotion.js";

const fixedNow = new Date("2026-12-19T12:00:00");

function entry(score, daysAgo, id = `entry-${score}-${daysAgo}`, extra = {}) {
  const createdAt = new Date(fixedNow);
  createdAt.setDate(createdAt.getDate() - daysAgo);
  return {
    id,
    createdAt: createdAt.toISOString(),
    score,
    emotions: [],
    note: "",
    helpful: "",
    ...extra,
  };
}

test("creates a trimmed check-in and rejects invalid mood values", () => {
  const created = createEntry({
    score: "4",
    emotions: ["Calm"],
    note: "  A quieter morning.  ",
    helpful: " Tea ",
  }, fixedNow, "test-id");

  assert.deepEqual(created, {
    id: "test-id",
    createdAt: fixedNow.toISOString(),
    score: 4,
    emotions: ["Calm"],
    note: "A quieter morning.",
    helpful: "Tea",
  });
  assert.throws(() => createEntry({ score: "6" }, fixedNow, "bad-id"), /Choose a mood/);
  assert.throws(() => createEntry({ score: 3, emotions: ["Unknown"] }, fixedNow, "bad-id"), /available list/);
});

test("summarizes recent and previous weeks without inferring a diagnosis", () => {
  const result = getTrendSummary([
    entry(4, 1),
    entry(5, 3),
    entry(2, 8),
    entry(3, 10),
  ], fixedNow);

  assert.equal(result.kind, "comparison");
  assert.equal(result.direction, "higher");
  assert.equal(result.recentAverage, 4.5);
  assert.equal(result.previousAverage, 2.5);
});

test("does not compare periods when the previous week has no check-ins", () => {
  const result = getTrendSummary([entry(2, 2)], fixedNow);

  assert.equal(result.kind, "need-history");
  assert.equal(result.recentAverage, 2);
  assert.equal(result.previousAverage, null);
});

test("builds a daily series with empty days represented as null", () => {
  const series = buildMoodSeries([entry(4, 0), entry(2, 0)], fixedNow, 2);

  assert.equal(series.length, 2);
  assert.equal(series[0].average, null);
  assert.equal(series[1].average, 3);
  assert.equal(series[1].count, 2);
});

test("filters timeline entries by text and mood score", () => {
  const entries = [
    entry(4, 1, "walk", { note: "A walk helped", emotions: ["Calm"] }),
    entry(2, 2, "meeting", { note: "An anxious meeting" }),
  ];

  assert.deepEqual(filterEntries(entries, "CALM").map(({ id }) => id), ["walk"]);
  assert.deepEqual(filterEntries(entries, "", "2").map(({ id }) => id), ["meeting"]);
  assert.deepEqual(filterEntries(entries, "walk", "2"), []);
});
