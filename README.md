# Food Delivery Platform (TypeScript + Node.js + MongoDB)

This workspace is organized into three separated TypeScript folders:

1. **`backend/`** — TypeScript + Node.js + Express + Mongoose (MongoDB) REST API
2. **`mobile/`** — TypeScript API client for Customer & Delivery Partner mobile apps
3. **`admin-panel/`** — TypeScript API client for the Admin Panel & Restaurant Management dashboard

## 1. Backend (`backend/`)
- **MongoDB Models (`backend/src/models/`)**:
  - `User.ts` — Customer, Restaurant Owner, and Admin registration & login
  - `Restaurant.ts` — Restaurant name, cuisine, address, open status, owner link
  - `MenuItem.ts` — Menu items with price, discount price, category, veg/non-veg, availability
  - `DeliveryPartner.ts` — Delivery app login, vehicle info, availability, live `{ lat, lng }`
  - `Order.ts` — Order placement, order history, delivery status, and `trackingHistory`
- **Routes (`backend/src/routes/`)**:
  - Mobile & Public: `/api/auth`, `/api/restaurants`, `/api/menu`, `/api/delivery-auth`, `/api/orders`, `/api/images`
  - Static Uploaded Files: `/uploads/<filename>`
  - Admin Panel: `/api/admin` (`/stats`, `/users`, `/delivery-partners`, `/orders`)

### Running the Backend
```bash
cd backend
npm install
# copy .env.example to .env and configure MONGODB_URI + JWT_SECRET
npm run seed
npm run dev
```

## 2. Mobile API Client (`mobile/`)
Provides typed classes (`MobileApiClient`, `CustomerMobileApi`, `DeliveryPartnerMobileApi`) for:
- Customer registration/login, address management, browsing restaurants & menus, placing orders, order history, and live order tracking.
- Delivery partner registration/login, availability & GPS location updates, assigned orders, and delivery status updates (`picked_up`, `out_for_delivery`, `delivered`).

## 3. Admin Panel API Client (`admin-panel/`)
Provides `AdminPanelApi` for:
- Admin login & dashboard analytics (`/api/admin/stats`)
- User listing & activation toggles
- Restaurant & menu item CRUD
- Delivery partner listing & order assignment
- Order listing & status management
