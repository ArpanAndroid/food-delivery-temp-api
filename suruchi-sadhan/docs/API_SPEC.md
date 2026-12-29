# Suruchi Sadhan — API v1 Specification

- **Base Path:** `{{BASE_URL}}/api/v1` (e.g. `http://localhost:3000/api/v1`)
- **Swagger OpenAPI UI:** `{{BASE_URL}}/api/docs`
- **WebSocket Namespace:** `{{BASE_URL}}/realtime` (Socket.IO; pass JWT in `handshake.auth.token`)
- **Currency Unit:** All money fields end in `Paise` and are **integer paise** (`₹180.00 = 18000`)
- **Coordinates:** GeoJSON `Point` in **`[longitude, latitude]`** order

---

## Standard JSON Response Envelope

**Success (`2xx`):**
```json
{
  "success": true,
  "statusCode": 200,
  "data": { ... },
  "correlationId": "uuid-v4",
  "timestamp": "2027-01-01T00:00:00.000Z"
}
```

**Error (`4xx` / `5xx`):**
```json
{
  "success": false,
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Invalid order transition: PLACED -> DELIVERED",
  "path": "/api/v1/orders/...",
  "correlationId": "uuid-v4",
  "timestamp": "2027-01-01T00:00:00.000Z"
}
```

---

## Endpoints

### Health
- `GET /health` *(Public)* — API + MongoDB readiness

### Auth Rules (JWT Required on Every API Call)
- **Header:** `Authorization: Bearer <accessToken>` is **mandatory** on every endpoint (including restaurants, menu, and reviews).
- **Only exceptions:** `/health`, `/auth/*` (to obtain/refresh/revoke tokens), and `/payments/webhook` (signed by Razorpay HMAC-SHA256).
- **Token uniqueness & expiry:** Every issued `accessToken` has a unique UUID `jti` (`accessTokenId`), `type: "access"`, and expires in **`15m` (`900` seconds)**. Every `refreshToken` is unique, SHA-256-hashed in MongoDB, and rotates on every `POST /auth/refresh` call (presenting an old revoked refresh token invalidates all user sessions).

### Auth (`/auth`)
- `POST /auth/register` *(Public)* — `{ name, phone, email?, password, role? }` → returns `{ tokenType: "Bearer", accessToken, accessTokenId, refreshToken, expiresIn: "15m", expiresInSeconds: 900, user }`
- `POST /auth/login` *(Public)* — `{ identifier (phone or email), password }` → returns same token bundle
- `POST /auth/refresh` *(Public)* — `{ refreshToken }` → revokes old refresh token & issues a brand-new unique `accessToken` (`15m`) + `refreshToken` (`30d`)
- `POST /auth/logout` *(Public)* — `{ refreshToken }` → revokes refresh token
- `POST /auth/send-otp` *(Public, rate-limited)* — provider placeholder (`501` until SMS vendor connected)
- `POST /auth/verify-otp` *(Public, rate-limited)* — provider placeholder (`501` until SMS vendor connected)
- `GET /auth/me` *(Bearer JWT)* — current user profile

### Addresses (`/addresses`)
- `GET /addresses` *(Bearer JWT)*
- `POST /addresses` *(Bearer JWT)* — `{ label?, receiverName, receiverPhone, addressLine, area?, city, state, pincode, lat?, lng?, isDefault? }`
- `PATCH /addresses/:id/default` *(Bearer JWT)*
- `DELETE /addresses/:id` *(Bearer JWT)*

### Restaurants (`/restaurants`)
- `GET /restaurants?lat=&lng=&search=&cuisine=&radiusKm=&page=&limit=` *(Bearer JWT)* — approved restaurants with `2dsphere` nearby filtering
- `GET /restaurants/mine` *(Bearer JWT)* — restaurants linked via `restaurant_members`
- `GET /restaurants/:id` *(Bearer JWT)* — restaurant + operating hours
- `POST /restaurants` *(Bearer JWT)* — submit onboarding (`PENDING` until admin approves)
- `PATCH /restaurants/:id` *(Owner / Manager / Admin)*
- `POST /restaurants/:id/members` *(Owner / Admin)* — `{ userId, role: OWNER|MANAGER|STAFF }`
- `PUT /restaurants/:id/hours` *(Owner / Manager / Admin)* — `{ hours: [{ dayOfWeek, openTime, closeTime, isClosed? }] }`

### Menu (`/restaurants/:restaurantId/...`)
- `GET /restaurants/:restaurantId/menu?categoryId=&isVeg=&availableOnly=` *(Bearer JWT)*
- `POST /restaurants/:restaurantId/menu-categories` *(Member / Admin)*
- `POST /restaurants/:restaurantId/menu-items` *(Member / Admin)* — prices in `pricePaise`
- `PATCH /restaurants/:restaurantId/menu-items/:itemId` *(Member / Admin)*
- `DELETE /restaurants/:restaurantId/menu-items/:itemId` *(Member / Admin)*

### Cart (`/cart`)
- `GET /cart` *(Bearer JWT)* — returns active cart + server-calculated `pricing` in paise
- `POST /cart/items` *(Bearer JWT)* — `{ restaurantId, menuItemId, quantity, replaceCart?, couponCode? }` *(returns `409` if switching restaurants without `replaceCart: true`)*
- `DELETE /cart` *(Bearer JWT)*

### Orders (`/orders`)
- `POST /orders` *(Bearer JWT)* — `{ addressId, paymentMethod: UPI|CARD|WALLET|COD, couponCode?, idempotencyKey? }` — server reloads prices, verifies approval/open/availability, saves immutable snapshots
- `GET /orders/my-orders?page=&limit=` *(Bearer JWT)*
- `GET /orders/restaurant/:restaurantId?status=` *(Member / Admin)*
- `GET /orders/:id` *(Authorized customer, restaurant member, assigned rider, or admin)*
- `GET /orders/:id/tracking` *(Authorized)*
- `PATCH /orders/:id/status` *(Member / Admin)* — validated by `OrderStateService` (`PLACED -> CONFIRMED -> PREPARING -> READY_FOR_PICKUP -> PICKED_UP -> OUT_FOR_DELIVERY -> DELIVERED`)

### Payments (`/payments`)
- `POST /payments/create` *(Bearer JWT)* — `{ orderId, idempotencyKey }`
- `POST /payments/webhook` *(Public, signed)* — verifies `x-razorpay-signature` HMAC-SHA256 against raw request body; idempotent via `x-razorpay-event-id`

### Delivery (`/delivery`)
- `POST /delivery/profile` *(DELIVERY_PARTNER)* — `{ vehicleType, vehicleNumber }`
- `PATCH /delivery/status` *(DELIVERY_PARTNER)* — `{ isAvailable?, lat?, lng? }`
- `GET /delivery/assignments/me` *(DELIVERY_PARTNER)*
- `PATCH /delivery/orders/:orderId/progress` *(Assigned DELIVERY_PARTNER)* — `{ status, otp?, reason?, lat?, lng? }` *(delivery OTP verified on `DELIVERED`; creates commission record)*

### Reviews (`/reviews`)
- `POST /reviews` *(Bearer JWT, delivered orders only)* — `{ orderId, rating, comment? }`
- `GET /reviews/restaurant/:restaurantId` *(Bearer JWT)*

### Admin Operations (`/admin`, RBAC + Audit Logged)
- `GET /admin/dashboard` — KPIs (`gmvPaise`, `totalCommissionPaise`, `totalRestaurantPayablePaise`, counts, `ordersByStatus`)
- `GET /admin/restaurants?approvalStatus=`
- `PATCH /admin/restaurants/:id/approval` — `{ approvalStatus, reason }`
- `GET /admin/users?role=`
- `PATCH /admin/users/:id/status` — `{ status, reason }`
- `GET /admin/delivery-partners`
- `GET /admin/orders?status=&search=`
- `PATCH /admin/orders/:id/override-status` — `{ status, reason }`
- `PATCH /admin/orders/:id/assign-delivery` — `{ deliveryPartnerId? }`
- `GET /admin/coupons` / `POST /admin/coupons`
- `GET /admin/payments`
- `GET /admin/commissions`
- `GET /admin/audit-logs?page=&limit=&action=`

---

## WebSocket Events (`/realtime`)

- Connect with `auth: { token: "<accessToken>" }`
- Emit `join.order` with `<orderId>` to join room `order:<orderId>`
- Server emits: `order.created`, `order.updated`, `delivery.location`

---

## Seeded Nahata Pilot Accounts (`npm run seed`)

| Role | Email | Phone | Password |
|---|---|---|---|
| Super Admin / Admin | `admin@suruchisadhan.in` | `+919000000001` | `password123` |
| Restaurant Owner | `owner@suruchisadhan.in` | `+919000000002` | `password123` |
| Customer | `ananya@example.com` | `+919000000003` | `password123` |
| Delivery Partner | `suman.rider@example.com` | `+919000000004` | `password123` |
| Coupon | `WELCOME50` | — | ₹50 off on ₹199+ |
