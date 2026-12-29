# Suruchi Sadhan — Multi-Restaurant Food Delivery Platform

Production-structured MVP scaffold implementing the **Suruchi Sadhan Backend Development Blueprint v1.0** and **Complete A-to-Z Project Blueprint v1.0** (Hyperlocal launch: Nahata, West Bengal, India).

> Your earlier Express prototype (`backend/`, `mobile/`, `admin-panel/`) is kept untouched. This folder holds the full blueprint-aligned **NestJS + MongoDB Atlas + React Admin Web** architecture.

## Structure

```
suruchi-sadhan/
├── backend/       # NestJS + TypeScript Modular Monolith (/api/v1, Swagger, Socket.IO, Razorpay-ready)
├── admin-web/     # React + TypeScript + Vite Operations Dashboard
└── docs/          # API v1 & Architecture Reference (API_SPEC.md)
```

## Key Blueprint Rules Implemented

- **API prefix:** `/api/v1` with Swagger OpenAPI docs at `/api/docs`
- **Money as integer paise:** `₹180.00 = 18000` (never floating point)
- **Geospatial:** GeoJSON `Point` coordinates in `[longitude, latitude]` order with `2dsphere` index
- **Auth & Sessions:** Short-lived JWT access token (`15m`) + rotating, revocable refresh token (`30d`, SHA-256 hash stored in DB) + Phone OTP endpoints ready
- **RBAC + Ownership:** `CUSTOMER`, `RESTAURANT_OWNER`, `RESTAURANT_STAFF`, `DELIVERY_PARTNER`, `SUPPORT`, `OPS_MANAGER`, `FINANCE`, `ADMIN`, `SUPER_ADMIN`
- **Single-restaurant cart:** One active cart per customer, enforced to one restaurant
- **Authoritative backend pricing:** Checkout reloads menu prices, availability, delivery radius, coupon & taxes from MongoDB — ignores client-supplied totals
- **Order State Machine (`OrderStateService`):** Strict transition validation + immutable order/address snapshots + separate `paymentStatus` & `orderStatus`
- **Idempotency & Webhooks:** `idempotencyKey` on checkout & payments; Razorpay raw-body HMAC-SHA256 webhook verification
- **Audit Logs:** Immutable `audit_logs` records for admin approvals, overrides, refunds, and financial changes
- **Realtime:** JWT-authenticated Socket.IO rooms scoped per order, restaurant, and delivery partner

## Quick Start

### 1. Backend (`suruchi-sadhan/backend/`)
```bash
cd suruchi-sadhan/backend
cp .env.example .env      # configure MONGODB_URI, JWT secrets, Razorpay keys
npm install
npm run seed              # optional: loads Nahata demo accounts, restaurant, menu & coupon
npm run start:dev
```
- API: `http://localhost:3000/api/v1`
- Health: `http://localhost:3000/api/v1/health`
- Swagger Docs: `http://localhost:3000/api/docs`

### 2. Admin Web (`suruchi-sadhan/admin-web/`)
```bash
cd suruchi-sadhan/admin-web
cp .env.example .env      # set VITE_API_URL=http://localhost:3000/api/v1
npm install
npm run dev
```

### 3. Docker (API + MongoDB local stack)
```bash
cd suruchi-sadhan/backend
docker compose up --build
```
