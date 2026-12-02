// Run from the repository root: node --test "tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mapMenuFeedToCatalogue,
  normalizeKey,
  parseWineDescription,
  resolveFeedUrl,
  slugFromName,
  splitVintageName,
} from "../js/live-catalogue.js";
import { WINES, applyLiveCatalogue, fullName, getStyles, getWines, resetCatalogue, wineById, wineIdFromSearch } from "../js/wines.js";

test("vintage and slug helpers preserve Aldermoor URL format", () => {
  assert.deepEqual(splitVintageName("2019 Brut Rosé"), { vintage: 2019, name: "Brut Rosé" });
  assert.deepEqual(splitVintageName("House Reserve NV"), { vintage: null, name: "House Reserve NV" });
  assert.equal(slugFromName("2019 Brut Rosé", 1), "brut-rose-2019");
  assert.equal(slugFromName("2020 Grenache", 9), "grenache-2020");
  assert.equal(slugFromName("House Reserve NV", 10), "house-reserve-nv");
  assert.equal(normalizeKey("Méthode traditionnelle"), "methode-traditionnelle");
});

test("parseWineDescription extracts optional specs and strips storefront links", () => {
  const parsed = parseWineDescription([
    "Line: Block 7 · Single vineyard",
    "ABV: 13.2% · 750 ml · Drink 2026 to 2036",
    "Tasting notes: Morello cherry, forest floor and clove.",
    "Direct link: https://wine.johncrm.com/?wine=pinot-noir-2022",
  ].join("\n"));
  assert.equal(parsed.line, "Block 7 · Single vineyard");
  assert.equal(parsed.abv, "13.2%");
  assert.equal(parsed.size, "750 ml");
  assert.equal(parsed.drink, "Drink 2026 to 2036");
  assert.equal(parsed.notes, "Morello cherry, forest floor and clove.");

  const plain = parseWineDescription("Bright passionfruit and crisp lime finish.");
  assert.equal(plain.notes, "Bright passionfruit and crisp lime finish.");
  assert.equal(plain.abv, "");
});

test("mapMenuFeedToCatalogue merges live CRM photos, prices, soldOut, and newly added wines", () => {
  const feed = {
    version: 1,
    currency: "HKD",
    menu: null,
    categories: [
      { id: 1, name: "Sparkling" },
      { id: 2, name: "Red" },
    ],
    items: [
      {
        id: 101,
        name: "2019 Brut Rosé",
        categoryId: 1,
        description: "Updated tasting note with crisp strawberry.\nhttps://wine.johncrm.com/?wine=brut-rose-2019",
        price: "410.00",
        photo: "https://app.johncrm.com/api/public/menus/wm_test/photos/10",
        photos: [
          { url: "https://app.johncrm.com/api/public/menus/wm_test/photos/10", large: "https://app.johncrm.com/api/public/menus/wm_test/photos/10?size=large" },
          { url: "https://app.johncrm.com/api/public/menus/wm_test/photos/11", large: "https://app.johncrm.com/api/public/menus/wm_test/photos/11?size=large" },
        ],
        soldOut: false,
      },
      {
        id: 202,
        name: "2020 Grenache",
        categoryId: 2,
        description: "ABV: 13.5% · 750 ml · Drink now to 2031\nJuicy raspberry, thyme and fine spice.",
        price: "390.00",
        photo: "https://app.johncrm.com/api/public/menus/wm_test/photos/20",
        photos: [
          { url: "https://app.johncrm.com/api/public/menus/wm_test/photos/20", large: "https://app.johncrm.com/api/public/menus/wm_test/photos/20?size=large" },
        ],
        soldOut: false,
      },
      {
        id: 303,
        name: "2021 Shiraz",
        categoryId: 2,
        description: "",
        price: "420.00",
        photo: null,
        photos: [],
        soldOut: true,
      },
    ],
  };

  const mapped = mapMenuFeedToCatalogue(feed, WINES);
  assert.ok(mapped);
  assert.deepEqual(mapped.styles, ["Sparkling", "Red"]);
  assert.equal(mapped.wines.length, 3);

  const rose = mapped.wines[0];
  assert.equal(rose.id, "brut-rose-2019");
  assert.equal(rose.crmId, 101);
  assert.equal(rose.price, 410);
  assert.equal(rose.notes, "Updated tasting note with crisp strawberry.");
  assert.equal(rose.abv, "12.0%"); // inherited from bundled fallback
  assert.equal(rose.photos.length, 2);
  assert.equal(rose.photos[1].large, "https://app.johncrm.com/api/public/menus/wm_test/photos/11?size=large");
  assert.equal(rose.featured, true);

  const grenache = mapped.wines[1];
  assert.equal(grenache.id, "grenache-2020");
  assert.equal(grenache.crmId, 202);
  assert.equal(grenache.style, "Red");
  assert.equal(grenache.price, 390);
  assert.equal(grenache.abv, "13.5%");
  assert.equal(grenache.notes, "Juicy raspberry, thyme and fine spice.");
  assert.equal(grenache.featured, true);

  const shiraz = mapped.wines[2];
  assert.equal(shiraz.id, "shiraz-2021");
  assert.equal(shiraz.soldOut, true);
  assert.equal(shiraz.featured, false);

  try {
    applyLiveCatalogue(mapped);
    assert.equal(getWines().length, 3);
    assert.deepEqual(getStyles(), ["Sparkling", "Red"]);
    assert.equal(wineIdFromSearch("?wine=grenache-2020"), "grenache-2020");
    assert.equal(wineIdFromSearch("?wine=202"), "grenache-2020");
    assert.equal(wineIdFromSearch("?wine=crm-202"), "grenache-2020");
    assert.equal(fullName(wineById("grenache-2020")), "2020 Grenache");
  } finally {
    resetCatalogue();
  }
});

test("mapMenuFeedToCatalogue returns null for empty or invalid feeds and drops unsafe photo URLs", () => {
  assert.equal(mapMenuFeedToCatalogue(null, WINES), null);
  assert.equal(mapMenuFeedToCatalogue({ items: [] }, WINES), null);
  const mapped = mapMenuFeedToCatalogue({
    version: 1,
    currency: "HKD",
    categories: [],
    items: [{ id: 9, name: "House NV", categoryId: null, description: "Crisp.", price: null, photo: "javascript:alert(1)" }],
  }, WINES);
  assert.ok(mapped);
  assert.equal(mapped.wines[0].photos.length, 0);
  assert.equal(mapped.wines[0].price, null);
  assert.equal(fullName(mapped.wines[0]), "House NV");
});

test("resolveFeedUrl honours ?feed only on localhost / 127.0.0.1", () => {
  assert.equal(
    resolveFeedUrl("https://app.johncrm.com/api/public/menus/wm_prod", { hostname: "wine.johncrm.com", search: "?feed=http://127.0.0.1:5099/mock.json" }),
    "https://app.johncrm.com/api/public/menus/wm_prod",
  );
  assert.equal(
    resolveFeedUrl("", { hostname: "127.0.0.1", search: "?feed=http://127.0.0.1:5099/mock.json" }),
    "http://127.0.0.1:5099/mock.json",
  );
  assert.equal(resolveFeedUrl("", { hostname: "wine.johncrm.com", search: "" }), null);
});
