import test from "node:test";
import assert from "node:assert/strict";
import { SNOOZE_MS, isReviewAlertSnoozed } from "../src/utils/reviewAlertSettings.js";
test("review snooze ends after exactly 30 minutes", () => {
  const start = 100;
  assert.equal(SNOOZE_MS, 1800000);
  const settings = { enabled: true, snoozedUntil: start + SNOOZE_MS };
  assert.equal(isReviewAlertSnoozed(settings, start + SNOOZE_MS - 1), true);
  assert.equal(isReviewAlertSnoozed(settings, start + SNOOZE_MS), false);
  assert.equal(isReviewAlertSnoozed({}, start), false);
});
