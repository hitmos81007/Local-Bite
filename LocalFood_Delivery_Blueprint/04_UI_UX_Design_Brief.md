# 04 — UI/UX Design Brief

## 1. Product personality
**Direction:** Familiar delivery-app ergonomics with a distinctive, local-street-food identity. Warm, lively, trustworthy and clean; accessible in bright daylight and on budget Android devices. Prioritize food photography and fast actions over decorative gradients. Do not use competitors' logos, layout assets, art, slogans or proprietary visuals.

**Working brand:** LocalBite (placeholder). Tagline: **Your city's famous bites, delivered.** Validate name, trademark and domain first.

## 2. Design system tokens (initial proposal)
| Token | Value / rule |
|---|---|
| Primary | `#E94B2B` warm chili orange-red; validate contrast for text |
| Primary dark | `#B92D14` for accessible solid button color |
| Background | `#FFFCF7` warm off-white |
| Surface | `#FFFFFF` |
| Main text | `#1B2420` charcoal |
| Secondary text | `#59635E` |
| Accent | `#13795B` fresh green for valid/available status |
| Destructive | `#B42318` plus explicit text/icon |
| Radius | 12px cards / 16px modals / 999px pills |
| Spacing | 4/8/12/16/24/32px scale; >=44x44px touch targets |
| Typography | Inter or platform-native UI; display 28/32, section 20/26, body 16/24, captions 13/18 |
| Iconography | Coherent 24px line icons; status never color-only |
| Motion | 150–250 ms small transitions; honor reduced-motion settings |

Light theme first; dark theme post-pilot. Use semantic color tokens, screen-reader text, meaningful image labels and local-language support architecture even if initial UI English-first.

## 3. Signature product patterns
- **Home:** Sticky delivery location header; search field with dish/vendor intent; horizontally scrollable categories; 'Reel-famous nearby' collection only with documented attribution; cards with genuine photo, live open/closed, preparation time, approximate ETA range and transparent delivery estimate.
- **Vendor card:** 1:1 photo, vendor name, cuisine/category, distance/estimate, ratings only after enough verified orders, "popular locally" claim only with verifiable basis, no invented ratings.
- **Vendor menu:** Image optional, description, veg/non-veg label and declared allergens where available, item availability, modifier sheets and fixed add buttons.
- **Cart:** Sticky CTA stating `Continue • ₹[total]`; itemized cost + optional charges; make user confirmation necessary for any material quote change.
- **Checkout:** Visible address with landmark pin, contact number, delivery instructions, totals including tax components, payment options and support/refund note.
- **Order timeline:** milestone-driven progress, vendor ETA and rider ETA separately; map only when rider pickup confirmed; no fabricated 'live tracking' if no location received.
- **Merchant dashboard:** Large accept/reject targets, high-contrast prep timers, audible/browser notifications with fallback, menu toggles, clear settlement downloadable CSV.
- **Rider dashboard:** Single active action, large navigation button, visible distance/earning offer, quick issue escalation, battery-aware map.
- **Ops dashboard:** Dense but legible order exception table, action history, filtering by urgent state, confirm dialogs for financial actions.

## 4. Layout sketches (description-level wireframes)
**Customer home:** `[Address ▾] [Help]` / `[Search dishes or stalls]` / `[Cuisine icons]` / `[Trending local favourites]` / `[Nearby open stalls cards]` / sticky tabs.  
**Vendor details:** `[Back] [Hero] [Vendor name · status · pickup/ETA]` / `[Popular | Snacks | Drinks]` / `[Item + Add]` / sticky cart summary.  
**Checkout:** `[Delivery to...]` / `[Items and notes]` / `[Offers]` / `[Breakdown food, packaging, delivery, service, tax, discount]` / `[Payment]` / sticky `Pay ₹X`.  
**Tracking:** `[Timeline]` / `[vendor/rider status]` / `[map after pickup]` / `[Need help]` / `[Receipt]`.

## 5. Content and microcopy standards
Be specific and honest. Examples: `Vendor usually responds within 90 seconds`, `Your payment is still being verified. Please don't pay again yet`, `This dish is sold out`, `Rider location last updated 42 seconds ago`, `Refund initiated; bank processing may take longer`. Avoid false scarcity, manipulated discount anchors, undisclosed packaging charges and misleading delivery guarantees.

## 6. Accessibility and localization
- Minimum AA-appropriate contrast, readable on sunlit low-end screens; minimum 16px body in key transactional flows.
- Meaningful tab order and labelled controls; support screen readers and scalable text; focus management for modal sheets.
- Error reasons next to input; icons never alone carry critical state; form progress recoverable after intermittent data.
- Indian address patterns support flat/block, landmark, phone fallback, pin adjustment and complex gated-community entry.
- Local language UI via i18n keys; start with English plus pilot zone language if operationally feasible; currency localized to `₹` and Indian digit grouping.
- Use genuine food imagery with vendor consent and rights clearance. Images should not imply false hygiene certification or celebrity endorsement.

## 7. Quality bar and UX instrumentation
Prototype and test at least 10 actual customers and 5 vendors before release, including lower-connectivity devices. Measure search-to-menu, add-to-cart, checkout started, payment attempts, customer abandonment, vendor accept-time, delivery help taps and refund support journey. Do not log full address, payment details, OTP or precise location into product analytics.

**Design sign-off:** Usability of new customer order, vendor rush-hour order handling and rider no-network recovery must be demonstrated with clickable Figma prototypes before implementation lock.
