import assert from "node:assert/strict";
import { test } from "node:test";
import { buildMenuItemsWhere } from "../src/lib/menu-query.ts";
import { membershipAuthorizes } from "../src/lib/server/role-policy.ts";
import { parseCategoryInput, parseMenuItemInput, parseMinorUnits, validateTenantImagePath } from "../src/lib/server/menu-validation.ts";
import { trustedRequestOrigins } from "../src/lib/security/trusted-origins.ts";

const restaurantA = "11111111-1111-4111-8111-111111111111";
const restaurantB = "22222222-2222-4222-8222-222222222222";
const userA = "33333333-3333-4333-8333-333333333333";

test("menu item create and edit payload validation parses money into integer minor units", () => {
  const input = parseMenuItemInput({ name: "Masala dosa", price: "149.50", categoryId: null, variants: [{ name: "Large", price: "189" }], modifierGroups: [{ name: "Extras", selectionMode: "MULTIPLE", options: [{ name: "Cheese", priceDelta: "25.50" }] }] });
  assert.equal(input.priceMinor, 14950);
  assert.equal(input.variants[0]?.priceMinor, 18900);
  assert.equal(input.modifierGroups[0]?.options[0]?.priceDeltaMinor, 2550);
  assert.equal(parseMinorUnits("0.1"), 10);
});

test("validation rejects malformed prices, duplicate option names and invalid modifier bounds", () => {
  assert.throws(() => parseMinorUnits("1.999"));
  assert.throws(() => parseCategoryInput({ name: "" }));
  assert.throws(() => parseMenuItemInput({ name: "Tea", price: "20", modifierGroups: [{ name: "Milk", options: [{ name: "Oat", priceDelta: "0" }, { name: "Oat", priceDelta: "0" }] }] }));
  assert.throws(() => parseMenuItemInput({ name: "Tea", price: "20", modifierGroups: [{ name: "Milk", isRequired: true, minSelections: 1, maxSelections: 3, selectionMode: "SINGLE", options: [{ name: "Oat", priceDelta: "0" }, { name: "Soy", priceDelta: "0" }] }] }));
});

test("tenant image paths cannot refer to another restaurant", () => {
  assert.doesNotThrow(() => validateTenantImagePath(`${restaurantA}/menu/image.webp`, restaurantA));
  assert.throws(() => validateTenantImagePath(`${restaurantB}/menu/image.webp`, restaurantA));
});

test("item list predicates always bind the authorized tenant and archived filter", () => {
  const where = buildMenuItemsWhere(restaurantA, { search: "dosa", categoryId: null, availability: "ARCHIVED", page: 1, pageSize: 10 });
  assert.equal(where.restaurantId, restaurantA);
  assert.equal(where.isActive, false);
  assert.notEqual(where.restaurantId, restaurantB);
  assert.ok(where.OR);
});

test("membership authorization rejects cross-user, cross-tenant and staff access", () => {
  assert.equal(membershipAuthorizes({ restaurantId: restaurantA, userId: userA, role: "OWNER" }, restaurantA, userA), true);
  assert.equal(membershipAuthorizes({ restaurantId: restaurantA, userId: userA, role: "MANAGER" }, restaurantA, userA), true);
  assert.equal(membershipAuthorizes({ restaurantId: restaurantB, userId: userA, role: "OWNER" }, restaurantA, userA), false);
  assert.equal(membershipAuthorizes({ restaurantId: restaurantA, userId: userA, role: "STAFF" }, restaurantA, userA), false);
  assert.equal(membershipAuthorizes({ restaurantId: restaurantA, userId: "44444444-4444-4444-8444-444444444444", role: "OWNER" }, restaurantA, userA), false);
});

test("development origin policy permits only same-origin loopback port fallback", () => {
  assert.deepEqual(trustedRequestOrigins("http://localhost:3001/api/menu/items", "http://localhost:3000", true), ["http://localhost:3000", "http://localhost:3001"]);
  assert.deepEqual(trustedRequestOrigins("https://attacker.example/api/menu/items", "https://app.example", true), ["https://app.example"]);
  assert.deepEqual(trustedRequestOrigins("http://localhost:3001/api/menu/items", "http://localhost:3000", false), ["http://localhost:3000"]);
});
