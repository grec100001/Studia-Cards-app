import test from "node:test";
import assert from "node:assert/strict";
import { notificationPanelPosition } from "../src/utils/notificationLayout.js";

test("notifications stay within a narrow phone viewport even when the bell is at the left", () => {
  const viewport = { left: 0, top: 0, width: 320, height: 640 };
  assert.deepEqual(
    notificationPanelPosition({ right: 49, top: 72, bottom: 110 }, { width: 256, height: 330 }, viewport),
    { left: 12, top: 118 }
  );
});

test("notifications align with the bell when they fit, and open upward when necessary", () => {
  const viewport = { left: 0, top: 0, width: 1200, height: 700 };
  assert.deepEqual(notificationPanelPosition({ right: 1040, top: 10, bottom: 50 }, { width: 256, height: 300 }, viewport), { left: 784, top: 58 });
  assert.deepEqual(notificationPanelPosition({ right: 1040, top: 620, bottom: 660 }, { width: 256, height: 300 }, viewport), { left: 784, top: 312 });
});

test("notification bounds remain inside a short or zoomed visible viewport", () => {
  const viewport = { left: 70, top: 80, width: 240, height: 260 };
  const size = { width: 216, height: 236 };
  assert.deepEqual(notificationPanelPosition({ right: 160, top: 100, bottom: 140 }, size, viewport), { left: 82, top: 92 });
});
