import test from "node:test";
import assert from "node:assert/strict";
import { buildDemoHistory } from "../src/demo.js";
import {
  compareToBaseline,
  computeBaseline,
  detectEarlySignal,
} from "../src/patterns.js";
import { noteSuggestsImmediateDanger } from "../src/safety.js";
import { localDateKey, shiftDateKey } from "../src/dates.js";

test("demo history produces a ready baseline and an early signal", () => {
  const today = "2027-01-01";
  const history = buildDemoHistory(today);
  const baseline = computeBaseline(history, { excludeDate: today });
  const signal = detectEarlySignal(history);

  assert.equal(history.length, 10);
  assert.equal(baseline.ready, true);
  assert.equal(signal.active, true);
  assert.ok(signal.moved.length >= 3);
  assert.deepEqual(
    signal.moved.map((item) => item.id).sort(),
    ["energy", "hope", "mood", "sleep"],
  );
});

test("steady scores do not raise an early signal", () => {
  const today = localDateKey();
  const history = Array.from({ length: 8 }, (_, index) => ({
    date: shiftDateKey(today, index - 8),
    mood: 4,
    sleep: 4,
    energy: 4,
    connection: 4,
    hope: 4,
  }));
  const signal = detectEarlySignal(history);
  assert.equal(signal.active, false);
});

test("today can be compared with a personal baseline", () => {
  const history = buildDemoHistory("2027-01-01");
  const today = {
    date: "2027-01-01",
    mood: 2,
    sleep: 2,
    energy: 3,
    connection: 4,
    hope: 2,
  };
  const baseline = computeBaseline([...history, today], { excludeDate: today.date });
  const comparisons = compareToBaseline(today, baseline);
  assert.equal(comparisons.mood.tone, "lower");
  assert.equal(comparisons.connection.tone, "a-little-higher");
});

test("notes that suggest immediate danger are flagged", () => {
  assert.equal(noteSuggestsImmediateDanger("I want to die"), true);
  assert.equal(noteSuggestsImmediateDanger("Tired after work, going to rest"), false);
});
