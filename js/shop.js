/*
 * The shop: release cards, the full cellar list, the wine detail dialog, the cart
 * drawer and the three-step checkout. Only the cart is saved (localStorage);
 * what people type at checkout is never stored or sent. Demo store: nothing is charged.
 */
import { STYLES, WINES, fullName, wineById, wineIdFromSearch } from "./wines.js";
import { initDistrictPicker } from "./district-picker.js";
import {
  DISTRICTS, MAX_PER_WINE, REGIONS, bottleCount, bottlesToFreeDelivery, clampQty, districtById,
  formatHKD, formatHKPhone, hkPhone, orderTotal, shippingOptions, subtotal
} from "./pricing.js";

const CART_KEY = "aldermoor.cart.v1";
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = value => String(value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
const spec = w => [w.abv + " alc", w.size, w.drink].join(" · ");

/* ---------- Cart state ---------- */

let cart = loadCart();

function loadCart() {
  const map = new Map();
  try {
    const raw = JSON.parse(localStorage.getItem(CART_KEY) || "null");
    if (raw && Array.isArray(raw.lines)) {
      for (const line of raw.lines) {
        if (!line || !wineById(line.id)) continue; // a wine that is no longer listed is dropped
        const qty = clampQty((map.get(line.id) || 0) + clampQty(line.qty));
        if (qty > 0) map.set(line.id, qty);
      }
    }
  } catch (e) { /* storage blocked or unreadable: start empty */ }
  return map;
}

function saveCart() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify({ lines: Array.from(cart, ([id, qty]) => ({ id, qty })) }));
  } catch (e) { /* the cart still works for this visit */ }
}

function cartLines() {
  return Array.from(cart, ([id, qty]) => {
    const wine = wineById(id);
    return { id, qty, wine, price: wine.price };
  });
}

/** Adds bottles, capped at MAX_PER_WINE. Returns how many were actually added. */
function addToCart(id, qty) {
  if (!wineById(id)) return 0;
  const before = cart.get(id) || 0;
  const after = clampQty(before + qty);
  if (after > 0) cart.set(id, after);
  saveCart();
  renderCart();
  return after - before;
}

function setQty(id, qty) {
  const n = clampQty(qty);
  if (n > 0) cart.set(id, n); else cart.delete(id);
  saveCart();
  renderCart();
}

/* ---------- Shared pieces ---------- */

function stepperHTML(qty, name, key, min) {
  return '<div class="qty" data-qty data-min="' + min + '">' +
    '<button type="button" data-delta="-1" data-fk="' + esc(key) + ':-1" aria-label="One fewer, ' + esc(name) + '"' + (qty <= min ? " disabled" : "") + '>−</button>' +
    '<output aria-live="polite" aria-label="Bottles of ' + esc(name) + '">' + qty + "</output>" +
    '<button type="button" data-delta="1" data-fk="' + esc(key) + ':1" aria-label="One more, ' + esc(name) + '"' + (qty >= MAX_PER_WINE ? " disabled" : "") + ">+</button>" +
    "</div>";
}

/** For steppers that only choose how many to add (cellar rows, detail dialog). */
function bumpLocalStepper(stepper, delta) {
  const out = $("output", stepper);
  const min = Number(stepper.dataset.min) || 1;
  const qty = Math.max(min, clampQty(Number(out.textContent) + delta));
  out.textContent = String(qty);
  $('[data-delta="-1"]', stepper).disabled = qty <= min;
  $('[data-delta="1"]', stepper).disabled = qty >= MAX_PER_WINE;
}

function openDialog(dialog, focusTarget) {
  hideToast(true);
  dialog.showModal();
  if (focusTarget) focusTarget.focus();
}

/*
 * Closing a modal dialog returns focus to whatever opened it. When that control has
 * gone (a closed dialog, the hidden toast), fall back to the header's cart button.
 */
function afterDialogClose() {
  setTimeout(() => {
    if (document.querySelector("dialog[open]")) return;
    const active = document.activeElement;
    if (!active || active === document.body || active.closest("[hidden], dialog:not([open])")) {
      $(".cart-link").focus({ preventScroll: true });
    }
  }, 0);
}

let toastTimer = 0;

function showToast(text) {
  const toast = $("[data-toast]");
  $("[data-toast-text]", toast).textContent = text;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => hideToast(false), 6000);
}

/** Hides the toast; on the timer it waits while keyboard focus is on its button. */
function hideToast(force) {
  clearTimeout(toastTimer);
  const toast = $("[data-toast]");
  if (!force && toast.contains(document.activeElement)) {
    toastTimer = setTimeout(() => hideToast(false), 3000);
    return;
  }
  toast.hidden = true;
}

function add(id, qty) {
  const wine = wineById(id);
  const added = addToCart(id, qty);
  if (added > 0) showToast("Added " + plural(added, "bottle", "bottles") + " of " + fullName(wine) + ".");
  else showToast("You have the most we can send of " + fullName(wine) + ": " + MAX_PER_WINE + " bottles.");
}

/* ---------- Release cards and the full cellar ---------- */

function renderFeatured() {
  const host = $("[data-featured]");
  host.innerHTML = WINES.filter(w => w.featured).map(w =>
    '<article class="card rv" data-card="' + w.id + '">' +
      '<button type="button" class="zoom card-photo" data-open-wine="' + w.id + '" aria-label="View ' + esc(fullName(w)) + '">' +
        '<img src="' + esc(w.card.src) + '" width="1024" height="1280" loading="lazy" decoding="async" alt="' + esc(w.card.alt) + '">' +
      "</button>" +
      '<div class="card-head"><h3><button type="button" class="link-btn" data-open-wine="' + w.id + '">' + esc(fullName(w)) + '</button></h3><span class="price">' + formatHKD(w.price) + "</span></div>" +
      '<p class="card-line">' + esc(w.line) + "</p>" +
      '<p class="card-notes">' + esc(w.notes) + "</p>" +
      '<p class="card-spec">' + esc(spec(w)) + "</p>" +
      '<button type="button" class="gbtn" data-add="' + w.id + '" aria-label="Add ' + esc(fullName(w)) + ' to cart">Add to cart</button>' +
    "</article>"
  ).join("");
}

function renderCellar() {
  const host = $("[data-cellar]");
  host.innerHTML = STYLES.map(style => {
    const wines = WINES.filter(w => w.style === style);
    if (!wines.length) return "";
    return '<div class="cellar-group rv">' +
      '<h3 class="group-title">' + esc(style) + " <span>" + plural(wines.length, "wine", "wines") + "</span></h3>" +
      wines.map(w =>
        '<div class="cellar-row" data-row="' + w.id + '">' +
          '<div class="row-info">' +
            '<p class="row-title"><button type="button" class="link-btn" data-open-wine="' + w.id + '">' + esc(fullName(w)) + "</button></p>" +
            '<p class="row-line">' + esc(w.line) + "</p>" +
            '<p class="row-spec">' + esc(spec(w)) + "</p>" +
          "</div>" +
          '<span class="price">' + formatHKD(w.price) + "</span>" +
          stepperHTML(1, fullName(w), "row-" + w.id, 1) +
          '<button type="button" class="gbtn" data-add="' + w.id + '" data-add-qty aria-label="Add ' + esc(fullName(w)) + ' to cart">Add</button>' +
        "</div>"
      ).join("") +
    "</div>";
  }).join("");
}

/* ---------- Wine detail dialog ---------- */

let openWineId = null;

function syncWineUrl(id) {
  try {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("wine", id);
    else url.searchParams.delete("wine");
    const next = url.pathname + url.search + url.hash;
    const current = window.location.pathname + window.location.search + window.location.hash;
    if (next !== current) history.replaceState(null, "", next);
  } catch (e) { /* restricted history (e.g. opaque origin) */ }
}

export function openWine(id, options = {}) {
  const wine = wineById(id);
  if (!wine) return false;
  const dialog = $("#wine-dialog");
  const media = wine.card
    ? '<img src="' + esc(wine.card.src) + '" width="1024" height="1280" alt="' + esc(wine.card.alt) + '">'
    : '<div class="wd-vintage" aria-hidden="true"><strong>' + wine.vintage + "</strong><span>" + esc(wine.name) + "</span></div>";
  const drink = wine.drink.replace(/^Drink /, "");
  $("[data-wine-detail]", dialog).innerHTML =
    '<div class="wd-media">' + media + "</div>" +
    '<div class="wd-body">' +
      '<div class="dlg-head"><p class="eye">' + esc(wine.style + " · " + wine.line) + '</p><button type="button" class="dlg-close" data-close>Close</button></div>' +
      '<h2 id="wd-title" tabindex="-1">' + esc(fullName(wine)) + "</h2>" +
      '<p class="wd-price">' + formatHKD(wine.price) + "</p>" +
      '<p class="wd-notes">' + esc(wine.notes) + "</p>" +
      '<dl class="wd-specs">' +
        "<dt>Style</dt><dd>" + esc(wine.style) + "</dd>" +
        "<dt>Alcohol</dt><dd>" + esc(wine.abv) + "</dd>" +
        "<dt>Bottle</dt><dd>" + esc(wine.size) + "</dd>" +
        "<dt>Drink</dt><dd>" + esc(drink.charAt(0).toUpperCase() + drink.slice(1)) + "</dd>" +
      "</dl>" +
      '<div class="wd-buy">' + stepperHTML(1, fullName(wine), "detail", 1) +
        '<button type="button" class="gbtn gbtn-solid" data-add="' + wine.id + '" data-add-qty data-add-close>Add to cart</button>' +
      "</div>" +
    "</div>";
  openWineId = wine.id;
  if (options.syncUrl !== false) syncWineUrl(wine.id);
  openDialog(dialog, $("#wd-title", dialog));
  return true;
}

export function openWineFromUrl() {
  const id = wineIdFromSearch(window.location.search);
  if (!id) return false;
  const target = $('[data-card="' + id + '"]') || $('[data-row="' + id + '"]');
  if (target) target.scrollIntoView({ behavior: "instant", block: "center" });
  return openWine(id, { syncUrl: false });
}

/* ---------- Cart drawer ---------- */

function renderCart() {
  const lines = cartLines();
  const bottles = bottleCount(lines);
  for (const el of $$("[data-cart-count]")) el.textContent = String(bottles);

  const drawer = $("#cart");
  const host = $("[data-cart-lines]", drawer);
  const focusKey = host.contains(document.activeElement) ? document.activeElement.dataset.fk : null;

  if (!lines.length) {
    host.innerHTML = '<div class="cart-empty"><p>Your cart is empty.</p><button type="button" class="gbtn" data-browse>Browse the wines</button></div>';
  } else {
    host.innerHTML = lines.map(l =>
      '<div class="cart-line" data-line="' + l.id + '">' +
        '<div><p class="cl-name">' + esc(fullName(l.wine)) + '</p><p class="cl-each">' + formatHKD(l.price) + " each</p></div>" +
        '<p class="cl-total">' + formatHKD(l.price * l.qty) + "</p>" +
        '<div class="cl-controls">' + stepperHTML(l.qty, fullName(l.wine), "cart-" + l.id, 1) +
          '<button type="button" class="cl-remove" data-remove="' + l.id + '" data-fk="remove-' + l.id + '" aria-label="Remove ' + esc(fullName(l.wine)) + '">Remove</button>' +
        "</div>" +
      "</div>"
    ).join("");
  }

  $("[data-cart-foot]", drawer).hidden = !lines.length;
  $("[data-cart-subtotal]", drawer).textContent = formatHKD(subtotal(lines));
  const toFree = bottlesToFreeDelivery(bottles);
  $("[data-cart-progress]", drawer).textContent = toFree > 0
    ? "Add " + plural(toFree, "more bottle", "more bottles") + " for free standard delivery."
    : "Free standard delivery applies to this order.";

  // Keep keyboard focus on the same control after a re-render.
  if (focusKey !== null && focusKey !== undefined) {
    const same = host.querySelector('[data-fk="' + CSS.escape(focusKey) + '"]');
    if (same && !same.disabled) same.focus();
    else {
      const line = same && same.closest(".cart-line");
      const fallback = (line && $(".cl-remove", line)) || $("[data-fk]", host) || $("[data-browse]", host) || $(".dlg-close", drawer);
      fallback.focus();
    }
  }
}

function openCart() {
  const drawer = $("#cart");
  if (drawer.open) return;
  for (const d of $$("dialog[open]")) d.close();
  renderCart();
  openDialog(drawer, $(".dlg-close", drawer));
}

/* ---------- Checkout ---------- */

const form = () => $("#co-form");
const checkout = { step: 1, shipId: "standard" };

const FIELD_MESSAGES = {
  name: "Enter your name.",
  email: "Enter a valid email address.",
  phone: "Enter an 8-digit Hong Kong phone number.",
  address1: "Enter your flat, floor and building.",
  district: "Choose a district.",
  age: "Please confirm you are 18 or over."
};

function fillDistricts() {
  const select = $("[data-districts]");
  select.insertAdjacentHTML("beforeend", REGIONS.map(region =>
    '<optgroup label="' + esc(region) + '">' +
      DISTRICTS.filter(d => d.region === region).map(d => '<option value="' + d.id + '">' + esc(d.name) + "</option>").join("") +
    "</optgroup>"
  ).join(""));
  initDistrictPicker(select);
}

function fieldControl(input) {
  return input.name === "district" && input.hidden ? $("#district-trigger") : input;
}

function setError(field, message) {
  const input = form().elements[field];
  const err = document.getElementById(input.id + "-err");
  const control = fieldControl(input);
  if (message) control.setAttribute("aria-invalid", "true"); else control.removeAttribute("aria-invalid");
  if (err) err.textContent = message || "";
}

function details() {
  const f = form().elements;
  return {
    name: f.name.value.trim(),
    email: f.email.value.trim(),
    phone: hkPhone(f.phone.value),
    address1: f.address1.value.trim(),
    address2: f.address2.value.trim(),
    district: districtById(f.district.value)
  };
}

function validateDetails() {
  const f = form().elements;
  const d = details();
  const bad = {
    name: !d.name,
    email: !d.email || !f.email.validity.valid,
    phone: !d.phone,
    address1: !d.address1,
    district: !d.district
  };
  let first = null;
  for (const key of Object.keys(bad)) {
    setError(key, bad[key] ? FIELD_MESSAGES[key] : "");
    if (bad[key] && !first) first = f[key];
  }
  if (first) fieldControl(first).focus();
  return !first;
}

const STEP_TITLES = { 1: "Your details", 2: "Delivery", 3: "Review your order" };

function goStep(step) {
  checkout.step = step;
  const dialog = $("#checkout");
  for (const panel of $$(".co-step", dialog)) panel.hidden = panel.dataset.step !== String(step);
  const done = step === "done";
  $("[data-co-steps]", dialog).hidden = done;
  for (const dot of $$("[data-step-dot]", dialog)) {
    const n = Number(dot.dataset.stepDot);
    dot.classList.toggle("is-current", n === step);
    dot.classList.toggle("is-done", !done && n < step);
    if (n === step) dot.setAttribute("aria-current", "step"); else dot.removeAttribute("aria-current");
  }
  if (!done) {
    $("[data-co-step-label]", dialog).textContent = "Step " + step + " of 3";
    $("#co-title", dialog).textContent = STEP_TITLES[step];
  }
  if (step === 2) renderShipping();
  if (step === 3) renderReview();
  if (dialog.open) $("#co-title", dialog).focus();
}

function currentShipping() {
  const d = details();
  const options = d.district ? shippingOptions(d.district.id, bottleCount(cartLines())) : [];
  if (!options.some(o => o.id === checkout.shipId)) checkout.shipId = options.length ? options[0].id : "standard";
  return { district: d.district, options, chosen: options.find(o => o.id === checkout.shipId) || null };
}

function feeText(amount) {
  return amount === 0 ? "Free" : formatHKD(amount);
}

function renderShipping() {
  const { district, options } = currentShipping();
  const bottles = bottleCount(cartLines());
  $("[data-ship-legend]").textContent = "Delivery to " + district.name;
  $("[data-ship-options]").innerHTML = options.map(o =>
    '<label class="ship-opt">' +
      '<input type="radio" name="ship" value="' + o.id + '"' + (o.id === checkout.shipId ? " checked" : "") + ">" +
      '<span class="so-name">' + esc(o.name) + "</span>" +
      '<span class="so-eta">' + esc(o.eta) + (o.surcharge ? " · includes " + formatHKD(o.surcharge) + " islands surcharge" : "") + "</span>" +
      '<span class="so-fee">' + feeText(o.fee) + "</span>" +
    "</label>"
  ).join("");
  const notes = [];
  const toFree = bottlesToFreeDelivery(bottles);
  notes.push(toFree > 0 ? "Add " + plural(toFree, "more bottle", "more bottles") + " for free standard delivery." : "Free standard delivery applies to this order.");
  if (district.islands) notes.push("Deliveries to the Islands district carry a " + formatHKD(options[0].surcharge) + " surcharge. Express is not available there.");
  $("[data-ship-note]").textContent = notes.join(" ");
}

function reviewHTML(snapshot) {
  const { lines, delivery, sub, total, to } = snapshot;
  return '<h3>Your order</h3>' +
    '<ul class="review-lines">' + lines.map(l =>
      "<li><span>" + l.qty + " × " + esc(l.name) + "</span><span>" + formatHKD(l.price * l.qty) + "</span></li>"
    ).join("") + "</ul>" +
    '<ul class="review-sums">' +
      "<li><span>Subtotal</span><span>" + formatHKD(sub) + "</span></li>" +
      "<li><span>" + esc(delivery.name) + "</span><span>" + feeText(delivery.base) + "</span></li>" +
      (delivery.surcharge ? "<li><span>Islands surcharge</span><span>" + formatHKD(delivery.surcharge) + "</span></li>" : "") +
      '<li class="total"><span>Total</span><span>' + formatHKD(total) + "</span></li>" +
    "</ul>" +
    '<p class="review-to"><strong>Deliver to</strong>' +
      esc(to.name) + "<br>" + esc(to.address1) + "<br>" + (to.address2 ? esc(to.address2) + "<br>" : "") +
      esc(to.district.name) + ", " + esc(to.district.region) + "<br>" +
      esc(formatHKPhone(to.phone)) + " · " + esc(to.email) +
      "<br>" + esc(delivery.name) + ", " + esc(delivery.eta.toLowerCase()) +
    "</p>";
}

function snapshotOrder() {
  const lines = cartLines().map(l => ({ name: fullName(l.wine), qty: l.qty, price: l.price }));
  const sub = subtotal(lines);
  const { chosen } = currentShipping();
  return { lines, sub, delivery: chosen, total: orderTotal(sub, chosen), to: details() };
}

function renderReview() {
  $("[data-review]").innerHTML = reviewHTML(snapshotOrder());
}

function orderNumber() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 symbols, so each byte maps evenly
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return "ALD-" + Array.from(bytes, b => alphabet[b % alphabet.length]).join("");
}

function placeOrder() {
  const f = form().elements;
  if (!f.age.checked) {
    setError("age", FIELD_MESSAGES.age);
    f.age.focus();
    return;
  }
  setError("age", "");
  const order = snapshotOrder();
  const number = orderNumber();
  const first = order.to.name.split(/\s+/)[0];
  const dialog = $("#checkout");
  $("[data-co-step-label]", dialog).textContent = "Order placed";
  $("#co-title", dialog).textContent = "Thank you, " + first + ".";
  $("[data-confirmation]", dialog).innerHTML =
    '<div class="confirm">' +
      '<p class="confirm-no">Order <strong>' + number + "</strong>. This is a demo, so nothing will be charged or shipped.</p>" +
      '<div class="review">' + reviewHTML(order) + "</div>" +
    "</div>";
  cart.clear();
  saveCart();
  renderCart();
  form().reset();
  checkout.shipId = "standard";
  goStep("done");
}

function openCheckout() {
  if (!cart.size) return;
  for (const d of $$("dialog[open]")) d.close();
  const dialog = $("#checkout");
  goStep(1);
  openDialog(dialog, form().elements.name);
}

function onCheckoutSubmit(event) {
  event.preventDefault();
  if (checkout.step !== "done" && !cart.size) { $("#checkout").close(); return; } // emptied in another tab
  if (checkout.step === 1) { if (validateDetails()) goStep(2); }
  else if (checkout.step === 2) { if (currentShipping().chosen) goStep(3); }
  else if (checkout.step === 3) placeOrder();
}

/* ---------- Wiring ---------- */

export function initShop() {
  renderFeatured();
  renderCellar();
  fillDistricts();
  renderCart();

  document.addEventListener("click", event => {
    const t = event.target;
    const openWineBtn = t.closest("[data-open-wine]");
    if (openWineBtn) { openWine(openWineBtn.dataset.openWine); return; }

    const addBtn = t.closest("[data-add]");
    if (addBtn) {
      const scope = addBtn.closest(".cellar-row, .wd-buy");
      const qty = addBtn.hasAttribute("data-add-qty") && scope ? Number($("output", scope).textContent) : 1;
      if (addBtn.hasAttribute("data-add-close")) $("#wine-dialog").close();
      add(addBtn.dataset.add, qty);
      if (scope && scope.classList.contains("cellar-row")) {
        const stepper = $("[data-qty]", scope);
        bumpLocalStepper(stepper, -MAX_PER_WINE); // back to one bottle
      }
      return;
    }

    const stepBtn = t.closest("[data-delta]");
    if (stepBtn) {
      const delta = Number(stepBtn.dataset.delta);
      const line = stepBtn.closest("[data-line]");
      if (line) setQty(line.dataset.line, (cart.get(line.dataset.line) || 0) + delta);
      else bumpLocalStepper(stepBtn.closest("[data-qty]"), delta);
      return;
    }

    const remove = t.closest("[data-remove]");
    if (remove) { setQty(remove.dataset.remove, 0); return; }

    if (t.closest("[data-open-cart]")) { openCart(); return; }
    if (t.closest("[data-start-checkout]")) { openCheckout(); return; }
    if (t.closest("[data-browse]")) {
      $("#cart").close();
      document.getElementById("wines").scrollIntoView();
      return;
    }

    const close = t.closest("[data-close]");
    if (close) { close.closest("dialog").close(); return; }
  });

  // A click on the dimmed backdrop closes the detail dialog and the cart (not checkout).
  for (const id of ["wine-dialog", "cart"]) {
    const dialog = document.getElementById(id);
    dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
  }
  $("#wine-dialog").addEventListener("close", () => {
    if (openWineId) {
      openWineId = null;
      syncWineUrl(null);
    }
  });
  for (const dialog of $$("dialog.dlg")) dialog.addEventListener("close", afterDialogClose);

  window.addEventListener("popstate", () => {
    if (document.documentElement.classList.contains("age-pending")) return;
    const id = wineIdFromSearch(window.location.search);
    const dialog = $("#wine-dialog");
    if (id) openWine(id, { syncUrl: false });
    else if (dialog.open) dialog.close();
  });

  const f = form();
  f.addEventListener("submit", onCheckoutSubmit);
  f.addEventListener("input", event => { if (event.target.name && FIELD_MESSAGES[event.target.name]) setError(event.target.name, ""); });
  f.addEventListener("change", event => {
    if (event.target.name === "ship") checkout.shipId = event.target.value;
    if (event.target.name === "age") setError("age", "");
  });
  for (const back of $$("[data-co-back]", f)) back.addEventListener("click", () => goStep(checkout.step - 1));

  // Another tab changed the cart.
  window.addEventListener("storage", event => {
    if (event.key !== CART_KEY) return;
    cart = loadCart();
    renderCart();
  });
}
