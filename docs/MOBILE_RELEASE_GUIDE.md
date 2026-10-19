# LocalBite — Mobile Release & App Store Preparation Guide

**Document Version**: 1.0.0  
**Phase**: Phase 11 — Staging & Release Preparation  
**Target Platforms**: Android (Google Play) & iOS (Apple App Store)  
**Framework**: Expo SDK (React Native) with EAS Build  
**Classification**: Mobile Release Engineering Reference  

---

## 1. Application Identifiers & Build Profiles

| Application | Platform | Package / Bundle Identifier | Version Name | Version Code / Build Number | Deep Link Scheme |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Customer App** | Android | `com.localbite.customer` | `0.1.0` | `1` | `localbite-customer://` |
| **Customer App** | iOS | `com.localbite.customer` | `0.1.0` | `1` | `localbite-customer://` |
| **Rider App** | Android | `com.localbite.rider` | `0.1.0` | `1` | `localbite-rider://` |
| **Rider App** | iOS | `com.localbite.rider` | `0.1.0` | `1` | `localbite-rider://` |

---

## 2. Permissions & Native Declarations

### 2.1 Customer Mobile App (`apps/customer-mobile/app.json`)
- **Android Permissions**:
  - `ACCESS_COARSE_LOCATION` & `ACCESS_FINE_LOCATION`: Required to locate nearby street-food vendors and pinpoint the customer's delivery address on the map.
  - `POST_NOTIFICATIONS`: Android 13+ permission for order status notifications (Accepted, Dispatched, Delivered).
- **iOS InfoPlist**:
  - `NSLocationWhenInUseUsageDescription`: "LocalBite requires access to your location to find nearby authentic street-food vendors and deliver your orders accurately."
  - `UIBackgroundModes`: `["remote-notification"]` for transactional APNs delivery alerts.

### 2.2 Rider Mobile App (`apps/rider-mobile/app.json`)
- **Android Permissions**:
  - `ACCESS_COARSE_LOCATION` & `ACCESS_FINE_LOCATION`: Required for GPS coordinate calculation.
  - `ACCESS_BACKGROUND_LOCATION`: Required to transmit continuous coordinates to customers while in active delivery transit.
  - `FOREGROUND_SERVICE` & `FOREGROUND_SERVICE_LOCATION`: Android 14+ requirement to keep GPS ping service active while app is minimized.
  - `WAKE_LOCK`: Prevents CPU deep-sleep during active dispatch navigation.
- **iOS InfoPlist**:
  - `NSLocationWhenInUseUsageDescription`: "LocalBite Rider requires foreground location access to broadcast delivery offers and guide you to vendor stalls."
  - `NSLocationAlwaysAndWhenInUseUsageDescription`: "LocalBite Rider requires background location to transmit live delivery coordinates to the customer while transit is in progress."
  - `UIBackgroundModes`: `["location", "fetch", "remote-notification"]`.

---

## 3. EAS Build Configurations (`eas.json`)

Both mobile workspaces feature unified `eas.json` build profiles:

1. **`development`**:
   - `developmentClient: true`
   - Connects to local development API (`http://localhost:4000/v1`).
2. **`preview`**:
   - Compiles standalone internal testing APKs (`buildType: "apk"`).
   - Points to Staging API (`https://api.staging.localbite.in/v1`).
   - Intended for internal QA and supervised field testing.
3. **`staging`**:
   - Compiles Android APK and iOS Simulator builds targeting staging infrastructure.
4. **`production`**:
   - Compiles Android App Bundle (`.aab`) for Google Play Store upload.
   - Points to Production API (`https://api.localbite.in/v1`).
   - Requires Google Play Upload Key and Apple Distribution Certificate.

---

## 4. Keystore & Signing Policy

> [!CAUTION]
> Signing keys and certificates must NEVER be committed to the git repository.

- **Android Signing**:
  - Upload Key generated via `keytool`:
    ```bash
    keytool -genkey -v -keystore localbite-release-key.jks -alias localbite-key -keyalg RSA -keysize 2048 -validity 10000
    ```
  - Stored securely in Google Play App Signing with credentials stored in EAS Secrets or private password vault.
- **iOS Signing**:
  - Managed via Apple Developer Portal using App Store Distribution Provisioning Profiles and Distribution Certificates.
  - Fastlane Match or EAS Managed Credentials used for encrypted remote storage.

---

## 5. Google Play & App Store Compliance Checklist

1. **Privacy Policy**: Hosted at `https://localbite.in/privacy` detailing data collection:
   - User identity (Phone number via Firebase OTP).
   - Delivery addresses.
   - Precise GPS coordinates (only during active delivery for riders; only during stall discovery for customers).
2. **Account Deletion Flow**: In-app self-service account deletion required by Apple Guideline 5.1.1(v) and Google Play Data Safety policy. Implemented via `DELETE /v1/auth/me`.
3. **Data Safety Declarations**:
   - Location data is shared only between customer, vendor, and assigned rider for order fulfillment.
   - Zero selling of customer data to third-party ad networks.
   - Financial data (card numbers, UPI VPA) processed exclusively by Razorpay (PCI-DSS Level 1 compliant); never stored on LocalBite servers.
4. **Reviewer Demo Accounts**:
   - Customer review credentials: Phone `+91 99999 00001` with static SMS verification code in staging.
   - Rider review credentials: Phone `+91 99999 00002` with static SMS verification code in staging.
