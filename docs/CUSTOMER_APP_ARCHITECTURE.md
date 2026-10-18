# LocalBite Customer Mobile Application Architecture

**Version**: Phase 05 Production Baseline  
**Scope**: Customer Discovery, Pilot Areas, Search, Stalls & Menus, Item Customization, and Shopping Cart  
**Status**: Implemented & Verified  

---

## 1. Architectural Overview

The LocalBite Customer Mobile Application (`apps/customer-mobile`) is built with React Native / Expo to deliver a hyper-local street food discovery and ordering experience tailored for Indian high-density urban food clusters.

The core design principle is **zero-friction top-of-funnel browsing**: customers can discover nearby street food stalls, explore real-time menus, customize variants, and build a cart as a guest without mandatory phone OTP login. Authentication is required only when transitioning to final checkout, orders, or account profile management.

```mermaid
graph TD
    App[App.tsx Root] --> AuthProvider[AuthProvider]
    AuthProvider --> LocationProvider[LocationProvider]
    LocationProvider --> CartProvider[CartProvider]
    CartProvider --> MainNavigator[MainNavigator]
    
    MainNavigator --> C01[LocationSelectionScreen]
    MainNavigator --> C02[CustomerHomeScreen]
    MainNavigator --> C03[SearchScreen]
    MainNavigator --> C04[VendorMenuScreen]
    MainNavigator --> C05[ItemCustomizationModal]
    MainNavigator --> C06[ShoppingCartScreen]
    MainNavigator --> C07[CheckoutHandoffScreen]
    MainNavigator --> Orders[OrdersScreen]
    MainNavigator --> Account[AccountScreen]
    MainNavigator --> AuthFlow[Welcome / Phone / OTP / Profile]
    
    CartProvider --> ConflictModal[ConfirmReplaceCartModal]
    MainNavigator --> StickyBar[CartStickyBar]
    MainNavigator --> TabBar[BottomTabBar]
```

---

## 2. Screen & Flow Hierarchy

| Screen ID | Component | File Path | Description & User Journey |
| :--- | :--- | :--- | :--- |
| **C00** | Splash / Init | `App.tsx` | Verifies active session token, initializes location & guest cart. |
| **C01** | Location Selection | `LocationSelectionScreen.tsx` | View active delivery location, choose from Bengaluru pilot zones (Koramangala, Indiranagar, HSR, Jayanagar, BTM), or test arbitrary coordinates for real-time serviceability. |
| **C02** | Home / Discovery | `CustomerHomeScreen.tsx` | AppHeader with serviceability status, cuisine category chips, Pure Veg and Open Now filters, nearby verified stalls list with ETA and prep time, pull-to-refresh. |
| **C03** | Search & Filter | `SearchScreen.tsx` | 350ms debounced live search for stalls and dishes, quick suggestion tags, veg/open filters, tabbed search results. |
| **C04** | Stall Profile & Menu | `VendorMenuScreen.tsx` | Stall hero banner with FSSAI badge and prep time, horizontal category pills, food item cards with live cart quantity sync and sold-out states. |
| **C05** | Customization Modal | `ItemCustomizationModal.tsx` | Bottom sheet modal for dish variants (single-choice required, multi-select optional add-ons), special cooking notes, real-time price delta calculation. |
| **C06** | Shopping Cart | `ShoppingCartScreen.tsx` | Single-outlet cart review, itemized rows with customizations, quantity steppers, integer paise subtotal, bill details, clear cart action, proceed to checkout. |
| **C07** | Checkout Handoff | `CheckoutHandoffScreen.tsx` | Phase 05 verification boundary: order summary, delivery destination, guest vs. authenticated status prompt, Phase 06 fee engine & Razorpay roadmap notice. |

---

## 3. State Management & Context Layer

### A. LocationContext (`src/context/LocationContext.tsx`)
- **State**:
  - `location`: Current delivery location (`name`, `locality`, `city`, `latitude`, `longitude`, `isServiceable`, `serviceZoneName`, `maxDeliveryMinutes`). Defaults to Koramangala 5th Block Prime Zone (`12.9352, 77.6245`).
  - `pilotAreas`: Live list of active Bengaluru operational zones fetched via `GET /v1/locations/pilot-areas`.
- **Methods**:
  - `selectPilotArea(pilot)`: Updates active delivery destination to pilot zone coordinates.
  - `checkServiceability(lat, lng)`: Calls `GET /v1/locations/serviceability` to verify whether coordinates fall within an active `ServiceZone` or outlet delivery radius.
  - `setLocation(loc)`: Direct manual coordinate override.

### B. CartContext (`src/context/CartContext.tsx`)
- **State**:
  - `cart`: Server-authoritative `CartDto` containing `outletId`, `outletName`, `items`, `totalQuantity`, `foodSubtotalPaise`, `formattedFoodSubtotal`, `warnings`.
  - `guestToken`: Ephemeral client token (`guest_${timestamp}_${random}`) generated once on startup.
  - `conflictData`: Populated when the backend returns HTTP 409 `DIFFERENT_OUTLET_CONFLICT`.
- **Methods**:
  - `addItem(dto)`: Adds item or intercepts conflict modal.
  - `updateQty(cartItemId, qty)`: Updates line item count; removes item if qty <= 0.
  - `removeItem(cartItemId)`: Deletes line item from cart.
  - `confirmReplaceCart()`: Atomically discards previous outlet items and adds new outlet item via `POST /v1/cart/replace-outlet`.
  - `dismissConflict()`: Closes conflict modal and retains existing cart.
  - `clearCart()`: Empties current cart.
  - `validateCart()`: Re-checks menu item availability and menu version drift.

### C. AuthContext (`src/auth/AuthContext.tsx`)
- Provides `authState` (`INITIALIZING` | `GUEST` | `AUTHENTICATED` | `PENDING_PROFILE` | `SUSPENDED`), `user`, and `idToken`.
- When transitioning from `GUEST` to `AUTHENTICATED`, automatically invokes `POST /v1/cart/merge` to transition guest cart items into the permanent user cart.

---

## 4. Single-Outlet Cart Constraint & Conflict Resolution

Local street food logistics rely on strict 20–25 minute delivery cycles. To maintain high rider delivery velocity, orders cannot combine items from multiple street-food stalls in a single delivery order.

```mermaid
sequenceDiagram
    autonumber
    actor Customer
    participant Mobile as Customer Mobile App
    participant CartCtx as CartContext
    participant API as NestJS CartService
    participant DB as PostgreSQL

    Customer->>Mobile: Tap "Add to Cart" on Stall B (Active Cart has Stall A)
    Mobile->>CartCtx: addItem({ outlet_id: 'Stall B', ... })
    CartCtx->>API: POST /v1/cart/items (with x-guest-token)
    API->>DB: Query active cart for session
    DB-->>API: Found cart with outlet_id = 'Stall A'
    API-->>CartCtx: HTTP 409 DIFFERENT_OUTLET_CONFLICT
    CartCtx-->>Mobile: Set conflictData state
    Mobile->>Customer: Display ConfirmReplaceCartModal
    alt Customer chooses "Keep Existing Cart"
        Customer->>Mobile: Tap "Keep Existing Cart"
        Mobile->>CartCtx: dismissConflict()
        CartCtx-->>Mobile: Modal closes, Stall A cart preserved
    else Customer chooses "Replace Cart"
        Customer->>Mobile: Tap "Replace Cart"
        Mobile->>CartCtx: confirmReplaceCart()
        CartCtx->>API: POST /v1/cart/replace-outlet
        API->>DB: BEGIN TX: Delete items from Stall A -> Insert Stall B item -> COMMIT
        API-->>CartCtx: HTTP 200 Fresh Cart with Stall B
        CartCtx-->>Mobile: Modal closes, UI displays Stall B in cart
    end
```

---

## 5. Monetary Calculations & Integer Paise Rules

- **Zero Floating-Point Math**:
  - SQL table columns: `base_price_paise`, `unit_price_paise`, `line_total_paise`, `food_subtotal_paise` are typed as `BIGINT`.
  - Line item total calculation:
    $$\text{lineTotalPaise} = \left(\text{basePricePaise} + \sum \text{selectedOptionDeltaPaise}\right) \times \text{quantity}$$
  - Food subtotal calculation:
    $$\text{foodSubtotalPaise} = \sum_{i=1}^{N} \text{lineTotalPaise}_i$$
- **Presentation Layer Only**:
  - Currency formatting to Indian Rupee (₹) is executed strictly in the presentation tier via `formatPaiseToInr` from `@localbite/shared-types` (e.g. `12000` paise renders as `₹120`).

---

## 6. Component Library & Design Tokens

All UI components reside in `apps/customer-mobile/src/components/` and strictly use tokens from `@localbite/design-tokens`:

1. **`VegBadge`**: Canonical FSSAI green circle inside square border for veg, red triangle for non-veg, yellow circle for egg.
2. **`AppHeader`**: Sticky header displaying delivery address, active serviceability dot, and customer profile avatar/login button.
3. **`BottomTabBar`**: 4-tab bar (Home, Search, Orders, Account) with active indicators and tab icons.
4. **`CartStickyBar`**: High-contrast bottom floating bar showing item count, subtotal in INR, and quick handoff to cart.
5. **`OutletCard`**: Card showcasing outlet image/placeholder, name, cuisine, distance, prep time, and FSSAI badge.
6. **`FoodItemCard`**: Dish card with VegBadge, price in INR, description, customization tag, and increment/decrement stepper.
7. **`ItemCustomizationModal`**: Bottom sheet displaying required and optional option groups, delta prices, cooking notes input, and total button.
8. **`ConfirmReplaceCartModal`**: Modal dialog for single-outlet conflict resolution with clear stall names and choices.
