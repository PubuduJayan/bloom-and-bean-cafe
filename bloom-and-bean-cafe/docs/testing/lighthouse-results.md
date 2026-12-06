# Bloom & Bean Café — Final Version 1 Lighthouse results

Actual validation run: **23 November 2026 at 22:38:21 PST to 23 November 2026 at 22:39:02 PST**.

The [earlier assessment report](history/pre-v1-quality/testing/lighthouse-results.md), its [raw audit summary](history/pre-v1-quality/testing/evidence/lighthouse-summary.json) and all five earlier HTML/JSON reports are retained as historical evidence. The results below were generated after the requested accessibility and quality fixes.

## Method

- Lighthouse **13.6.0**, headless **Chrome/158.0.8127.37**, Node.js **v22.23.2**, Windows.
- Five sequential navigation audits, **one mobile run per page**, using the existing local static HTTP runner and a dedicated temporary Chrome profile.
- Default mobile screen: **412 × 823 CSS pixels**, DPR **1.75**; simulated throttling with **150 ms RTT**, **1638.4 Kbps throughput**, **4× CPU slowdown**.
- All four requested categories enabled. No concurrent browser test suite was running during the measured audits.
- Checkout audited in its default **empty-cart / takeaway** state. Populated checkout, three order modes, approvals, declines and duplicate submission protection were exercised by separate functional tests.
- No runtime errors or run warnings. No application packages were installed. The previously prepared Lighthouse tools remained outside the project.
- These are **single-run local lab measurements**, not field Core Web Vitals. INP, CrUX percentiles, real devices and deployed GitHub Pages performance were not measured. Local cache/compression settings do not describe production hosting.

## Actual scores

| Page | Performance | Accessibility | Best Practices | SEO |
|---|---:|---:|---:|---:|
| Home | 100 | 100 | 100 | 100 |
| Menu | 100 | 100 | 100 | 100 |
| Gallery | 99 | 100 | 100 | 100 |
| Contact | 100 | 100 | 100 | 100 |
| Checkout | 99 | 100 | 100 | 100 |

## Before → after comparison

| Page | Performance | Accessibility | Best Practices | SEO |
|---|---:|---:|---:|---:|
| Home | 100 → 100 | 100 → 100 | 96 → 100 | 100 → 100 |
| Menu | 100 → 100 | 98 → 100 | 96 → 100 | 100 → 100 |
| Gallery | 100 → 99 | 100 → 100 | 96 → 100 | 100 → 100 |
| Contact | 100 → 100 | 100 → 100 | 96 → 100 | 100 → 100 |
| Checkout | 99 → 99 | 100 → 100 | 96 → 100 | 100 → 100 |

Gallery's Performance score changed from **100 to 99**. Its recorded LCP increased from **1.217 s to 2.012 s**. No cause is established by one run per version, and no repeat was selected to replace the lower score. All pages remain within the project's >=90 Performance target. Functional non-regression is supported by the separate 28-group suite; it does not imply every performance metric improved. See [Lighthouse's explanation of score variability](https://developer.chrome.com/docs/lighthouse/performance/performance-scoring).

## Actual lab metrics

Values use unrounded numeric JSON data, displayed to three decimals for seconds/CLS and one decimal for TBT. Lighthouse's UI rounds some millisecond values differently.

| Page | FCP (s) | LCP (s) | CLS | TBT (ms) | Speed Index (s) |
|---|---:|---:|---:|---:|---:|
| Home | 0.760 | 1.587 | 0.000 | 0.0 | 0.760 |
| Menu | 0.935 | 1.360 | 0.055 | 0.0 | 0.935 |
| Gallery | 0.812 | 2.012 | 0.000 | 0.0 | 0.812 |
| Contact | 0.752 | 0.752 | 0.000 | 49.0 | 0.752 |
| Checkout | 0.754 | 0.754 | 0.072 | 0.0 | 0.754 |

TBT is a loading-phase metric, not a measured INP value; see [Chrome's TBT documentation](https://developer.chrome.com/docs/lighthouse/performance/lighthouse-total-blocking-time). No field Core Web Vitals pass is claimed.

## Requested audit findings rechecked

| Page | Heading order | Visible-label/name matching | Console errors | Text colour contrast |
|---|---|---|---|---|
| Home | Pass | Not applicable: no overriding header names | Pass | Pass |
| Menu | Pass | Pass | Pass | Pass |
| Gallery | Pass | Not applicable: no overriding header names | Pass | Pass |
| Contact | Pass | Not applicable: no overriding header names | Pass | Pass |
| Checkout | Pass | Not applicable: no overriding header names | Pass | Pass |

The previous favicon console failure is resolved. Direct favicon requests also returned HTTP 200 on all six pages in the accessibility suite. Menu's added visually hidden H2 establishes H1 → H2 → H3 without changing the visible card typography. Product Add buttons have tested product-specific names.

The header now uses its visible text as the native accessible name. Consequently, the label-content-name audit is **not applicable** on four pages rather than a new scored pass; Menu's explicit Add labels pass. All five raw reports have no failing nodes for that audit. Separate Chrome accessibility-tree checks verified the logo and Menu button names on all six pages.

Lighthouse's text-contrast audit does not establish UI-boundary contrast. A dedicated browser test reads computed border/background colours on Contact and Checkout, and asserts ratios >=3:1. The new border `#81786b` computes to **4.35:1 against white** and **4.28:1 against the form background**. [Detailed calculations](evidence/colour-contrast-calculations.json) and [test output](evidence/accessibility-results.txt) are retained.

## Remaining diagnostics and limits

The deliberately narrow fixes did not change menu images, gallery images, catalogue data or startup rendering. Lighthouse still records Menu CLS **0.055** and Checkout CLS **0.072**, plus optional image-delivery, LCP-discovery, CSS-minification, render-blocking/module-chain and local-server caching/compression opportunities. These are recorded recommendations rather than new functional failures. Do not infer production cache/header behavior from localhost.

Accessibility, Best Practices and SEO scores of 100 do not establish full WCAG conformance, screen-reader speech behavior, production security or search rankings. See the [final test report](final-test-report.md) for executed keyboard tests and untested areas.

## Raw evidence

| Page | HTML report | JSON report | Actual audit timestamp |
|---|---|---|---|
| Home | [HTML](evidence/lighthouse/index.report.html) | [JSON](evidence/lighthouse/index.report.json) | 23 November 2026 at 22:38:23 PST |
| Menu | [HTML](evidence/lighthouse/menu.report.html) | [JSON](evidence/lighthouse/menu.report.json) | 23 November 2026 at 22:38:32 PST |
| Gallery | [HTML](evidence/lighthouse/gallery.report.html) | [JSON](evidence/lighthouse/gallery.report.json) | 23 November 2026 at 22:38:40 PST |
| Contact | [HTML](evidence/lighthouse/contact.report.html) | [JSON](evidence/lighthouse/contact.report.json) | 23 November 2026 at 22:38:49 PST |
| Checkout | [HTML](evidence/lighthouse/checkout.report.html) | [JSON](evidence/lighthouse/checkout.report.json) | 23 November 2026 at 22:38:56 PST |

- [Run log](evidence/lighthouse-run-log.txt)
- [Settings, environment, scores, raw metrics and diagnostics](evidence/lighthouse-summary.json)
- [Historical results](history/pre-v1-quality/testing/lighthouse-results.md)

Reproduce with the existing runner and external Lighthouse tools directory:

```sh
node docs/testing/run-lighthouse.mjs <temporary-tools-directory>
```
