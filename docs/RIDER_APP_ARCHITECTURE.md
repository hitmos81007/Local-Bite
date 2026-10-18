# LocalBite — Rider Mobile Application Architecture

## 1. Overview & Technology Stack

The **LocalBite Delivery Partner App** (`apps/rider-mobile`) is built with React Native and Expo SDK, designed for reliable, single-handed operation by delivery partners on budget Android smartphones in dense urban environments.

### Core Stack
- **Framework**: React Native 0.74 / Expo SDK 51
- **Language**: Strict TypeScript 5.4 (`noImplicitAny`, `strictNullChecks`)
- **State Management**: React Context (`RiderAuthContext`) + Local Screen State
- **Networking**: `RiderApiClient` with authenticated Firebase Bearer tokens
- **Design Tokens**: `@localbite/design-tokens` (accessible contrast, 52px touch targets)

---

## 2. Screen Inventory & User Journeys

| Screen Code | Screen Name | File Path | Operational Role |
|---|---|---|---|
| **R00** | Splash / Restore | `App.tsx` | Validates session, checks approval state, and restores active task. |
| **R01** | Partner Login | `src/screens/RiderLoginScreen.tsx` | Indian E.164 phone number authentication. |
| **R02** | OTP Verification | `src/screens/RiderOtpScreen.tsx` | 6-digit Firebase Phone Auth credential verification. |
| **R03** | Onboarding Status | `src/screens/RiderStatusScreen.tsx` | Status gate for pending reviews, suspensions, or document rejections. |
| **R04** | Home & Duty Board | `src/screens/RiderHomeScreen.tsx` | Online/offline toggle, GPS telemetry heartbeat, zone card, and stats. |
| **R05** | Incoming Offer Modal | `src/screens/IncomingOfferModal.tsx` | 45-second countdown card with expected pay in integer paise, pickup/dropoff areas. |
| **R06** | Active Delivery | `src/screens/ActiveDeliveryScreen.tsx` | Central mission control for active delivery tasks. |
| **R07** | Pickup Navigation | `src/screens/ActiveDeliveryScreen.tsx` | Deep link to Google Maps navigation to confirmed outlet location snapshot. |
| **R08** | Pickup Verification | `src/screens/ActiveDeliveryScreen.tsx` | 4-digit numeric verification code input from vendor. |
| **R09** | Dropoff Navigation | `src/screens/ActiveDeliveryScreen.tsx` | Deep link to Google Maps navigation to customer delivery address. |
| **R10** | Delivery Verification| `src/screens/ActiveDeliveryScreen.tsx` | 4-digit Delivery OTP input from customer upon physical handoff. |
| **R11** | Delivery Completed | `src/screens/DeliveryCompletedModal.tsx` | Post-trip celebration modal showing earned paise added to pending payout. |
| **R12** | Trip History | `src/screens/RiderHistoryScreen.tsx` | Chronological list of completed trips and earned paise. |
| **R13** | Earnings Breakdown | `src/screens/RiderEarningsScreen.tsx` | Financial summary: today's earnings, pending payouts, settled balances. |
| **R14** | Partner Profile | `src/screens/RiderAccountScreen.tsx` | Partner profile details, vehicle classification, and sign-out. |
| **R15** | Delivery Issues | `src/screens/ReportIssueModal.tsx` | Structured problem reporting with operations support. |

---

## 3. High-Contrast Ergonomic UI/UX

1. **One-Handed Thumb Operation**: Primary action buttons ("Accept Order", "Arrived at Stall", "Verify Pickup", "Arrived at Customer", "Verify Delivery") are fixed at the bottom with 52px minimum height.
2. **Minimal Text Entry**: During transit, no typing is required except entering 4-digit numeric verification codes.
3. **Safety First**: External turn-by-turn navigation opens Google Maps only upon deliberate partner interaction via standard deep links:
   `https://www.google.com/maps/dir/?api=1&destination={lat},{lng}`
4. **Resilience to Network Drops**: If cellular network drops during transit, cached order details and customer contact information remain accessible offline.

---

## 4. Duty State & Telemetry Heartbeat

When the rider toggles duty status online in `RiderHomeScreen`:
1. The app calls `POST /v1/rider/availability` with `{ is_available: true }`.
2. A 25-second telemetry interval transmits device coordinates to `POST /v1/rider/location`.
3. If an active task is assigned to the rider, the backend automatically associates the telemetry with the active delivery trace in `DeliveryLocationLog`.
4. If the rider attempts to toggle offline while holding an active assignment, the backend rejects the change with `ACTIVE_DELIVERY_RESTRICTION`.
