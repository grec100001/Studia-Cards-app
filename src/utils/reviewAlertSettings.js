export const SNOOZE_MS = 30 * 60 * 1000;
export function isReviewAlertSnoozed(settings, now = Date.now()) {
  return Number.isFinite(settings?.snoozedUntil) && settings.snoozedUntil > now;
}
