# Suruchi Sadhan — Complete API List (v1)

- **Main Server Base URL:** `https://backend-api-production-63a1bea3.up.railway.app/api/v1`
- **Swagger OpenAPI Docs:** `https://backend-api-production-63a1bea3.up.railway.app/api/docs`
- **WebSocket Namespace:** `https://backend-api-production-63a1bea3.up.railway.app/realtime`
- **GitHub Source (`main`):** https://github.com/ArpanAndroid/food-delivery-temp-api/tree/main/suruchi-sadhan
- **Currency:** All money fields end in `Paise` (integer paise: `₹180.00 = 18000`)
- **Coordinates:** GeoJSON order `[longitude, latitude]`

---

## Authentication Rules

- **Header on every API call:** `Authorization: Bearer <accessToken>`
- **Access Token:** Unique UUID `jti`, `type: "access"`, expires in **`15m` (`900` seconds)**
- **Refresh Token:** Unique UUID `tokenId`/`jti`, `type: "refresh"`, expires in **`30d`**, rotated on every `POST /auth/refresh`
- **Only routes exempt from user JWT:**
  - `GET /api/v1/health` (container readiness check)
  - `POST /api/v1/auth/register`, `/login`, `/refresh`, `/logout`, `/send-otp`, `/verify-otp`
  - `POST /api/v1/payments/webhook` (signed by Razorpay HMAC-SHA256)

### Standard Response Envelope

**Success:**
```json
{
  "success": true,
  "statusCode": 200,
  "data": {},
  "correlationId": "uuid",
  "timestamp": "2027-01-01T00:00:00.000Z"
}
```

**Error:**
```json
{
  "success": false,
  "statusCode": 401,
  "error": "Unauthorized",
  "message": "Unauthorized",
  "path": "/api/v1/restaurants",
  "correlationId": "uuid",
  "timestamp": "2027-01-01T00:00:00.000Z"
}
```

---

## Full API List (All Endpoints)

### 1. Health

| Method | Full URL | Auth | Status |
|---|---|---|---|
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/health` | Public | `200` |

### 2. Auth & Unique JWT Token Lifecycle

| Method | Full URL | Auth | Request Body | Status |
|---|---|---|---|---|
| `POST` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/auth/register` | Public | `{ name, phone, email?, password, role? }` | `201` / `400` / `409` |
| `POST` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/auth/login` | Public | `{ identifier, password }` | `201` / `401` / `403` |
| `POST` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/auth/refresh` | Public | `{ refreshToken }` | `201` / `401` |
| `POST` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/auth/logout` | Public | `{ refreshToken }` | `201` |
| `POST` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/auth/send-otp` | Public | `{ phone }` | `501` *(SMS provider pending)* |
| `POST` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/auth/verify-otp` | Public | `{ phone, otp }` | `501` *(SMS provider pending)* |
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/auth/me` | Bearer JWT | — | `200` / `401` |

### 3. Customer Addresses

| Method | Full URL | Auth | Request Body | Status |
|---|---|---|---|---|
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/addresses` | Bearer JWT | — | `200` / `401` |
| `POST` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/addresses` | Bearer JWT | `{ label?, receiverName, receiverPhone, addressLine, area?, city, state, pincode, lat?, lng?, isDefault? }` | `201` / `400` |
| `PATCH` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/addresses/:id/default` | Bearer JWT | — | `200` / `401` |
| `DELETE` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/addresses/:id` | Bearer JWT | — | `200` / `401` |

### 4. Restaurants

| Method | Full URL | Auth | Query / Body | Status |
|---|---|---|---|---|
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/restaurants` | Bearer JWT | `?lat=&lng=&search=&cuisine=&radiusKm=&page=&limit=` | `200` / `401` |
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/restaurants/mine` | Bearer JWT | — | `200` / `401` |
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/restaurants/:id` | Bearer JWT | — | `200` / `404` |
| `POST` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/restaurants` | Bearer JWT | `{ name, phone, address: { line1, area?, city, state, pincode }, lat, lng, description?, cuisines?, deliveryRadiusKm?, minOrderPaise?, avgPrepMinutes?, fssaiNumber? }` | `201` / `400` |
| `PATCH` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/restaurants/:id` | Owner / Manager / Admin | Updatable restaurant fields + `isOpen?` | `200` / `403` / `404` |
| `POST` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/restaurants/:id/members` | Owner / Admin | `{ userId, role: OWNER\|MANAGER\|STAFF }` | `201` / `403` |
| `PUT` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/restaurants/:id/hours` | Owner / Manager / Admin | `{ hours: [{ dayOfWeek, openTime, closeTime, isClosed? }] }` | `200` / `403` |

### 5. Menu Categories & Items

| Method | Full URL | Auth | Query / Body | Status |
|---|---|---|---|---|
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/restaurants/:restaurantId/menu` | Bearer JWT | `?categoryId=&isVeg=&availableOnly=` | `200` / `401` |
| `POST` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/restaurants/:restaurantId/menu-categories` | Member / Admin | `{ name, sortOrder? }` | `201` / `403` |
| `POST` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/restaurants/:restaurantId/menu-items` | Member / Admin | `{ categoryId, name, pricePaise, description?, discountPricePaise?, imageUrl?, isVeg?, isAvailable?, preparationTimeMinutes?, tags? }` | `201` / `403` / `404` |
| `PATCH` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/restaurants/:restaurantId/menu-items/:itemId` | Member / Admin | Partial item fields | `200` / `403` / `404` |
| `DELETE` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/restaurants/:restaurantId/menu-items/:itemId` | Member / Admin | — | `200` / `403` / `404` |

### 6. Cart (Single-Restaurant Enforced)

| Method | Full URL | Auth | Request Body | Status |
|---|---|---|---|---|
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/cart` | Bearer JWT | — | `200` / `401` |
| `POST` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/cart/items` | Bearer JWT | `{ restaurantId, menuItemId, quantity, replaceCart?, couponCode? }` | `201` / `400` / `409` |
| `DELETE` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/cart` | Bearer JWT | — | `200` / `401` |

### 7. Orders & Tracking

| Method | Full URL | Auth | Query / Body | Status |
|---|---|---|---|---|
| `POST` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/orders` | Bearer JWT | `{ addressId, paymentMethod: UPI\|CARD\|WALLET\|COD, couponCode?, idempotencyKey? }` | `201` / `400` / `404` |
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/orders/my-orders` | Bearer JWT | `?page=&limit=` | `200` / `401` |
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/orders/restaurant/:restaurantId` | Member / Admin | `?status=` | `200` / `403` |
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/orders/:id` | Authorized | `:id` = ObjectId or `SS-...` | `200` / `403` / `404` |
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/orders/:id/tracking` | Authorized | — | `200` / `403` / `404` |
| `PATCH` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/orders/:id/status` | Member / Admin | `{ status, reason? }` | `200` / `400` / `403` |

### 8. Payments (Razorpay-Ready)

| Method | Full URL | Auth | Request Body / Header | Status |
|---|---|---|---|---|
| `POST` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/payments/create` | Bearer JWT | `{ orderId, idempotencyKey }` | `201` / `400` / `404` |
| `POST` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/payments/webhook` | HMAC Signature | Header: `x-razorpay-signature`, `x-razorpay-event-id` | `201` / `401` |

### 9. Delivery Partner

| Method | Full URL | Auth | Request Body | Status |
|---|---|---|---|---|
| `POST` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/delivery/profile` | `DELIVERY_PARTNER` | `{ vehicleType: BIKE\|SCOOTER\|BICYCLE\|CAR, vehicleNumber }` | `201` / `403` |
| `PATCH` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/delivery/status` | `DELIVERY_PARTNER` | `{ isAvailable?, lat?, lng? }` | `200` / `404` |
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/delivery/assignments/me` | `DELIVERY_PARTNER` | — | `200` / `403` |
| `PATCH` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/delivery/orders/:orderId/progress` | Assigned Rider | `{ status, otp?, reason?, lat?, lng? }` | `200` / `400` / `403` |

### 10. Reviews

| Method | Full URL | Auth | Request Body | Status |
|---|---|---|---|---|
| `POST` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/reviews` | Bearer JWT | `{ orderId, rating: 1..5, comment? }` | `201` / `400` / `404` |
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/reviews/restaurant/:restaurantId` | Bearer JWT | — | `200` / `401` |

### 11. Admin Operations Panel (RBAC + Audit Logged)

| Method | Full URL | Roles | Query / Body | Status |
|---|---|---|---|---|
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/admin/dashboard` | Admin Roles | — | `200` / `403` |
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/admin/restaurants` | Admin Roles | `?approvalStatus=` | `200` / `403` |
| `PATCH` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/admin/restaurants/:id/approval` | Ops / Admin / Super | `{ approvalStatus, reason }` | `200` / `404` |
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/admin/users` | Admin Roles | `?role=` | `200` / `403` |
| `PATCH` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/admin/users/:id/status` | Admin / Super | `{ status: ACTIVE\|SUSPENDED\|DELETED, reason }` | `200` / `404` |
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/admin/delivery-partners` | Admin Roles | — | `200` / `403` |
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/admin/orders` | Admin Roles | `?status=&search=` | `200` / `403` |
| `PATCH` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/admin/orders/:id/override-status` | Ops / Admin / Super | `{ status, reason }` | `200` / `400` / `404` |
| `PATCH` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/admin/orders/:id/assign-delivery` | Ops / Admin / Super | `{ deliveryPartnerId? }` | `200` / `404` |
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/admin/coupons` | Admin Roles | — | `200` / `403` |
| `POST` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/admin/coupons` | Ops / Admin / Super | `{ code, type, value, minOrderPaise?, maxDiscountPaise?, usageLimit?, validFrom, validUntil, isActive? }` | `201` / `409` |
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/admin/payments` | Finance / Admin / Super | — | `200` / `403` |
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/admin/commissions` | Finance / Admin / Super | — | `200` / `403` |
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/v1/admin/audit-logs` | Admin Roles | `?page=&limit=&action=` | `200` / `403` |

---

## Demo Seed Accounts (`npm run seed`)

| Role | Email | Phone | Password |
|---|---|---|---|
| Super Admin / Admin | `admin@suruchisadhan.in` | `+919000000001` | `password123` |
| Restaurant Owner | `owner@suruchisadhan.in` | `+919000000002` | `password123` |
| Customer | `ananya@example.com` | `+919000000003` | `password123` |
| Delivery Partner | `suman.rider@example.com` | `+919000000004` | `password123` |
