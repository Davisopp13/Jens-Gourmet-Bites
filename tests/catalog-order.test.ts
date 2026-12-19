import assert from "node:assert/strict";
import test from "node:test";
import { hasFormatChoice, orderSelection } from "../lib/catalog-order";
import { contactSchema } from "../lib/inquiries/validation";

const dough = { name: "Toffee Crunch", available_frozen: true, available_baked: false };
const kit = { name: "Christmas Cookie Decorating Kit", available_frozen: false, available_baked: true };

test("single-format products ignore a conflicting preference", () => {
  assert.equal(hasFormatChoice(dough), false);
  assert.equal(hasFormatChoice(kit), false);
  assert.equal(orderSelection([dough], "baked").preferred_format, "frozen");
  assert.equal(orderSelection([kit], "frozen").preferred_format, "baked");
});

test("a mixed cart submits a format per product, not one contradictory global format", () => {
  const order = orderSelection([dough, kit], "either");
  assert.equal(order.preferred_format, null);
  assert.equal(order.line, "Items on my order card: Toffee Crunch (Frozen dough); Christmas Cookie Decorating Kit (Baked).");
  assert.equal(contactSchema.safeParse({ name: "Test", email: "test@example.com", message: order.line, preferred_format: order.preferred_format }).success, true);
});

test("future dual-format products still respect the shopper's choice", () => {
  const dual = { ...dough, available_baked: true };
  assert.equal(hasFormatChoice(dual), true);
  assert.equal(orderSelection([dual], "baked").preferred_format, "baked");
});
