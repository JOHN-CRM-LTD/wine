# Wine

Static Aldermoor Estate wine shop demo at https://wine.johncrm.com/.
The estate, its wines, prices and contact details come from the supplied
"Noir and Gilt" design and are demo content. The page keeps `noindex, follow`.

The shop is a **demo store**:
- People can browse the wines, fill a cart, choose Hong Kong delivery and place an order.
- No payment is taken.
- Nothing typed at checkout is stored or sent anywhere. Only the cart is kept, in the visitor's own browser.

## Files

- `index.html`: the page. It holds:
  - the over-18 check;
  - the hero;
  - the release cards;
  - the full cellar list;
  - estate, cellar door, wine club and footer;
  - the dialogs for wine detail, cart and checkout.
- `css/style.css`: the design's colours, type and layout, local font declarations and all motion. Motion runs only under `prefers-reduced-motion: no-preference`.
- `js/wines.js`: the bundled fallback catalogue, active live catalogue store (`getWines()`, `getStyles()`, `applyLiveCatalogue()`), and `?wine=<id>` URL query resolver (`wineIdFromSearch`).
- `js/live-catalogue.js`: optional live catalogue sync from JohnCRM (`Custom → Menu items` + `Custom → Website menu`), mirroring Italia's feed poller (ETag `no-cache` on load, tab return, and every 60 seconds, with `?feed=<url>` override on localhost / `127.0.0.1`).
- `js/pricing.js`: money, delivery and phone rules, with no DOM.
- `js/shop.js`: the cart, release cards, full cellar, multi-photo wine detail dialog (including `?wine=<id>` deep-linking, sold-out states, and live refresh), cart drawer and three-step checkout.
- `js/district-picker.js`: custom listbox presentation layered over the checkout district `<select>`.
- `js/scrollbars.js`: custom auto-hiding rectangular overlay scrollbars for the page and modal scrollports.
- `js/main.js`: the over-18 check (preserving `?wine=<id>` deep links until the visitor confirms 18+), the header and mobile menu, the hero wine picker (with live price/note sync), live catalogue startup, and the two demo-only forms. The soft glint on each hero bottle's shoulder is placed by `hero.glint` in `js/wines.js` and drawn in CSS (`.hph-glint`).
- `tests/pricing.test.mjs`, `tests/live-catalogue.test.mjs` and `tests/scrollbars.test.mjs`: tests for delivery rules, totals, phone numbers, catalogue, deep-linking, live JohnCRM feed mapping and scrollbars. No dependencies.
- `images/`: the supplied photographs, plus `age-gate.webp`, the backdrop of the over-18 check.
- `fonts/`: Cormorant Garamond and Jost, latin woff2 from Fontsource 5.3.0 (SIL Open Font License).

## Shop rules (demo)

Prices are whole Hong Kong dollars. Delivery is to Hong Kong's 18 districts only:

| Option | Price | Rule |
| --- | --- | --- |
| Reserve & collect at shop (Thu–Mon, 11am–5pm) | Free | Ready within 2 hours; photo ID confirming 18+ required |
| Standard, 2 to 3 working days | HK$80 | Free from six bottles |
| Express, next working day | HK$160 | Not offered to the Islands district |
| Islands district surcharge | +HK$100 | Added to any delivery there |

Other rules:
- At most 24 bottles of each wine per order.
- Delivery checkout needs a name, an email, an 8-digit Hong Kong phone, the flat/floor/building and a district; shop collection needs a name, an email, an 8-digit Hong Kong phone, and an optional preferred collection time.
- The buyer must tick "I confirm I am 18 or over" before placing the order or reservation.

**Over-18 check.** A visitor's "yes" is remembered for 30 days in their browser. "No" is never stored. If storage is blocked, the question is asked on every visit.

**Liquor notice.** The footer and the over-18 check carry the Hong Kong notice in English and Chinese.

## Local preview

From this directory, run:

```sh
python -m http.server 5099 --bind 127.0.0.1
```

Open http://127.0.0.1:5099/. Nothing needs installing and there is no build.

To see the over-18 check again, clear the site's storage in the browser.

## Checks before publishing

```sh
node --check js/main.js
node --check js/shop.js
node --check js/pricing.js
node --check js/wines.js
node --check js/scrollbars.js
node --check js/district-picker.js
node --test "tests/*.test.mjs"
```

Then preview desktop, tablet and mobile widths and walk through these:
- the over-18 check: Yes, No, then Back;
- adding wines from a card, from the cellar list and from the detail dialog;
- the cart stepper and Remove;
- a checkout to an Islands address and one to another district.

## Publishing

Cloudflare Pages serves the demo at https://wine.johncrm.com/. The
`wine-johncrm` project automatically deploys each push to `main` in
`JOHN-CRM-LTD/wine`. The build runs the shop tests and copies `index.html`,
`css/`, `fonts/`, `images/` and `js/` into the published `dist/` directory.
If you add a new top-level page or asset directory, include it in the Pages build command.

Cloudflare manages HTTPS and the `wine` CNAME pointing to
`wine-johncrm.pages.dev`. GitHub Pages also publishes the original demo at
https://john-crm-ltd.github.io/wine/.

## JohnCRM website chat

The page loads the official JohnCRM widget from `https://app.johncrm.com/widget/chat.js`, asynchronously, at the end of `index.html`.

Its public site key belongs to the **Wine Demo** workspace (`ORG-ZG7XRG0V`, Demo plan, Hong Kong time) in production JohnCRM:
- The chat title is Aldermoor, with the dark theme, gold brand colour `#c9a45c`, and a custom Aldermoor Estate greeting message.
- WebChat is enabled.
- Workspace-level automatic AI replies (`AI replies` in Global Admin) are **enabled** on `ORG-ZG7XRG0V`, answering visitors with the configured Writing Style, live `Menu items` (`get_menu` + inline bottle photos via `menu-photo:<ID>`), and Knowledge Base.
- AI Behaviour Writing Style is tailored for Aldermoor Estate (Hong Kong English, HK$ pricing, Reserve & Collect at shop, Hong Kong delivery, live `get_menu` details, inline bottle photos, and direct `https://wine.johncrm.com/?wine=<id>` links).
- Knowledge Base (`Everyone`) holds 8 indexed items (34 chunks): 7 structured notes covering direct wine links, tasting notes for all 8 wines, food pairings & gift recommendations, Reserve & Collect + Hong Kong delivery rules, cellar door tastings, The Alder Society wine club, and the estate story, plus a weekly website scrape of `https://wine.johncrm.com/`.
- **Live wine photos & details from JohnCRM (Italia pattern)**: `Custom → Menu items` and `Custom → Website menu` are enabled on `ORG-ZG7XRG0V` and wired into `<main id="main" data-menu-feed="https://app.johncrm.com/api/public/menus/wm_538d447c190bd59b1b3d9200">` in `index.html`. Staff uploads (up to 5 photos per wine), new wines, prices, descriptions, categories, and sold-out flags update `https://wine.johncrm.com/` live without redeploying and immediately appear in WebChat replies with inline photos and direct `?wine=<id>` links. To test an alternate feed locally, open `http://127.0.0.1:5099/?feed=<feed-url>` (`?feed` is honoured on `localhost` / `127.0.0.1` only).
- Clickable quick-reply starter pills beneath the greeting require a Global Admin to enable `Custom → Webchat Bubbles` on `ORG-ZG7XRG0V`.

Manage the widget under Wine Demo → Configurations → WebChat at https://app.johncrm.com/. Staff answer visitor conversations under WebChat.

The site key is public configuration, not a login credential. If it is rotated in JohnCRM, replace the snippet in `index.html` and publish again.

"Book a tasting" and "Join the society" point visitors to this chat. The widget has no JavaScript API, so the page cannot open it or pass it the cart.
