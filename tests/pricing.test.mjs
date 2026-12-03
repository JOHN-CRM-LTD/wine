// Run from the repository root: node --test "tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DISTRICTS, MAX_PER_WINE, PICKUP_OPTION, bottleCount, bottlesToFreeDelivery, clampQty, formatHKD,
  formatHKPhone, hkPhone, orderTotal, shippingOptions, subtotal
} from "../js/pricing.js";
import { WINES, wineById, wineIdFromSearch } from "../js/wines.js";

const byId = (options, id) => options.find(o => o.id === id);

test("standard delivery is HK$80 below six bottles and free from six", () => {
  assert.equal(byId(shippingOptions("wan-chai", 5), "standard").fee, 80);
  assert.equal(byId(shippingOptions("wan-chai", 6), "standard").fee, 0);
  assert.equal(byId(shippingOptions("wan-chai", 12), "standard").fee, 0);
  assert.equal(bottlesToFreeDelivery(4), 2);
  assert.equal(bottlesToFreeDelivery(6), 0);
});

test("express is HK$160 everywhere except the Islands district", () => {
  assert.equal(byId(shippingOptions("kwun-tong", 1), "express").fee, 160);
  assert.equal(byId(shippingOptions("kwun-tong", 8), "express").fee, 160);
  assert.equal(byId(shippingOptions("islands", 1), "express"), undefined);
});

test("Islands deliveries carry the HK$100 surcharge, even when standard is free", () => {
  const few = byId(shippingOptions("islands", 2), "standard");
  assert.deepEqual([few.base, few.surcharge, few.fee], [80, 100, 180]);
  const many = byId(shippingOptions("islands", 6), "standard");
  assert.deepEqual([many.base, many.surcharge, many.fee], [0, 100, 100]);
});

test("every district has options and an unknown district has none", () => {
  assert.equal(DISTRICTS.length, 18);
  for (const d of DISTRICTS) assert.ok(shippingOptions(d.id, 1).length >= 1, d.id);
  assert.deepEqual(shippingOptions("narnia", 3), []);
});

test("totals add lines and delivery", () => {
  const lines = [{ price: 380, qty: 2 }, { price: 460, qty: 1 }];
  assert.equal(bottleCount(lines), 3);
  assert.equal(subtotal(lines), 1220);
  assert.equal(orderTotal(1220, byId(shippingOptions("eastern", 3), "standard")), 1300);
  assert.equal(orderTotal(1220, PICKUP_OPTION), 1220);
  assert.equal(PICKUP_OPTION.fee, 0);
  assert.equal(orderTotal(1220, null), 1220);
});

test("quantities are whole numbers from 0 to 24", () => {
  assert.equal(MAX_PER_WINE, 24);
  assert.equal(clampQty(3.7), 3);
  assert.equal(clampQty(-2), 0);
  assert.equal(clampQty("abc"), 0);
  assert.equal(clampQty(99), 24);
});

test("amounts format as whole Hong Kong dollars", () => {
  assert.equal(formatHKD(380), "HK$380");
  assert.equal(formatHKD(1380), "HK$1,380");
  assert.equal(formatHKD(0), "HK$0");
});

test("Hong Kong phone numbers", () => {
  assert.equal(hkPhone("9123 4567"), "91234567");
  assert.equal(hkPhone("+852 9123-4567"), "91234567");
  assert.equal(hkPhone("85221234567"), "21234567");
  assert.equal(hkPhone("1234 5678"), null);
  assert.equal(hkPhone("9123 456"), null);
  assert.equal(hkPhone(""), null);
  assert.equal(formatHKPhone("91234567"), "+852 9123 4567");
});

test("the catalogue is consistent", () => {
  const ids = new Set(WINES.map(w => w.id));
  assert.equal(ids.size, WINES.length);
  for (const w of WINES) {
    assert.ok(Number.isInteger(w.price) && w.price > 0, w.id);
    assert.equal(wineById(w.id), w);
    if (w.featured) assert.ok(w.hero && w.card && w.heroNotes, w.id);
  }
  assert.equal(WINES.filter(w => w.featured).length, 3);
});

test("wine deep-link query parameter resolves valid wine ids only", () => {
  for (const w of WINES) {
    assert.equal(wineIdFromSearch("?wine=" + w.id), w.id);
  }
  assert.equal(wineIdFromSearch("?utm_source=webchat&wine=BRUT-ROSE-2019 "), "brut-rose-2019");
  assert.equal(wineIdFromSearch("?wine=does-not-exist"), null);
  assert.equal(wineIdFromSearch("?wine="), null);
  assert.equal(wineIdFromSearch(""), null);
  assert.equal(wineIdFromSearch(null), null);
});
