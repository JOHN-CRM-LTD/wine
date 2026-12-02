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
- `js/wines.js`: the catalogue. It is the one place to add a wine, change a price or retire a wine. A retired wine is dropped from carts on their next visit.
- `js/pricing.js`: money, delivery and phone rules, with no DOM.
- `js/shop.js`: the cart, wine detail, cart drawer and three-step checkout.
- `js/main.js`: the over-18 check, the header and mobile menu, the hero wine picker and the two demo-only forms. The soft glint on each hero bottle's shoulder is placed by `hero.glint` in `js/wines.js` and drawn in CSS (`.hph-glint`).
- `tests/pricing.test.mjs`: tests for the delivery rules, totals, phone numbers and catalogue. No dependencies.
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
node --test "tests/*.test.mjs"
```

Then preview desktop, tablet and mobile widths and walk through these:
- the over-18 check: Yes, No, then Back;
- adding wines from a card, from the cellar list and from the detail dialog;
- the cart stepper and Remove;
- a checkout to an Islands address and one to another district.

## Publishing

GitHub Pages publishes the root of `main` in `JOHN-CRM-LTD/wine`.
Review changes, stage the intended paths, commit and push `main`.

Keep these files at the root:
- `.nojekyll`, so the files are served unchanged;
- `CNAME`, containing `wine.johncrm.com`.

HTTPS is enforced in the Pages settings.

DNS is a DNS-only Cloudflare CNAME, `wine` → `john-crm-ltd.github.io`. Website updates need no DNS change.

**Temporary, since 2 December 2026.** The Cloudflare record has not been added yet, so the custom domain is off and the site is served at https://john-crm-ltd.github.io/wine/.

When the record exists, switch back:
1. Add a root `CNAME` file containing `wine.johncrm.com`, then commit and push it.
2. Set the custom domain in the Pages settings (`PUT /repos/JOHN-CRM-LTD/wine/pages {"cname":"wine.johncrm.com"}`).
3. Once GitHub has issued the certificate, enforce HTTPS.

The GitHub address then redirects to wine.johncrm.com.

## JohnCRM website chat

The page loads the official JohnCRM widget from `https://app.johncrm.com/widget/chat.js`, asynchronously, at the end of `index.html`.

Its public site key belongs to the **Wine Demo** workspace (`ORG-ZG7XRG0V`, Demo plan, Hong Kong time) in production JohnCRM:
- The chat title is Aldermoor, with the dark theme and gold brand colour `#c9a45c`.
- WebChat is enabled.
- Automatic AI replies are **off**.
- Knowledge Base setup is deferred.

Manage the widget under Wine Demo → Configurations → WebChat at https://app.johncrm.com/. Staff answer visitor conversations under WebChat.

The site key is public configuration, not a login credential. If it is rotated in JohnCRM, replace the snippet in `index.html` and publish again.

"Book a tasting" and "Join the society" point visitors to this chat. The widget has no JavaScript API, so the page cannot open it or pass it the cart.
