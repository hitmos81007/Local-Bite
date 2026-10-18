# LocalBite — Live Tracking, Telemetry & Geospatial Architecture

## 1. Overview & Telemetry Philosophy

The **LocalBite Live Tracking Architecture** provides truthful, privacy-preserving tracking of delivery partners for customers and platform controllers.

### Non-Negotiable Tracking Rules
1. **Zero Fabricated Movements**: The application strictly refuses to animate fake delivery partner icons along simulated routes. Coordinates displayed are derived exclusively from actual sensor updates reported by the partner's device.
2. **Role-Scoped Access Control**:
   - A customer can observe telemetry *only* for their own active order while in state `ASSIGNED`, `ARRIVED_PICKUP`, `PICKED_UP`, or `ARRIVED_DROPOFF`.
   - Once an order reaches `DELIVERED` or `CANCELLED`, tracking access terminates immediately.
   - Customers cannot query raw fleet positions or track unrelated riders.
3. **Honest Stale Detection**: If a partner's device fails to transmit coordinates for more than 120 seconds (e.g. cellular dead zone or battery optimization), the customer UI explicitly shows a status warning:
   `"⚠️ GPS telemetry temporarily delayed (>2m)"`.

---

## 2. Geospatial Storage & Ingestion Pipeline

### Data Models
- **`Rider` Model (Latest-Known Operational Position)**:
  - `currentLatitude`: Float
  - `currentLongitude`: Float
  - `currentHeading`: Float (degrees)
  - `currentSpeed`: Float (m/s)
  - `lastLocationAt`: DateTime
  - Updates occur via `POST /v1/rider/location`.
- **`DeliveryLocationLog` Model (Historical Audit Traces)**:
  - `id`: UUID
  - `taskId`: UUID (Foreign Key to `DeliveryTask`)
  - `latitude`: Float
  - `longitude`: Float
  - `accuracy`: Float (meters)
  - `heading`: Float
  - `speed`: Float
  - `recordedAt`: DateTime
  - Configured with a 30-day operational retention policy.

---

## 3. Realtime Tracking Ingestion & Streaming Endpoints

### 1. Ingestion Endpoint
- `POST /v1/rider/location`
- Headers: `Authorization: Bearer {rider_id_token}`
- Body:
  ```json
  {
    "latitude": 12.9352,
    "longitude": 77.6245,
    "accuracy": 10.0,
    "heading": 90.0,
    "speed": 0.0,
    "timestamp": "2026-10-18T19:00:00.000Z"
  }
  ```
- Validates latitude in $[-90, 90]$, longitude in $[-180, 180]$, accuracy $\le 100$ meters.
- Updates rider's latest coordinates and logs point to active task trace.

### 2. Customer Polling & SSE Stream
- `GET /v1/orders/:id/tracking`:
  - Returns canonical `CustomerOrderTrackingDto`.
  - Exposes masked partner phone: `+919876543210` $\to$ `+91987*** **210`.
  - Exposes customer Delivery OTP: `"7482"`.
  - Exposes `isLocationStale` boolean flag ($>120\text{s}$).
- `GET /v1/orders/:id/tracking/stream`:
  - Server-Sent Events (SSE) channel scoped strictly to authenticated customer.
  - Emits telemetry updates with 25-second keep-alive ping.

---

## 4. Routing & ETA Provider Abstraction

Routing calculations are encapsulated behind `RoutingProvider`:
- **Primary Provider**: Google Maps Platform Directions & Distance Matrix APIs.
- **Resilient Fallback**: Spherical Haversine calculation with local urban street tortuosity factor:
  $$\text{EffectiveDistance} = \text{HaversineDistance}(\text{PointA}, \text{PointB}) \times 1.35$$
  $$\text{EstimatedDurationSecs} = \frac{\text{EffectiveDistance}}{20\text{ km/h}} \times 3600$$
- Fallback results are labeled with `isRouteAware: false` and `provider: 'geospatial_fallback'`. The UI does not misrepresent straight-line proximity as guaranteed road navigation.
