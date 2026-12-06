# Bloom & Bean Café — Educational Demo

Responsive multi-page fictional Dubai café website for an OTHM Level 4 Web and Mobile Applications project. Built with HTML5, CSS3 and vanilla JavaScript.

## Pages
Home, About, Menu, Gallery, Contact, and Demo Checkout.

## Features
- Responsive navigation, accessible headings and controls.
- Filterable sample menu, with prices in AED.
- Client-side cart in browser `localStorage`.
- Dine-in, takeaway, and fictional delivery checkout fields.
- **Simulation-only** payments. Select predefined approval/decline test methods. No card input, no money charged.
- Contact-form validation only: nothing is submitted or stored.
- No real accounts, backend, database, order fulfilment, delivery or real customer data in v1.

## Run locally
Use a local HTTP server because ES modules may not work via `file://`:

```bash
python -m http.server 8000
```
or 
```bash
npx --yes serve .
```

Visit `http://localhost:8000` and open `index.html`.

Alternatively, use VS Code's Live Server extension.

## Deploy to GitHub Pages
1. Create a new **public** repository called `bloom-and-bean-cafe`.
2. Commit the **contents** of this folder at repository root.
3. In repository Settings → Pages, deploy from the `main` branch `/ (root)` (if available in your repository settings).
4. Visit `https://pubudujayan.github.io/bloom-and-bean-cafe/` after publication.
5. Test relative links and all pages again from the hosted site.

Do not commit backend SQLite database files, real credentials, secrets, or real customer information.

## Implementation boundaries
The application is a fictional educational demo. Its UI does not accept actual card details. Order and payment statuses are simulated. Any later production integration requires hosted backend, secure authentication, payment-provider-hosted checkout, privacy notices and an actual business operation.

## Frontend hardening and regression checks

Contact and checkout controls remain disabled until JavaScript initializes, and native form submission cannot send data. Payment simulation locks the checkout and cart controls until completion. Checkout validates the selected order mode, listed options, customer name and fictional delivery address.

Saved cart data accepts only known product IDs with whole-number quantities from 1 to 99. If browser storage fails, a visible warning explains that the in-memory cart works only on the current page and may be lost on navigation or reload.

Run `node tests/frontend.test.cjs` with Node.js 22+ and an already installed Chromium browser. No dependency installation is needed. Set `BLOOM_BROWSER` to the executable path if required. The runner starts a local HTTP server and a disposable headless browser profile; see `tests/test-plan.md` for results, coverage and limitations.

## Project documents
- `docs/requirements.md`: client and user requirements + scope
- `docs/sitemap-and-wireframes.md`: structure and layout specifications
- `tests/test-plan.md`: acceptance and verification checklist
- Version 2 backend and database are planned separately; this repository is frontend-only.

## Licence and assets
Website code is educational project work. The image assets are AI-generated representations of a fictional café; no real business or location is depicted.

## Realistic visual assets (v1.1)

This project now includes 23 locally hosted, compressed WebP assets under `assets/images/`, generated with AI for this fictional café. The 16-item menu uses descriptive image paths, and the gallery includes 18 photo cards. These are synthetic concept images, not photography of an operating Dubai business.

All imagery is committed with the static site, so no image CDN or external photo service is required. Avoid presenting these synthetic images as actual products or premises of a real café.
