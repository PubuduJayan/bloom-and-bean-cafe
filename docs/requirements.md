# B&B-SRS-001 — Client & User Requirements Specification

Version 1.0 | Bloom & Bean Café (fictional Dubai business)

## Business scenario
An imaginary independent café in Dubai needs a welcoming online presence to present its story, sample menu, contact details and basic demo ordering. The requirements are educational assumptions, not elicited from a real client.

## Personas
- Mobile visitor: quickly find menu, prices, opening hours and checkout options.
- Desktop visitor: browse brand story, menu and gallery before visiting.
- Accessibility-focused visitor: use keyboard, screen reader and readable text.

## Functional requirements
| ID | Requirement | Release | Acceptance evidence |
|---|---|---|---|
| FR-01 | Homepage, About, Menu, Contact pages | 1 | Pages and links load |
| FR-02 | Responsive navigation | 1 | Mobile nav toggle |
| FR-03 | Menu categories, prices and add-to-cart | 1 | Menu tests |
| FR-04 | Contact-form client-side validation | 1 | Validation tests; no transmission |
| FR-05 | Gallery of illustrative visuals | 1 | Gallery page |
| FR-06 | Cart quantity and total calculations | 1 | Cart tests |
| FR-07 | Dine-in, takeaway and demo delivery selections | 1 | Checkout tests |
| FR-08 | Simulated approved and declined payments, without any card entry | 1 | Checkout tests |
| FR-09 | Registered-user login and order history | 2 | Future API integration tests |
| FR-10 | Server-side order audit and simulated payment status | 2 | Future API/SQLite tests |

## Non-functional requirements
| ID | Target | Verification |
|---|---|---|
| NFR-01 | Usable at viewport widths 360, 390, 768, 1440 pixels | Manual viewport test |
| NFR-02 | Aim for Lighthouse performance >=90 (not yet measured) | Lighthouse run |
| NFR-03 | WCAG 2.2 AA design target | Keyboard and accessibility audit |
| NFR-04 | Current Chrome, Firefox, Edge, Safari | Cross-browser smoke tests |
| NFR-05 | Maintainable CSS/JS separation | Code review |
| NFR-06 | No real payments/card data, no secrets published | Security review |
| NFR-07 | Semantic HTML and per-page title/description | Source review |

## Scope limits
Release 1 is static, with a client-side cart. It does **not** authenticate users, save real orders, transmit contact forms, accept payments, or deliver food. Release 2 may add ASP.NET Core API and SQLite for demo accounts and orders after separately defining secure deployment and controls.
