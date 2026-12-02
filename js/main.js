/*
 * Page behaviour: the over-18 check, the header and mobile menu, the hero wine
 * picker and the two demo-only forms. The shop is in shop.js.
 */
import { WINES, applyLiveCatalogue, fullName, wineById } from "./wines.js";
import { formatHKD } from "./pricing.js";
import { initShop, openWine, openWineFromUrl, refreshCatalogue } from "./shop.js";
import { initScrollbars } from "./scrollbars.js";
import { resolveFeedUrl, startLiveCatalogue } from "./live-catalogue.js";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = value => String(value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const AGE_KEY = "aldermoor.age";

/* ---------- Over-18 check ---------- */

function initAgeGate(onEnter) {
  const root = document.documentElement;
  const gate = $("#age");
  const page = $("#page");
  if (!root.classList.contains("age-pending")) { gate.remove(); return false; }

  page.inert = true;
  const views = { ask: $('[data-age-view="ask"]', gate), no: $('[data-age-view="no"]', gate) };
  const show = view => {
    views.ask.hidden = view !== "ask";
    views.no.hidden = view !== "no";
    gate.setAttribute("aria-labelledby", view === "ask" ? "age-title" : "age-no-title");
    if (view === "ask") gate.setAttribute("aria-describedby", "age-text"); else gate.removeAttribute("aria-describedby");
  };

  gate.addEventListener("click", event => {
    const button = event.target.closest("[data-age]");
    if (!button) return;
    const answer = button.dataset.age;
    if (answer === "yes") {
      try { localStorage.setItem(AGE_KEY, String(Date.now())); } catch (e) { /* ask again next visit */ }
      const enter = () => {
        root.classList.remove("age-pending");
        page.inert = false;
        gate.remove();
        if (onEnter && onEnter()) return;
        const title = $("#hero-title");
        title.tabIndex = -1;
        title.focus({ preventScroll: true });
      };
      if (reduceMotion) enter();
      else { gate.classList.add("is-leaving"); setTimeout(enter, 600); }
    } else if (answer === "no") {
      show("no");
      $("#age-no-title").focus();
    } else if (answer === "back") {
      show("ask");
      $('[data-age="yes"]', gate).focus();
    }
  });

  $('[data-age="yes"]', gate).focus();
  return true;
}

/* ---------- Header: fixed bar after the hero, mobile menu ---------- */

function initHeader() {
  const bar = $("#top-bar");
  const hero = $(".hero");
  const burger = $(".burger", bar);
  const menu = $("#mobile-nav");

  const setMenu = open => {
    menu.hidden = !open;
    burger.setAttribute("aria-expanded", String(open));
    burger.textContent = open ? "Close" : "Menu";
  };
  burger.addEventListener("click", () => setMenu(menu.hidden));
  menu.addEventListener("click", event => { if (event.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !menu.hidden) { setMenu(false); burger.focus(); }
  });
  document.addEventListener("click", event => {
    if (!menu.hidden && !bar.contains(event.target)) setMenu(false);
  });

  let ticking = false;
  const update = () => {
    ticking = false;
    const fixed = window.scrollY > hero.offsetTop + hero.offsetHeight - 80;
    if (fixed !== bar.classList.contains("is-fixed")) {
      bar.classList.toggle("is-fixed", fixed);
      if (!fixed && window.matchMedia("(min-width: 861px)").matches) setMenu(false);
    }
  };
  window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  window.addEventListener("resize", update);
  update();
}

/* ---------- Hero wine picker ---------- */

function initHero() {
  const featured = WINES.filter(w => w.featured);
  const photos = $("[data-hero-photos]");
  const texts = $("[data-hero-texts]");
  const picker = $("[data-hero-picker]");
  const shop = $("[data-hero-shop]");
  const glint = $("[data-hero-glint]");

  const first = $("img", photos);
  const imgs = featured.map((w, i) => {
    if (i === 0 && first && first.getAttribute("src") === w.hero.src) return first;
    const img = new Image(1536, 1024);
    img.src = w.hero.src;
    img.alt = w.hero.alt;
    img.decoding = "async";
    photos.appendChild(img);
    return img;
  });

  texts.innerHTML = featured.map((w, i) =>
    '<div class="hero-wine" data-i="' + i + '">' +
      '<p class="eye">' + esc(w.vintage + " · " + w.line) + "</p>" +
      '<p class="hw-name">' + esc(w.name) + "</p>" +
      '<p class="hw-notes">' + esc(w.heroNotes) + "</p>" +
      '<p class="hw-price"><strong>' + formatHKD(w.price) + "</strong><span>" + esc(w.size + " · " + w.abv + " alc") + "</span></p>" +
    "</div>"
  ).join("");
  picker.innerHTML = featured.map((w, i) =>
    '<button type="button" class="pick" data-pick="' + i + '" aria-pressed="false">' +
      '<span class="pick-no">0' + (i + 1) + '</span><span class="pick-name">' + esc(w.name) + "</span>" +
    "</button>"
  ).join("");

  let current = 0;
  const pick = i => {
    current = i;
    imgs.forEach((img, n) => {
      img.classList.toggle("is-on", n === i);
      if (n !== i) img.setAttribute("aria-hidden", "true"); else img.removeAttribute("aria-hidden");
    });
    $$(".hero-wine", texts).forEach((el, n) => {
      el.classList.toggle("is-on", n === i);
      el.inert = n !== i;
      if (n !== i) el.setAttribute("aria-hidden", "true"); else el.removeAttribute("aria-hidden");
    });
    $$(".pick", picker).forEach((b, n) => b.setAttribute("aria-pressed", String(n === i)));
    shop.setAttribute("aria-label", "Shop this wine: " + fullName(featured[i]));
    // The glint sits where light catches the bottle's right shoulder in each photo.
    const [gx, gy] = featured[i].hero.glint || [];
    glint.hidden = gx === undefined;
    if (gx !== undefined) glint.style.cssText = "--gx:" + gx + "%;--gy:" + gy + "%";
  };
  picker.addEventListener("click", event => {
    const b = event.target.closest("[data-pick]");
    if (b) pick(Number(b.dataset.pick));
  });
  shop.addEventListener("click", () => openWine(featured[current].id));
  pick(0);

  return function syncHero() {
    featured.forEach((base, i) => {
      const live = wineById(base.id);
      if (!live) return;
      const box = texts.querySelector('.hero-wine[data-i="' + i + '"]');
      if (!box) return;
      const nameEl = $(".hw-name", box);
      const notesEl = $(".hw-notes", box);
      const priceEl = $(".hw-price strong", box);
      if (nameEl) nameEl.textContent = live.name;
      if (notesEl && live.heroNotes) notesEl.textContent = live.heroNotes;
      if (priceEl) priceEl.textContent = live.price != null ? formatHKD(live.price) : "Price on enquiry";
      const pickBtn = picker.querySelector('.pick[data-pick="' + i + '"] .pick-name');
      if (pickBtn) pickBtn.textContent = live.name;
    });
    const active = wineById(featured[current].id) || featured[current];
    shop.setAttribute("aria-label", "Shop this wine: " + fullName(active));
  };
}

/* ---------- Demo-only actions ---------- */

function initDemoForms() {
  // "Book a tasting" and "Join the society" point people to the John CRM chat.
  for (const button of $$("[data-chat-note]")) {
    button.addEventListener("click", () => {
      const note = document.getElementById(button.getAttribute("aria-controls"));
      note.hidden = false;
      button.setAttribute("aria-expanded", "true");
    });
  }

  const news = $("[data-newsletter]");
  news.addEventListener("submit", event => {
    event.preventDefault();
    const input = news.elements.email;
    const msg = $("#news-msg");
    if (!input.value.trim() || !input.validity.valid) {
      input.setAttribute("aria-invalid", "true");
      msg.textContent = "Enter a valid email address.";
      input.focus();
      return;
    }
    input.removeAttribute("aria-invalid");
    news.reset();
    msg.textContent = "Thanks. This is a demo, so nothing was sent.";
  });
}

const agePending = initAgeGate(() => openWineFromUrl());
initHeader();
const syncHero = initHero();
initShop();
initDemoForms();
initScrollbars();
if (!agePending) openWineFromUrl();

const feedUrl = resolveFeedUrl($("#main")?.dataset.menuFeed);
if (feedUrl) {
  startLiveCatalogue({
    feedUrl,
    fallbackWines: WINES,
    onUpdate(catalogue) {
      if (!applyLiveCatalogue(catalogue)) return;
      syncHero();
      refreshCatalogue();
    },
  });
}
