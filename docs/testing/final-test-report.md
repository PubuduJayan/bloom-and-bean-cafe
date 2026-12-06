# Bloom & Bean Café — Final Version 1 test report

**Scope:** the eight requested accessibility and quality changes. Validation completed on **23 November 2026 at 22:38:10 PST**, followed by the five Lighthouse audits recorded below. Earlier findings were not deleted or relabelled as historical passes: [the original final report](history/pre-v1-quality/testing/final-test-report.md), [original Lighthouse report](history/pre-v1-quality/testing/lighthouse-results.md), raw evidence and all nine earlier screenshots are archived.

## Result

- **28/28 existing regression groups passed**; all six pages and **24 required viewport combinations** passed the existing overflow checks.
- **10/10 new accessibility groups passed**, covering focus restoration, accessible names, announcements, grouping, favicon requests and boundary contrast.
- Five actual Lighthouse audits completed: Performance **99–100**; Accessibility, Best Practices and SEO **100 on every page**.
- The additional keyboard assessment recorded **105 focus stops**, with no missing focus outline or obscured centre point in that traversal. Quantity updates now retain button focus; last-item removal focuses the cart heading.
- **All 23 menu/gallery image files and `js/data.js` are byte-for-byte unchanged.** No backend, SQLite database, framework, application package or real-payment capability was added. [Hash verification](evidence/v1-quality-verification.json).

No functional regression was observed in the executed suites. This is a bounded test conclusion, not a claim that all browser/assistive-technology combinations have been tested.

## Implemented changes and evidence

| Required change | Implementation | Executed result |
|---|---|---|
| Preserve quantity/removal focus | Restore the corresponding replacement control; move from a newly disabled + to − at the maximum; focus the next/previous item when a row disappears; focus the existing cart H2 when empty | Native keyboard tests passed for increment, decrement, 98→99, middle removal, previous-item fallback and final removal. Updating a non-focused cart control does not steal focus from the name field |
| Match logo/mobile Menu names | Removed overriding aria-label values on all six pages; visible text supplies native names; existing aria-controls/expanded preserved | Chrome accessibility-tree names checked on every page; mobile keyboard menu behavior passed; Lighthouse has no mismatch failures |
| Improve input boundaries | Darkened only the shared input/select/textarea border from #a9a397 to #81786b | Computed-colour assertions passed on Contact and Checkout: **4.35:1 vs white**, **4.28:1 vs form**, **3.90:1 vs cream** |
| Correct Menu heading order | Added a visually hidden menu-section H2 before the H3 product headings | Browser H1/H2/H3 sequence and Lighthouse heading-order audit passed |
| Eliminate favicon 404 | Added a **4286-byte**, 32px brand-colour ICO and relative favicon links on all six pages | HTTP 200 on all six pages; no console error in browser evidence or any Lighthouse report |
| Identify repeated Add buttons | Product-specific aria-labels include the visible text; temporary feedback names update with the visible label and reset together | All 16 product names unique, correct and tested before/after activation |
| Cart feedback and payment grouping | One persistent polite, atomic status region reports product/quantity/removal/count/total/fee changes; payment radios use a native fieldset and legend; checkout has a current-page marker | Live-region attributes/content, unchanged region identity, fee feedback and native payment-group accessible name passed |
| Preserve the visual design | Screen-reader-only helper, unchanged visible card headings and payment heading/panel; darker borders are the intended visible change | Four affected Contact/Checkout screenshots replaced and visually inspected; five unaffected captures retained byte-for-byte |

Live-region content and accessibility-tree semantics were browser-tested. **Actual spoken output from a screen reader or voice-control tool was not tested.** The border checks address the relevant text-field/select/textarea boundaries; full WCAG 2.2 AA conformance is not claimed. See [W3C non-text contrast guidance](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast) and [label-in-name guidance](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name).

## Functional regression validation

Command: `node tests/frontend.test.cjs`. Exit status **0**; original **28 groups** retained. Only the runner's obsolete “favicon absent” console note was removed; the existing functional assertions were not weakened.

Passed coverage includes all 36 navigation combinations; menu category counts; cart add/reload/increment/decrement/removal; AED 52.00/66.00/42.00 examples; AED 10.00 delivery fee and empty-cart behavior; all three order modes; valid/invalid/tampered selections; approval, decline and retry; one-confirmation duplicate protection; invalid/corrupt localStorage; storage read/write failure fallback; contact required/email/message validation; JavaScript-disabled and module-blocked privacy behavior; image decoding; and zero uncaught JavaScript exceptions.

[Full regression output](evidence/regression-results.txt). The synthetic approval/decline UI, local-only forms, processing lock and storage integrity rules remain in place. All test names/addresses were fictional; no card credentials were entered.

## Targeted accessibility tests

Command: `node tests/accessibility.test.cjs`. Exit status **0**, **10 groups passed**.

- all six pages: accessible header names and a successful favicon request
- menu heading order and unique product-specific Add names
- add feedback preserves label-in-name and announces item/count/total
- increment/decrement retain keyboard focus and update persistent polite status
- maximum quantity transfers focus from disabled plus to available minus
- removal focuses next item, previous item and finally the empty-cart heading
- non-focused cart updates do not steal focus from the customer field
- order-mode fee changes are announced
- payment radios share a named native fieldset and keep individual names
- text/select/textarea borders exceed 3:1 against both adjacent backgrounds

[Full targeted output](evidence/accessibility-results.txt). These assertions are in a separate dependency-free runner so the original 28-group count is preserved.

## Keyboard and responsive reassessment

Command: `node docs/testing/assessment-browser.cjs`. The run used browser-native Tab, Shift+Tab, Enter and arrow events and recorded the actual outcomes in [browser evidence](evidence/browser-assessment.json).

| Page | Recorded stops | Missing outline | Obscured centre point |
|---|---:|---:|---:|
| Home | 14 | 0 | 0 |
| About | 11 | 0 | 0 |
| Menu | 33 | 0 | 0 |
| Gallery | 11 | 0 | 0 |
| Contact | 15 | 0 | 0 |
| Checkout | 21 | 0 | 0 |

Observed interactions: the skip link moved sequential navigation into main content; Enter opened/closed mobile navigation; Shift+Tab returned to its toggle; Tea filtering and Add activated from the keyboard; contact and prepared checkout submitted locally by keyboard; radio/select arrow keys worked. Quantity increment left **BUTTON** focused at AED 66.00; final removal left **H2 #cart-heading** focused at AED 0.00. The targeted suite additionally tests focus-visible styling and maximum/next/previous fallbacks.

All six pages passed at **360, 390, 768 and 1440px**. Browser readings retained one-column mobile, two-column tablet Menu/Gallery and three-column desktop grids, with the existing navigation breakpoints. A centre-point visibility check is not a complete focus-obscuration audit; physical-device, zoom and landscape testing remain outstanding.

## Lighthouse actual results

| Page | Performance | Accessibility | Best Practices | SEO |
|---|---:|---:|---:|---:|
| Home | 100 | 100 | 100 | 100 |
| Menu | 100 | 100 | 100 | 100 |
| Gallery | 99 | 100 | 100 | 100 |
| Contact | 100 | 100 | 100 | 100 |
| Checkout | 99 | 100 | 100 | 100 |

| Page | FCP (s) | LCP (s) | CLS | TBT (ms) | Speed Index (s) |
|---|---:|---:|---:|---:|---:|
| Home | 0.760 | 1.587 | 0.000 | 0.0 | 0.760 |
| Menu | 0.935 | 1.360 | 0.055 | 0.0 | 0.935 |
| Gallery | 0.812 | 2.012 | 0.000 | 0.0 | 0.812 |
| Contact | 0.752 | 0.752 | 0.000 | 49.0 | 0.752 |
| Checkout | 0.754 | 0.754 | 0.072 | 0.0 | 0.754 |

Lighthouse **13.6.0**, **Chrome/158.0.8127.37**, Node.js **v22.23.2**; one sequential localhost mobile run per page, 412×823 CSS pixels, simulated throttling. No run warnings or runtime errors. All heading-order, console-error and text-contrast audits pass; the header label-mismatch audit is not applicable on four pages now using native text names, and passes on Menu's explicit Add labels.

Gallery's Performance score is **99, previously 100**; this actual single-run difference is retained, not replaced by a selected higher run. Performance stays at 99–100 across the five pages. The functional suites pass, but do not establish that every lab metric improved. See [full scores, before/after comparison, settings and raw reports](lighthouse-results.md).

These are **lab observations**, not field Core Web Vitals. INP, CrUX and real-user percentiles were not collected.

## Screenshots and historical evidence

Only views visibly affected by the border change were replaced. Current [manifest](../screenshots/manifest.json) records original/replacement timestamps and hashes. All nine originals remain in [the historical screenshot directory](history/pre-v1-quality/screenshots/).

| Screenshot | Viewport | Status | Original capture timestamp |
|---|---|---|---|
| [home-desktop.png](../screenshots/home-desktop.png) | 1440 × 1000 | Retained unchanged | 23 November 2026 at 22:22:38 PST |
| [home-mobile.png](../screenshots/home-mobile.png) | 390 × 844 | Retained unchanged | 23 November 2026 at 22:22:39 PST |
| [menu-desktop.png](../screenshots/menu-desktop.png) | 1440 × 1100 | Retained unchanged | 23 November 2026 at 22:22:39 PST |
| [gallery-desktop.png](../screenshots/gallery-desktop.png) | 1440 × 1100 | Retained unchanged | 23 November 2026 at 22:22:40 PST |
| [contact-form.png](../screenshots/contact-form.png) | 1440 × 1000 | Replacement: form borders visibly changed | 23 November 2026 at 22:38:09 PST |
| [checkout-delivery.png](../screenshots/checkout-delivery.png) | 1440 × 1200 | Replacement: form borders visibly changed | 23 November 2026 at 22:38:09 PST |
| [checkout-mobile.png](../screenshots/checkout-mobile.png) | 390 × 844 | Replacement: form borders visibly changed | 23 November 2026 at 22:38:09 PST |
| [checkout-mobile-cart.png](../screenshots/checkout-mobile-cart.png) | 390 × 844 | Retained unchanged | 23 November 2026 at 22:22:41 PST |
| [contact-keyboard-focus.png](../screenshots/contact-keyboard-focus.png) | 390 × 844 | Replacement: form borders visibly changed | 23 November 2026 at 22:38:10 PST |

The five retained files are byte-for-byte unchanged from their earlier captures. The four replacements are actual browser viewport PNGs, not edited or generated images. Both desktop replacements and both mobile replacements were visually inspected. No new homepage/menu/gallery screenshots were generated for invisible semantic changes.

## Modified files

- All six page HTML files: relative favicon references and native header accessible names. Menu additionally gets a hidden H2. Checkout additionally gets payment fieldset/legend, focusable cart heading and current-page marker.
- `js/main.js`: focus restoration, product-specific Add names and persistent cart status updates.
- `css/styles.css`: screen-reader-only helper, cart-heading focus style, darker form borders and payment-fieldset normalization.
- New `favicon.ico`: 32px, 4286 bytes. No image dependency or remote asset.
- `tests/frontend.test.cjs`: obsolete favicon log removed; new `tests/accessibility.test.cjs`: ten focused browser groups.
- `docs/testing/assessment-browser.cjs`: keeps unaffected screenshot files and records replacements only for visibly changed forms.
- Current reports, raw audit/test evidence, four screenshots and screenshot manifest updated; historical reports/evidence/screenshots archived. `tests/test-plan.md` links this final validation while retaining its earlier results.

[Before hashes](evidence/v1-quality-before.json) and [verification](evidence/v1-quality-verification.json) show eight existing application files changed as intended, one favicon added, all 23 images and catalogue data preserved. The prior assessment's “no files modified” statement remains solely a historical claim, not a claim about this authorized implementation phase.

## Remaining limits and recommendations

- Full screen-reader speech, voice control, Firefox/Safari/Edge, physical devices, exhaustive focus/zoom/contrast states and production hosting were **not tested**. Accessibility 100 is not full WCAG certification.
- Optional performance diagnostics remain: startup layout shifts, above-fold lazy images, image delivery, CSS minification and localhost cache/compression findings. They were outside the eight requested changes; no image quality or startup behavior was changed to pursue scores.
- The memory fallback is page-local. No account, order fulfillment, contact delivery, server transaction, backend or database exists. Payments remain predefined simulations and accept no real card details.
- GitHub Pages compatibility is preserved by relative links and static assets. A deployed GitHub Pages URL was not supplied or tested.
- No functional regression was observed in the executed tests. Future changes should rerun both suites and preserve deliberate focus destinations, native names and transaction locks.

## Reproduction

```sh
node tests/frontend.test.cjs
node tests/accessibility.test.cjs
node docs/testing/assessment-browser.cjs
node docs/testing/run-lighthouse.mjs <temporary-tools-directory>
```

The first three runners need Node.js 22+ and an existing Chromium browser, with no npm packages. Lighthouse uses the previously prepared external tools directory. Browser profiles/test data are disposable. All current and historical evidence uses actual observations; no result was invented.
