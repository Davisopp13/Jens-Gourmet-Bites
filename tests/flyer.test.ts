import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LAYOUTS,
  THEMES,
  defaultLook,
  flyerPrice,
  flyerTags,
  gridShape,
  lookKey,
  seeded,
  shuffleLook,
} from "../lib/flyer";

test("prices read like the price list", () => {
  assert.equal(flyerPrice(2200, 16), "$22 for 16");
  assert.equal(flyerPrice(2250, 12), "$22.50 for 12");
  assert.equal(flyerPrice(1800, 0), "$18");
});

test("tags come from the product switches", () => {
  assert.deepEqual(
    flyerTags({ available_frozen: true, available_baked: false, has_pecan_option: true, is_featured: false }),
    ["Frozen dough", "Pecans optional"],
  );
});

test("holiday look is the default in November and December only", () => {
  assert.equal(defaultLook(new Date(2026, 10, 1)).theme, "holiday");
  assert.equal(defaultLook(new Date(2026, 11, 31)).theme, "holiday");
  assert.notEqual(defaultLook(new Date(2026, 0, 1)).theme, "holiday");
  assert.notEqual(defaultLook(new Date(2026, 9, 31)).theme, "holiday");
});

test("enough themes and layouts", () => {
  assert.ok(THEMES.length >= 6);
  assert.ok(LAYOUTS.length >= 3);
});

test("New look changes theme, layout and headline and never repeats in 50 taps", () => {
  for (const seed of [1, 2, 3, 42, 999]) {
    const random = seeded(seed);
    let look = defaultLook(new Date(2026, 11, 2));
    const seen = new Set([lookKey(look)]);
    for (let tap = 0; tap < 50; tap++) {
      const next = shuffleLook(look, seen, { random });
      assert.notEqual(next.theme, look.theme);
      assert.notEqual(next.layout, look.layout);
      assert.notEqual(next.headline, look.headline);
      assert.ok(!seen.has(lookKey(next)), `repeat on tap ${tap + 1}`);
      seen.add(lookKey(next));
      look = next;
    }
  }
});

test("New look leaves out Holiday colors outside the season", () => {
  const random = seeded(5);
  let look = defaultLook(new Date(2026, 5, 1));
  for (let tap = 0; tap < 40; tap++) {
    look = shuffleLook(look, new Set(), { holiday: false, random });
    assert.notEqual(look.theme, "holiday");
  }
});

test("grid holds 1 to 12 cookies", () => {
  for (let n = 1; n <= 12; n++) {
    const { cols, rows } = gridShape(n);
    assert.ok(cols * rows >= n, `${n} cookies fit`);
    assert.ok(cols <= 4 && rows <= 3);
  }
});
