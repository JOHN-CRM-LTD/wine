/*
 * Money, delivery and phone rules for the shop. Pure functions, no DOM:
 * the page and tests/pricing.test.mjs both import this file.
 * Amounts are whole Hong Kong dollars. Demo rules only; nothing is charged.
 */

export const MAX_PER_WINE = 24;
export const FREE_DELIVERY_BOTTLES = 6;
export const STANDARD_FEE = 80;
export const EXPRESS_FEE = 160;
export const ISLANDS_SURCHARGE = 100;

export const PICKUP_OPTION = {
  id: "collect",
  name: "Shop collection",
  eta: "Ready within 2 hours (Thu–Mon, 11am–5pm)",
  base: 0,
  surcharge: 0,
  fee: 0
};

/** Hong Kong's 18 districts, grouped by region. Hong Kong has no postcodes. */
export const DISTRICTS = [
  { id: "central-western", name: "Central and Western", region: "Hong Kong Island" },
  { id: "wan-chai", name: "Wan Chai", region: "Hong Kong Island" },
  { id: "eastern", name: "Eastern", region: "Hong Kong Island" },
  { id: "southern", name: "Southern", region: "Hong Kong Island" },
  { id: "yau-tsim-mong", name: "Yau Tsim Mong", region: "Kowloon" },
  { id: "sham-shui-po", name: "Sham Shui Po", region: "Kowloon" },
  { id: "kowloon-city", name: "Kowloon City", region: "Kowloon" },
  { id: "wong-tai-sin", name: "Wong Tai Sin", region: "Kowloon" },
  { id: "kwun-tong", name: "Kwun Tong", region: "Kowloon" },
  { id: "kwai-tsing", name: "Kwai Tsing", region: "New Territories" },
  { id: "tsuen-wan", name: "Tsuen Wan", region: "New Territories" },
  { id: "tuen-mun", name: "Tuen Mun", region: "New Territories" },
  { id: "yuen-long", name: "Yuen Long", region: "New Territories" },
  { id: "north", name: "North", region: "New Territories" },
  { id: "tai-po", name: "Tai Po", region: "New Territories" },
  { id: "sha-tin", name: "Sha Tin", region: "New Territories" },
  { id: "sai-kung", name: "Sai Kung", region: "New Territories" },
  { id: "islands", name: "Islands", region: "New Territories", islands: true }
];

export const REGIONS = ["Hong Kong Island", "Kowloon", "New Territories"];

export function districtById(id) {
  return DISTRICTS.find(d => d.id === id) || null;
}

const money = new Intl.NumberFormat("en-HK", {
  style: "currency",
  currency: "HKD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0
});

/** 1380 -> "HK$1,380" */
export function formatHKD(amount) {
  return money.format(amount);
}

/** A quantity as a whole number from 0 to MAX_PER_WINE. */
export function clampQty(value) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, MAX_PER_WINE);
}

/** lines: [{ price, qty }] */
export function bottleCount(lines) {
  return lines.reduce((sum, l) => sum + l.qty, 0);
}

export function subtotal(lines) {
  return lines.reduce((sum, l) => sum + l.price * l.qty, 0);
}

export function bottlesToFreeDelivery(bottles) {
  return Math.max(0, FREE_DELIVERY_BOTTLES - bottles);
}

/**
 * Delivery choices for a district and bottle count, cheapest first.
 * Standard is free from FREE_DELIVERY_BOTTLES bottles; Express is not offered
 * to the Islands district; any delivery there carries ISLANDS_SURCHARGE.
 */
export function shippingOptions(districtId, bottles) {
  const district = districtById(districtId);
  if (!district) return [];
  const surcharge = district.islands ? ISLANDS_SURCHARGE : 0;
  const standardBase = bottles >= FREE_DELIVERY_BOTTLES ? 0 : STANDARD_FEE;
  const options = [
    { id: "standard", name: "Standard delivery", eta: "2 to 3 working days", base: standardBase, surcharge, fee: standardBase + surcharge }
  ];
  if (!district.islands) {
    options.push({ id: "express", name: "Express delivery", eta: "Next working day, order by 2pm", base: EXPRESS_FEE, surcharge: 0, fee: EXPRESS_FEE });
  }
  return options;
}

export function orderTotal(sub, option) {
  return sub + (option ? option.fee : 0);
}

/**
 * A Hong Kong phone number as 8 digits, or null. Accepts spaces, hyphens and a
 * +852 / 852 prefix: "+852 9123 4567" -> "91234567".
 */
export function hkPhone(input) {
  let digits = String(input || "").replace(/[\s()-]/g, "");
  if (digits.startsWith("+852")) digits = digits.slice(4);
  else if (digits.startsWith("852") && digits.length === 11) digits = digits.slice(3);
  return /^[2-9]\d{7}$/.test(digits) ? digits : null;
}

/** "91234567" -> "+852 9123 4567" */
export function formatHKPhone(eightDigits) {
  return "+852 " + eightDigits.slice(0, 4) + " " + eightDigits.slice(4);
}
