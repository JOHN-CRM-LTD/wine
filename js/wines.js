/*
 * The Aldermoor catalogue: the single source for every wine the page shows or sells.
 * Demo content. Prices are whole Hong Kong dollars.
 * `featured` wines have photographs and appear in the hero and the release cards;
 * every wine appears in the full cellar list.
 */

export const STYLES = ["Sparkling", "White", "Rosé", "Red"];

export const WINES = [
  {
    id: "brut-rose-2019",
    vintage: 2019,
    name: "Brut Rosé",
    style: "Sparkling",
    line: "Méthode traditionnelle",
    price: 380,
    abv: "12.0%",
    size: "750 ml",
    drink: "Drink now to 2032",
    notes: "Pinot noir and chardonnay, four years on lees. Wild strawberry, blood orange and warm brioche, with a fine bead and a long, dry finish.",
    heroNotes: "Four years on lees. Wild strawberry, blood orange and warm brioche, with a fine bead and a long, dry finish.",
    featured: true,
    hero: { src: "images/hero-rose.jpg", alt: "A bottle of Aldermoor 2019 Brut Rosé on black stone", glint: [55.3, 46.4] },
    card: { src: "images/card-rose.jpg", alt: "Aldermoor 2019 Brut Rosé beside a poured flute" }
  },
  {
    id: "pinot-noir-2022",
    vintage: 2022,
    name: "Pinot Noir",
    style: "Red",
    line: "Block 7 · Single vineyard",
    price: 460,
    abv: "13.2%",
    size: "750 ml",
    drink: "Drink 2026 to 2036",
    notes: "Hand-picked from our oldest block and aged eleven months in French oak. Morello cherry, forest floor and clove, carried by silky tannins.",
    heroNotes: "Eleven months in French oak. Morello cherry, forest floor and clove, carried by silky tannins.",
    featured: true,
    hero: { src: "images/hero-pinot.jpg", alt: "A bottle of Aldermoor 2022 Pinot Noir on black stone", glint: [55.0, 42.5] },
    card: { src: "images/card-pinot.jpg", alt: "Aldermoor 2022 Pinot Noir beside a poured glass" }
  },
  {
    id: "chardonnay-2023",
    vintage: 2023,
    name: "Chardonnay",
    style: "White",
    line: "Barrel fermented",
    price: 340,
    abv: "12.8%",
    size: "750 ml",
    drink: "Drink now to 2031",
    notes: "Whole-bunch pressed and wild-fermented in French oak puncheons. White peach, grilled hazelnut and lemon curd, with a line of flinty acidity.",
    heroNotes: "Wild-fermented in French oak puncheons. White peach, grilled hazelnut and lemon curd, with flinty acidity.",
    featured: true,
    hero: { src: "images/hero-chardonnay.jpg", alt: "A bottle of Aldermoor 2023 Chardonnay on black stone", glint: [55.2, 41.0] },
    card: { src: "images/card-chardonnay.jpg", alt: "Aldermoor 2023 Chardonnay beside a poured glass" }
  },
  {
    id: "sauvignon-blanc-2023",
    vintage: 2023,
    name: "Sauvignon Blanc",
    style: "White",
    line: "Cool climate · Stainless steel",
    price: 280,
    abv: "12.5%",
    size: "750 ml",
    drink: "Drink now to 2027",
    notes: "Picked in the cool of the morning and kept in steel to hold its snap. Passionfruit, lime leaf and cut grass, bright and dry."
  },
  {
    id: "riesling-2022",
    vintage: 2022,
    name: "Riesling",
    style: "White",
    line: "Dry · Upper slope",
    price: 300,
    abv: "11.5%",
    size: "750 ml",
    drink: "Drink now to 2034",
    notes: "From the coolest rows at the top of the hill. Lime, jasmine and wet slate, with fine, mouth-watering acidity."
  },
  {
    id: "shiraz-2021",
    vintage: 2021,
    name: "Shiraz",
    style: "Red",
    line: "Cool climate · Whole bunch",
    price: 420,
    abv: "14.0%",
    size: "750 ml",
    drink: "Drink now to 2035",
    notes: "Twenty per cent whole bunch and fourteen months in older oak. Blackberry, white pepper and violets, with a savoury, fine-grained finish."
  },
  {
    id: "cabernet-sauvignon-2021",
    vintage: 2021,
    name: "Cabernet Sauvignon",
    style: "Red",
    line: "North block · French oak",
    price: 480,
    abv: "13.8%",
    size: "750 ml",
    drink: "Drink 2027 to 2040",
    notes: "Our warmest block, aged eighteen months in French barriques. Cassis, bay leaf and cedar, with firm tannins built for the cellar."
  },
  {
    id: "museum-pinot-noir-2018",
    vintage: 2018,
    name: "Museum Release Pinot Noir",
    style: "Red",
    line: "Block 7 · Library stock",
    price: 680,
    abv: "13.0%",
    size: "750 ml",
    drink: "Drink now to 2030",
    notes: "Held back in our cellar for six years. Dried cherry, mushroom and forest floor, now silky and resolved. A few cases only."
  }
];

let activeStyles = STYLES;
let activeWines = WINES;
let byId = new Map(WINES.map(w => [w.id, w]));
let byCrmId = new Map();

export function getStyles() {
  return activeStyles;
}

export function getWines() {
  return activeWines;
}

/** Replaces the active catalogue with live items mapped from JohnCRM's Website menu feed. */
export function applyLiveCatalogue(catalogue) {
  if (!catalogue || !Array.isArray(catalogue.wines) || !catalogue.wines.length) return false;
  activeStyles = Array.isArray(catalogue.styles) && catalogue.styles.length ? catalogue.styles : STYLES;
  activeWines = catalogue.wines;
  byId = new Map(activeWines.map(w => [w.id, w]));
  byCrmId = new Map();
  for (const w of activeWines) {
    if (w.crmId != null) {
      byCrmId.set(String(w.crmId), w);
      byCrmId.set("crm-" + String(w.crmId), w);
    }
  }
  return true;
}

/** Resets to the bundled static catalogue (primarily for tests). */
export function resetCatalogue() {
  activeStyles = STYLES;
  activeWines = WINES;
  byId = new Map(WINES.map(w => [w.id, w]));
  byCrmId = new Map();
}

export function wineById(id) {
  if (id === null || id === undefined) return null;
  const key = String(id).trim().toLowerCase();
  return byId.get(key) || byCrmId.get(key) || null;
}

/** Resolves a valid wine id from a URL search string such as "?wine=brut-rose-2019" or "?wine=42". */
export function wineIdFromSearch(search) {
  if (typeof search !== "string" || !search) return null;
  const raw = new URLSearchParams(search).get("wine");
  if (!raw) return null;
  const wine = wineById(raw);
  return wine ? wine.id : null;
}

/** "2019 Brut Rosé" (or just name for non-vintage items) */
export function fullName(wine) {
  return wine.vintage ? wine.vintage + " " + wine.name : wine.name;
}
