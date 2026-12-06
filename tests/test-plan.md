# Bloom & Bean Release 1 — Test plan

**Latest validation:** Final Version 1 accessibility/quality fixes passed all 28 existing regression groups and 10 targeted accessibility groups. All five Lighthouse runs scored 100 for Accessibility, Best Practices and SEO, with Performance 99–100. See [current final report](../docs/testing/final-test-report.md) and [current Lighthouse results](../docs/testing/lighthouse-results.md) for actual metrics, evidence and limitations.

**Original manual checklist:** not completed as a full manual/cross-browser audit. The historical rows and Phase 1 results below retain their original status; the earlier final assessment is archived under `docs/testing/history/pre-v1-quality/`.

| Test ID | Area | Steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|
| T01 | Navigation | Open each nav link | Correct page loads | Not recorded | Not run |
| T02 | Mobile nav | Resize to 390px, toggle menu | Menu opens/closes, aria-expanded updates | Not recorded | Not run |
| T03 | Menu filter | Select Tea | Only Tea items shown | Not recorded | Not run |
| T04 | Cart | Add 2 of same item | Quantity and total update | Not recorded | Not run |
| T05 | Cart persistence | Refresh page | Same cart quantities remain in browser | Not recorded | Not run |
| T06 | Delivery | Choose Delivery | Fictional address fields and AED 10 fee display | Not recorded | Not run |
| T07 | Dine-in | Choose Dine-in | Table selector displays | Not recorded | Not run |
| T08 | Takeaway | Choose Takeaway | Pickup selector displays | Not recorded | Not run |
| T09 | Demo approved | Select approval, submit valid form | Simulated success, zero actual charge | Not recorded | Not run |
| T10 | Demo declined | Select decline, submit | Simulated failure, cart retained | Not recorded | Not run |
| T11 | Contact validation | Submit blank and malformed email | Browser rejects invalid entries | Not recorded | Not run |
| T12 | Contact accepted | Submit valid fictional form | Demo-only message; no network request | Not recorded | Not run |
| T13 | Responsive | Test 360/390/768/1440 widths | No unwanted horizontal scroll | Not recorded | Not run |
| T14 | Accessibility | Keyboard-only nav and forms | Controls usable, visible focus | Not recorded | Not run |
| T15 | Lighthouse | Run performance / accessibility audits | Capture measured scores and issues | Not recorded | Not run |
| T16 | Deployment | Visit GitHub Pages hosted URL | All routes and relative assets load | Not recorded | Not run |

Note: Release 1 is intentionally **not** a live order, live delivery or live payment system.

## Frontend hardening Phase 1 — automated results

Executed 23 November 2026 in headless Chrome 158.0.8127.37 with an isolated temporary profile and local HTTP server. Run again with Node.js 22+ and an existing Chromium installation:

```sh
node tests/frontend.test.cjs
```

No npm packages or browser downloads are required. Set `BLOOM_BROWSER` to an installed Chromium executable if automatic discovery does not find it. Optional `BLOOM_SCREENSHOTS` selects a directory for contact/checkout screenshots. The runner uses a disposable headless profile with the browser sandbox disabled; only the local test site is opened.

**Result: 28 regression groups passed; no uncaught JavaScript exceptions.**

| Area | Browser-tested result |
|---|---|
| All six pages | Loaded successfully; every image decoded |
| Navigation | All 36 header-link combinations passed; mobile toggle state passed |
| Responsive layout | All six pages at 360, 390, 768 and 1440px passed horizontal-overflow checks |
| Categories | Coffee 6, Tea 1, Bakery 6, Food 3, All 16; active states passed |
| Cart operations | Add, reload, increment, decrement, last-item removal and empty checkout passed |
| AED totals | 2 espressos + 1 latte = AED 52.00; increment = AED 66.00; removing latte = AED 42.00; delivery adds AED 10.00 only for nonempty carts |
| Cart integrity | Malformed JSON, wrong root types, unknown IDs, NaN/Infinity representations, fractional/negative/zero/oversized quantities, booleans, numeric strings and nested objects rejected; valid entries retained |
| Quantity limit | Maximum 99 per product enforced on menu and cart |
| Checkout validation | Required table/pickup/area/address; trimmed meaningful customer name/address; Unicode name accepted; forged modes, scenarios and selection values rejected |
| Payment outcomes | Approval clears cart; decline retains it and allows retry |
| Duplicate protection | Disabled transaction controls and repeated clicks/native/programmatic submit events produced exactly one success confirmation |
| Contact | Blank fields, malformed email, short/whitespace message rejected; valid submission reset fields with local-only feedback |
| Privacy | No document/fetch/XHR submissions during normal checkout/contact; no new personal-data storage |
| JavaScript disabled | Both forms stayed disabled with a visible explanation; forced native submission, including force-enabled controls, produced no request or query string |
| Module unavailable | Blocking main.js left both forms safely disabled with explanation |
| Storage unavailable | Injected getItem/setItem errors used memory fallback with warning; simulated checkout still completed; write failure during confirmation was caught |
| Feedback | Rapid repeated Add clicks reset to the original button label |

Contact desktop and checkout mobile screenshots were visually inspected; the mobile cart was also checked in a normal scrolled viewport. Full-page screenshots of sticky elements may have capture artifacts.

**Source review:** the application remains static, uses relative local assets and has no backend endpoint, database integration, card-entry controls or payment network call. Only validated cart product IDs and quantities are persisted. The memory fallback is deliberately limited to the current page and does not survive full-page navigation/reload; the warning states that limitation.

**Not established by these checks:** Firefox/Safari compatibility, real-device touch behavior, complete keyboard/screen-reader accessibility, Lighthouse/Core Web Vitals or a deployed GitHub Pages URL. The previously reported low-severity missing favicon remains. Backend order/payment idempotency and multi-client transaction guarantees remain future work; the current lock protects the simulation in one page.
