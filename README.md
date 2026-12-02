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
- `js/wines.js`: the catalogue and `?wine=<id>` URL query resolver (`wineIdFromSearch`). It is the one place to add a wine, change a price or retire a wine. A retired wine is dropped from carts on their next visit.
- `js/pricing.js`: money, delivery and phone rules, with no DOM.
- `js/shop.js`: the cart, wine detail (including `?wine=<id>` deep-linking and URL sync), cart drawer and three-step checkout.
- `js/district-picker.js`: custom listbox presentation layered over the checkout district `<select>`.
- `js/scrollbars.js`: custom auto-hiding rectangular overlay scrollbars for the page and modal scrollports.
- `js/main.js`: the over-18 check (preserving `?wine=<id>` deep links until the visitor confirms 18+), the header and mobile menu, the hero wine picker and the two demo-only forms. The soft glint on each hero bottle's shoulder is placed by `hero.glint` in `js/wines.js` and drawn in CSS (`.hph-glint`).
- `tests/pricing.test.mjs`: tests for the delivery rules, totals, phone numbers and catalogue. No dependencies.
- `tests/scrollbars.test.mjs`: tests for custom scrollbar thumb geometry and overscroll clamping. No dependencies.
- `images/`: the supplied photographs, plus `age-gate.webp`, the backdrop of the over-18 check.
- `fonts/`: Cormorant Garamond and Jost, latin woff2 from Fontsource 5.3.0 (SIL Open Font License).

## Shop rules (demo)

Prices are whole Hong Kong dollars. Delivery is to Hong Kong's 18 districts only:

| Option | Price | Rule |
| --- | --- | --- |
| Standard, 2 to 3 working days | HK$80 | Free from six bottles |
| Express, next working day | HK$160 | Not offered to the Islands district |
| Islands district surcharge | +HK$100 | Added to any delivery there |

Other rules:
- At most 24 bottles of each wine per order.
- Checkout needs a name, an email, an 8-digit Hong Kong phone, the flat/floor/building and a district.
- The buyer must tick "I confirm I am 18 or over" before placing the order.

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
- Workspace-level automatic AI replies (`AI replies` in Global Admin) are currently **off** on `ORG-ZG7XRG0V` — once a Global Admin enables them, the AI will answer visitors using the configured Writing Style and Knowledge Base.
- AI Behaviour Writing Style is tailored for Aldermoor Estate (Hong Kong English, HK$ pricing, direct `https://wine.johncrm.com/?wine=<id>` links).
- Knowledge Base (`Everyone`) holds 6 structured notes covering direct wine links, tasting notes for all 8 wines, Hong Kong delivery rules, cellar door tastings, The Alder Society wine club, and the estate story.
- Inline bottle photos in AI replies and clickable quick-reply starter pills require a Global Admin to enable `Custom → Menu items` (or `Retail / Shop Inventory`) and `Custom → Webchat Bubbles` on `ORG-ZG7XRG0V`.

Manage the widget under Wine Demo → Configurations → WebChat at https://app.johncrm.com/. Staff answer visitor conversations under WebChat.

The site key is public configuration, not a login credential. If it is rotated in JohnCRM, replace the snippet in `index.html` and publish again.

"Book a tasting" and "Join the society" point visitors to this chat. The widget has no JavaScript API, so the page cannot open it or pass it the cart.
