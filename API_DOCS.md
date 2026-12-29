# Food Delivery Platform — API Documentation

Complete REST API reference for **Mobile App** (Customer & Delivery Partner), **Restaurant Owners**, and **Admin Panel** integrations.

- **GitHub Repository:** https://github.com/ArpanAndroid/food-delivery-temp-api
- **Backend Stack:** TypeScript, Node.js, Express, Mongoose (MongoDB), JWT, Multer

---

## 1. Base URL & Common Headers

- **Production / Mobile / Admin Panel Base URL (Railway):**
  ```
  https://backend-api-production-63a1bea3.up.railway.app
  ```

| Environment | Base URL |
|---|---|
| Live / Any Network (Railway) | `https://backend-api-production-63a1bea3.up.railway.app` |
| Local PC (browser / Postman / iOS Simulator) | `http://localhost:5000` |
| Android Emulator | `http://10.0.2.2:5000` |

> **Deployment status:** Railway MongoDB is running and the public domain above is assigned. Connect `ArpanAndroid/food-delivery-temp-api` in Railway (`backend-api` service → Settings → Source) to start the live server (and add a strong `JWT_SECRET` in Variables).

### Headers

| Header | Value | When Required |
|---|---|---|
| `Content-Type` | `application/json` | All JSON requests (`POST`, `PATCH`) |
| `Authorization` | `Bearer <jwt_token>` | All protected routes |
| `Content-Type` | `multipart/form-data` | Image upload only (field name: `image`) |

---

## 2. Authentication Rules

There are **two separate JWT account types** (default expiry: `7d`):

1. **`user` token** — issued by `/api/auth/register` or `/api/auth/login`
   - Roles: `customer`, `restaurant_owner`, `admin`
   - Public registration only allows `customer` or `restaurant_owner` (defaults to `customer`).
2. **`delivery_partner` token** — issued by `/api/delivery-auth/register` or `/api/delivery-auth/login`

> **Important:** `GET /api/restaurants` and `GET /api/menu/...` require a valid JWT token (`user` or `delivery_partner`). Log in or register first before loading restaurants or menus.

---

## 3. Demo Seed Accounts

Run inside `backend/` after configuring `MONGODB_URI`:

```bash
npm run seed
```

| Role | Email | Password |
|---|---|---|
| Admin | `admin@foodapp.com` | `password123` |
| Restaurant Owner | `owner@spicegarden.com` | `password123` |
| Customer | `aarav@example.com` | `password123` |
| Delivery Partner | `ravi.delivery@example.com` | `password123` |

*(Change demo passwords before production use.)*

---

## 4. Health Check

### `GET https://backend-api-production-63a1bea3.up.railway.app/health`
- **Auth:** Public
- **Response (`200`):**
```json
{
  "status": "ok",
  "service": "food-delivery-backend-ts"
}
```

---

## 5. Customer / User Auth (`/api/auth`)

### `POST https://backend-api-production-63a1bea3.up.railway.app/api/auth/register`
- **Auth:** Public
- **Body:**
```json
{
  "name": "Aarav Sharma",
  "email": "user@example.com",
  "password": "password123",
  "phone": "+91-9123456780",
  "role": "customer",
  "addresses": [
    {
      "label": "Home",
      "street": "42 MG Road",
      "city": "Bengaluru",
      "state": "Karnataka",
      "postalCode": "560001",
      "coordinates": { "lat": 12.9716, "lng": 77.5946 },
      "isDefault": true
    }
  ]
}
```
*(Required: `name`, `email`, `password` min 6 chars, `phone`. `role` optional: `customer` \| `restaurant_owner`. `addresses` optional.)*
- **Response (`201`):** `{ "message": "User registered successfully", "token": "<jwt>", "user": { "id", "name", "email", "phone", "role", "addresses" } }`

### `POST https://backend-api-production-63a1bea3.up.railway.app/api/auth/login`
- **Auth:** Public
- **Body:**
```json
{
  "email": "aarav@example.com",
  "password": "password123"
}
```
- **Response (`200`):** `{ "message": "Login successful", "token": "<jwt>", "user": { "id", "name", "email", "phone", "role", "addresses" } }`

### `GET https://backend-api-production-63a1bea3.up.railway.app/api/auth/me`
- **Auth:** User JWT
- **Response (`200`):** `{ "user": { ... } }`

### `POST https://backend-api-production-63a1bea3.up.railway.app/api/auth/addresses`
- **Auth:** User JWT
- **Body:**
```json
{
  "label": "Work",
  "street": "100 Indiranagar Rd",
  "city": "Bengaluru",
  "state": "Karnataka",
  "postalCode": "560038",
  "coordinates": { "lat": 12.9784, "lng": 77.6408 },
  "isDefault": false
}
```
*(Required: `street`, `city`)*
- **Response (`201`):** `{ "message": "Address added", "addresses": [ ... ] }`

---

## 6. Delivery Partner Auth (`/api/delivery-auth`)

### `POST https://backend-api-production-63a1bea3.up.railway.app/api/delivery-auth/register`
- **Auth:** Public
- **Body:**
```json
{
  "name": "Ravi Kumar",
  "email": "rider@example.com",
  "password": "password123",
  "phone": "+91-9988776655",
  "vehicleType": "bike",
  "vehicleNumber": "KA-01-AB-1234"
}
```
*(Required: `name`, `email`, `password`, `phone`, `vehicleNumber`. `vehicleType`: `bike` \| `scooter` \| `bicycle` \| `car`)*
- **Response (`201`):** `{ "message": "Delivery partner registered successfully", "token": "<jwt>", "partner": { ... } }`

### `POST https://backend-api-production-63a1bea3.up.railway.app/api/delivery-auth/login`
- **Auth:** Public
- **Body:**
```json
{
  "email": "ravi.delivery@example.com",
  "password": "password123"
}
```
- **Response (`200`):** `{ "message": "Delivery partner login successful", "token": "<jwt>", "partner": { ... } }`

### `GET https://backend-api-production-63a1bea3.up.railway.app/api/delivery-auth/me`
- **Auth:** Delivery Partner JWT
- **Response (`200`):** `{ "partner": { ... } }`

### `PATCH https://backend-api-production-63a1bea3.up.railway.app/api/delivery-auth/status`
- **Auth:** Delivery Partner JWT
- **Body:**
```json
{
  "isAvailable": true,
  "lat": 12.975,
  "lng": 77.62
}
```
- **Response (`200`):** `{ "message": "Delivery partner status updated", "partner": { ... } }`

---

## 7. Restaurants (`/api/restaurants`)

### `GET https://backend-api-production-63a1bea3.up.railway.app/api/restaurants`
- **Auth:** Any JWT (`user` or `delivery_partner`)
- **Query Params (optional):** `search`, `cuisine`, `isOpen` (`true` \| `false`)
- **Response (`200`):** `{ "count": 1, "restaurants": [ ... ] }`

### `GET https://backend-api-production-63a1bea3.up.railway.app/api/restaurants/:id`
- **Auth:** Any JWT
- **Response (`200`):** `{ "restaurant": { ... }, "menuItems": [ ... ] }`

### `POST https://backend-api-production-63a1bea3.up.railway.app/api/restaurants`
- **Auth:** `restaurant_owner` or `admin` JWT
- **Body:**
```json
{
  "name": "Spice Garden Kitchen",
  "description": "Authentic Indian cuisine",
  "cuisine": ["Indian", "Biryani"],
  "address": {
    "street": "100 Indiranagar 100ft Rd",
    "city": "Bengaluru",
    "state": "Karnataka",
    "postalCode": "560038",
    "coordinates": { "lat": 12.9784, "lng": 77.6408 }
  },
  "phone": "+91-80-41234567",
  "email": "contact@spicegarden.com",
  "deliveryTimeEstimateMins": 30,
  "imageUrl": "/uploads/example.jpg"
}
```
*(Required: `name`, `address.street`, `address.city`, `phone`)*
- **Response (`201`):** `{ "message": "Restaurant created", "restaurant": { ... } }`

### `PATCH https://backend-api-production-63a1bea3.up.railway.app/api/restaurants/:id`
- **Auth:** Owner of restaurant or `admin` JWT
- **Body:** Any updatable fields above plus `isOpen` (`boolean`).
- **Response (`200`):** `{ "message": "Restaurant updated", "restaurant": { ... } }`

---

## 8. Menu Items (`/api/menu`)

### `GET https://backend-api-production-63a1bea3.up.railway.app/api/menu/restaurant/:restaurantId`
- **Auth:** Any JWT
- **Query Params (optional):** `category`, `isVeg` (`true` \| `false`), `availableOnly` (`true`)
- **Response (`200`):** `{ "count": 3, "items": [ ... ] }`

### `GET https://backend-api-production-63a1bea3.up.railway.app/api/menu/:id`
- **Auth:** Any JWT
- **Response (`200`):** `{ "item": { ... } }`

### `POST https://backend-api-production-63a1bea3.up.railway.app/api/menu`
- **Auth:** Owner of restaurant or `admin` JWT
- **Body:**
```json
{
  "restaurantId": "<restaurant_id>",
  "name": "Paneer Butter Masala",
  "description": "Cottage cheese cubes in rich tomato gravy.",
  "category": "Main Course",
  "price": 280,
  "discountPrice": 250,
  "isVeg": true,
  "isAvailable": true,
  "preparationTimeMins": 15,
  "imageUrl": "/uploads/paneer.jpg",
  "tags": ["bestseller", "creamy"]
}
```
*(Required: `restaurantId`, `name`, `category`, `price`)*
- **Response (`201`):** `{ "message": "Menu item created", "item": { ... } }`

### `PATCH https://backend-api-production-63a1bea3.up.railway.app/api/menu/:id`
- **Auth:** Owner of restaurant or `admin` JWT
- **Body:** Any updatable fields above.
- **Response (`200`):** `{ "message": "Menu item updated", "item": { ... } }`

### `DELETE https://backend-api-production-63a1bea3.up.railway.app/api/menu/:id`
- **Auth:** Owner of restaurant or `admin` JWT
- **Response (`200`):** `{ "message": "Menu item deleted" }`

---

## 9. Orders & Live Tracking (`/api/orders`)

**Order status values:**
`placed` → `confirmed` → `preparing` → `ready_for_pickup` → `picked_up` → `out_for_delivery` → `delivered` (or `cancelled`)

### `POST https://backend-api-production-63a1bea3.up.railway.app/api/orders`
- **Auth:** User JWT
- **Body:**
```json
{
  "restaurantId": "<restaurant_id>",
  "items": [
    { "menuItemId": "<menu_item_id>", "quantity": 2 }
  ],
  "deliveryAddress": {
    "label": "Home",
    "street": "42 MG Road",
    "city": "Bengaluru",
    "state": "Karnataka",
    "postalCode": "560001",
    "coordinates": { "lat": 12.9716, "lng": 77.5946 }
  },
  "paymentMethod": "upi",
  "deliveryFee": 30
}
```
*(Required: `restaurantId`, non-empty `items`, `deliveryAddress.street`, `deliveryAddress.city`. `paymentMethod`: `cash_on_delivery` \| `card` \| `upi` \| `wallet`)*
- **Response (`201`):** `{ "message": "Order placed successfully", "order": { ... } }`

### `GET https://backend-api-production-63a1bea3.up.railway.app/api/orders/history`
- **Auth:** User JWT
- **Query Params (optional):** `status`
- **Response (`200`):** `{ "count": 1, "orders": [ ... ] }`

### `GET https://backend-api-production-63a1bea3.up.railway.app/api/orders/track/:id`
- **Auth:** User JWT
- **Path Param `:id`:** Accepts MongoDB `_id` **or** order number (e.g. `ORD-...`)
- **Response (`200`):** `{ "orderNumber", "status", "estimatedDeliveryTime", "deliveredAt", "deliveryPartner", "trackingHistory", "order" }`

### `PATCH https://backend-api-production-63a1bea3.up.railway.app/api/orders/:id/restaurant-status`
- **Auth:** Owner of restaurant or `admin` JWT
- **Body:** `{ "status": "confirmed", "note": "Accepted by kitchen" }`
- **Allowed `status`:** `confirmed` \| `preparing` \| `ready_for_pickup` \| `cancelled`
- **Response (`200`):** `{ "message": "Order status updated", "order": { ... } }`

### `PATCH https://backend-api-production-63a1bea3.up.railway.app/api/orders/:id/assign-delivery`
- **Auth:** `restaurant_owner` or `admin` JWT
- **Body:** `{ "deliveryPartnerId": "<partner_id>" }` *(optional — auto-assigns an available partner if omitted)*
- **Response (`200`):** `{ "message": "Delivery partner assigned", "order": { ... } }`

### `GET https://backend-api-production-63a1bea3.up.railway.app/api/orders/delivery/my-orders`
- **Auth:** Delivery Partner JWT
- **Query Params (optional):** `status`
- **Response (`200`):** `{ "count": 1, "orders": [ ... ] }`

### `PATCH https://backend-api-production-63a1bea3.up.railway.app/api/orders/:id/delivery-status`
- **Auth:** Assigned Delivery Partner JWT
- **Body:**
```json
{
  "status": "out_for_delivery",
  "note": "Heading to customer",
  "lat": 12.975,
  "lng": 77.62
}
```
- **Allowed `status`:** `picked_up` \| `out_for_delivery` \| `delivered` *(marking `delivered` sets `paymentStatus: "paid"` and frees the partner)*
- **Response (`200`):** `{ "message": "Delivery status updated", "order": { ... } }`

---

## 10. Images (`/api/images` & `/uploads`)

- **Allowed formats:** JPEG, PNG, WebP, GIF
- **Max file size:** `5 MB`
- **Multipart field name:** `image`

### `POST https://backend-api-production-63a1bea3.up.railway.app/api/images/upload`
- **Auth:** Any JWT
- **Form Data:**
  - `image` *(file, required)*
  - `category` *(optional: `menu_item` \| `restaurant` \| `profile` \| `delivery_proof` \| `general`)*
  - `relatedId` *(optional ObjectId string)*
- **Response (`201`):** `{ "message": "Image uploaded successfully", "image": { ..., "url": "/uploads/...", "fullUrl": "https://.../uploads/..." } }`

### `GET https://backend-api-production-63a1bea3.up.railway.app/api/images`
- **Auth:** Any JWT
- **Query Params (optional):** `category`, `relatedId`, `page` (default `1`), `limit` (default `20`, max `100`)
- **Response (`200`):** `{ "total", "page", "limit", "totalPages", "images": [ ... ] }`

### `GET https://backend-api-production-63a1bea3.up.railway.app/api/images/:id`
- **Auth:** Any JWT
- **Response (`200`):** `{ "image": { ..., "fullUrl" } }`

### `DELETE https://backend-api-production-63a1bea3.up.railway.app/api/images/:id`
- **Auth:** Uploader or `admin` JWT
- **Response (`200`):** `{ "message": "Image deleted successfully" }`

### `GET https://backend-api-production-63a1bea3.up.railway.app/uploads/:filename`
- **Auth:** Public
- Serves the uploaded static file. *(Note: on ephemeral cloud hosts without persistent disks, local uploads reset on restart.)*

---

## 11. Admin Panel APIs (`/api/admin`)

All routes under `/api/admin` require an **`admin` role JWT**.

| Method | Full URL | Query / Body | Description |
|---|---|---|---|
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/admin/stats` | — | Returns `totalUsers`, `totalRestaurants`, `totalMenuItems`, `totalDeliveryPartners`, `totalOrders`, `totalRevenue`, `ordersByStatus` |
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/admin/users` | `?role=customer\|restaurant_owner\|admin` | List users |
| `PATCH` | `https://backend-api-production-63a1bea3.up.railway.app/api/admin/users/:id/toggle-active` | `{ "isActive": true\|false }` *(toggles if omitted)* | Activate or deactivate user |
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/admin/delivery-partners` | `?isAvailable=true\|false` | List delivery partners |
| `GET` | `https://backend-api-production-63a1bea3.up.railway.app/api/admin/orders` | `?status=&restaurantId=` | List all orders with populated user/restaurant/partner |
| `PATCH` | `https://backend-api-production-63a1bea3.up.railway.app/api/admin/orders/:id/status` | `{ "status": "<order_status>", "note": "..." }` | Update any order status |
| `PATCH` | `https://backend-api-production-63a1bea3.up.railway.app/api/admin/orders/:id/assign-delivery` | `{ "deliveryPartnerId": "<id>" }` *(optional)* | Assign delivery partner |

---

## 12. Database Collections (MongoDB)

| Model / Collection | Key Fields |
|---|---|
| `User` | `name`, `email` (unique), `password` (bcrypt), `phone`, `role`, `addresses[]`, `isActive` |
| `Restaurant` | `name`, `description`, `cuisine[]`, `address`, `phone`, `rating`, `deliveryTimeEstimateMins`, `isOpen`, `imageUrl`, `ownerId` |
| `MenuItem` | `restaurantId`, `name`, `description`, `category`, `price`, `discountPrice`, `isVeg`, `isAvailable`, `preparationTimeMins`, `imageUrl`, `tags[]` |
| `DeliveryPartner` | `name`, `email` (unique), `password` (bcrypt), `phone`, `vehicleType`, `vehicleNumber`, `isAvailable`, `isVerified`, `currentLocation`, `activeOrderId` |
| `Order` | `orderNumber` (unique), `userId`, `restaurantId`, `deliveryPartnerId`, `items[]`, `itemsSubtotal`, `deliveryFee`, `totalAmount`, `deliveryAddress`, `paymentMethod`, `paymentStatus`, `status`, `trackingHistory[]` |
| `Image` | `filename` (unique), `originalName`, `mimeType`, `size`, `url`, `category`, `uploadedBy`, `uploadedByType`, `relatedId` |

---

## 13. Common Error Codes

| Status | Meaning |
|---|---|
| `400` | Validation error, missing fields, invalid ID, upload error, or closed restaurant |
| `401` | Missing, invalid, or expired JWT token |
| `403` | Insufficient role/permissions or deactivated account |
| `404` | Resource or route not found |
| `409` | Duplicate unique field (e.g., email already registered) |
| `500` | Internal server error |
