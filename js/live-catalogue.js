/*
 * Live catalogue sync from JohnCRM (Custom -> Menu items + Custom -> Website menu).
 * Mirrors Italia's feed pattern: fetches the public read-only JSON feed on load,
 * when the tab returns to view, and every minute while open (ETag revalidated).
 * Pure mapping helpers at the top have no DOM dependencies so Node tests can run them.
 */

const REFRESH_MS = 60000;
const VISIBILITY_COOLDOWN_MS = 10000;
const MAX_PHOTOS = 5;

/** Strips diacritics and collapses non-alphanumerics to hyphenated ASCII. */
export function normalizeKey(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Splits an optional leading 4-digit vintage from a wine name: "2019 Brut Rosé" -> { vintage: 2019, name: "Brut Rosé" }. */
export function splitVintageName(rawName) {
  const clean = String(rawName || "").trim();
  const match = /^(19\d{2}|20\d{2})\s+(.+)$/.exec(clean);
  if (match) return { vintage: Number(match[1]), name: match[2].trim() };
  return { vintage: null, name: clean };
}

/** Builds a clean Aldermoor-style URL slug (e.g. "2019 Brut Rosé" -> "brut-rose-2019"). */
export function slugFromName(rawName, crmId) {
  const { vintage, name } = splitVintageName(rawName);
  const base = normalizeKey(name);
  if (base && vintage) return base + "-" + vintage;
  if (base) return base;
  return "wine-" + String(crmId);
}

function safeHttpUrl(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.href;
  } catch (e) {
    return null;
  }
}

/**
 * Extracts optional structured metadata (ABV, bottle size, drinking window, line)
 * from a CRM item description while removing bare storefront URL lines used for WebChat AI.
 * Plain freeform tasting notes pass through untouched.
 */
export function parseWineDescription(rawDescription) {
  const raw = String(rawDescription || "").replace(/\r\n/g, "\n").trim();
  if (!raw) return { notes: "", line: "", abv: "", size: "", drink: "" };

  let line = "";
  let abv = "";
  let size = "";
  let drink = "";
  const kept = [];

  for (const part of raw.split("\n")) {
    const trimmed = part.trim();
    if (!trimmed) continue;

    // Strip standalone storefront links added to CRM descriptions for WebChat replies.
    if (/^(?:direct\s+link\s*:\s*)?https?:\/\/[^\s]+$/i.test(trimmed)) continue;

    // Parse explicit "Key: value" metadata lines if staff include them.
    const lineMatch = /^(?:line|block|style)\s*:\s*(.+)$/i.exec(trimmed);
    if (lineMatch) {
      if (!line) line = lineMatch[1].trim();
      continue;
    }

    // Parse compact spec lines like "ABV: 12.0% · 750 ml · Drink now to 2032".
    if (/^(?:abv|alcohol|bottle|drink)\b/i.test(trimmed) || /\b\d{1,2}(?:\.\d)?%\s*(?:alc|abv)\b/i.test(trimmed)) {
      const abvM = /(\d{1,2}(?:\.\d)?%)/.exec(trimmed);
      const sizeM = /(\d+(?:\.\d+)?\s*(?:ml|l))\b/i.exec(trimmed);
      const drinkM = /\b(Drink\s+[^·|;]+)/i.exec(trimmed);
      if (abvM && !abv) abv = abvM[1];
      if (sizeM && !size) size = sizeM[1].replace(/\s+/g, " ");
      if (drinkM && !drink) drink = drinkM[1].trim().replace(/\.+$/, "");
      if (abvM || sizeM || drinkM) continue;
    }

    // Strip leading "Tasting notes:" prefix if present.
    kept.push(trimmed.replace(/^tasting\s+notes\s*:\s*/i, ""));
  }

  return { notes: kept.join(" ").trim(), line, abv, size, drink };
}

function extractPhotos(item, altBase) {
  const out = [];
  if (Array.isArray(item.photos) && item.photos.length) {
    for (const p of item.photos.slice(0, MAX_PHOTOS)) {
      if (!p || typeof p !== "object") continue;
      const src = safeHttpUrl(p.url);
      const large = safeHttpUrl(p.large) || src;
      if (src) out.push({ src, large, alt: altBase });
    }
  }
  if (!out.length) {
    const single = safeHttpUrl(item.photo);
    if (single) out.push({ src: single, large: single, alt: altBase });
  }
  return out;
}

function parsePrice(raw) {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n);
}

/**
 * Maps a JohnCRM WebsiteMenuFeed (version 1) into Aldermoor's { styles, wines } shape.
 * Matches bundled fallback wines by normalized name/slug so curated hero & default specs stay intact
 * while live CRM photos, prices, descriptions, categories, and soldOut flags take precedence.
 * Returns null if the feed is invalid or contains no usable items.
 */
export function mapMenuFeedToCatalogue(feed, fallbackWines = []) {
  if (!feed || typeof feed !== "object" || !Array.isArray(feed.items) || !feed.items.length) {
    return null;
  }

  const categoryById = new Map();
  const categoryOrder = [];
  if (Array.isArray(feed.categories)) {
    for (const cat of feed.categories) {
      if (!cat || cat.id == null || typeof cat.name !== "string") continue;
      const name = cat.name.trim();
      if (!name) continue;
      categoryById.set(Number(cat.id), name);
      if (!categoryOrder.includes(name)) categoryOrder.push(name);
    }
  }

  const fallbackById = new Map();
  const fallbackByName = new Map();
  for (const w of fallbackWines) {
    fallbackById.set(w.id, w);
    const full = w.vintage ? w.vintage + " " + w.name : w.name;
    fallbackByName.set(normalizeKey(full), w);
    fallbackByName.set(normalizeKey(w.name), w);
  }

  const usedIds = new Set();
  const wines = [];

  for (const item of feed.items) {
    if (!item || typeof item !== "object" || typeof item.name !== "string" || !item.name.trim()) continue;
    const rawName = item.name.trim();
    const crmId = item.id != null ? Number(item.id) : null;
    const parsedName = splitVintageName(rawName);
    const baseSlug = slugFromName(rawName, crmId ?? wines.length + 1);
    const match = fallbackById.get(baseSlug) || fallbackByName.get(normalizeKey(rawName)) || null;

    let id = match && !usedIds.has(match.id) ? match.id : baseSlug;
    if (usedIds.has(id)) {
      let suffix = 2;
      while (usedIds.has(id + "-" + suffix)) suffix += 1;
      id = id + "-" + suffix;
    }
    usedIds.add(id);

    const style = (item.categoryId != null && categoryById.get(Number(item.categoryId)))
      || (match && match.style)
      || "Cellar";

    const parsedDesc = parseWineDescription(item.description);
    const price = parsePrice(item.price);
    const displayAlt = "Aldermoor " + rawName;
    const livePhotos = extractPhotos(item, displayAlt);
    const fallbackCard = match && match.card ? match.card : null;
    const photos = livePhotos.length
      ? livePhotos
      : fallbackCard
        ? [{ src: fallbackCard.src, large: fallbackCard.src, alt: fallbackCard.alt }]
        : [];
    const card = photos.length
      ? { src: photos[0].src, large: photos[0].large, alt: photos[0].alt }
      : null;

    const notes = parsedDesc.notes || (match && match.notes) || "";
    const wine = {
      id,
      crmId: Number.isFinite(crmId) ? crmId : null,
      vintage: parsedName.vintage ?? (match ? match.vintage : null),
      name: parsedName.name || rawName,
      style,
      line: parsedDesc.line || (match && match.line) || "",
      price,
      abv: parsedDesc.abv || (match && match.abv) || "",
      size: parsedDesc.size || (match && match.size) || "",
      drink: parsedDesc.drink || (match && match.drink) || "",
      notes,
      heroNotes: (match && !parsedDesc.notes ? match.heroNotes : notes) || "",
      soldOut: Boolean(item.soldOut),
      featured: false,
      ...(match && match.hero ? { hero: match.hero } : {}),
      ...(card ? { card } : {}),
      photos,
    };
    wines.push(wine);
  }

  if (!wines.length) return null;

  // Choose up to 3 featured release cards from wines that have photography,
  // preserving bundled featured wines first when present.
  const featuredCandidates = wines.filter(w => w.card);
  const prioritized = [
    ...featuredCandidates.filter(w => fallbackById.get(w.id)?.featured),
    ...featuredCandidates.filter(w => !fallbackById.get(w.id)?.featured),
  ];
  for (const w of prioritized.slice(0, 3)) w.featured = true;

  // Preserve CRM category order; append any extra styles used by items.
  const usedStyles = new Set(wines.map(w => w.style));
  const styles = categoryOrder.filter(name => usedStyles.has(name));
  for (const w of wines) {
    if (!styles.includes(w.style)) styles.push(w.style);
  }

  return { styles, wines, currency: feed.currency || "HKD" };
}

/**
 * Resolves the live feed URL: honours ?feed=<url> on localhost / 127.0.0.1 only
 * (matching Italia's local preview convention); production always uses data-menu-feed.
 */
export function resolveFeedUrl(configuredUrl, loc) {
  const locationObj = loc || (typeof window !== "undefined" ? window.location : null);
  if (locationObj && /^(localhost|127\.0\.0\.1)$/.test(locationObj.hostname)) {
    const override = new URLSearchParams(locationObj.search || "").get("feed");
    const safeOverride = safeHttpUrl(override);
    if (safeOverride) return safeOverride;
  }
  return safeHttpUrl(configuredUrl);
}

/**
 * Starts live polling against JohnCRM's Website menu feed.
 * Safe no-op when no feed URL is configured; preserves fallback on network errors.
 */
export function startLiveCatalogue({ feedUrl, fallbackWines, onUpdate, refreshMs = REFRESH_MS }) {
  if (!feedUrl || typeof fetch !== "function") {
    return { refresh() {}, stop() {} };
  }

  let loading = false;
  let lastLoad = 0;
  let lastBody = "";
  let timer = 0;

  async function refresh() {
    if (loading) return;
    loading = true;
    lastLoad = Date.now();
    try {
      const response = await fetch(feedUrl, {
        headers: { Accept: "application/json" },
        credentials: "omit",
        cache: "no-cache",
      });
      if (!response.ok) return;
      const body = await response.text();
      if (body === lastBody) return;
      const mapped = mapMenuFeedToCatalogue(JSON.parse(body), fallbackWines);
      if (!mapped) return;
      lastBody = body;
      onUpdate(mapped);
    } catch (e) {
      /* Keep bundled fallback or last painted live catalogue on transient fetch failure. */
    } finally {
      loading = false;
    }
  }

  const onVisibility = () => {
    if (document.visibilityState === "visible" && Date.now() - lastLoad > VISIBILITY_COOLDOWN_MS) {
      refresh();
    }
  };

  document.addEventListener("visibilitychange", onVisibility);
  timer = window.setInterval(() => {
    if (document.visibilityState === "visible") refresh();
  }, refreshMs);

  refresh();

  return {
    refresh,
    stop() {
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(timer);
    },
  };
}
