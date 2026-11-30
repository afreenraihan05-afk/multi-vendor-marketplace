# MarketHub: Multi-Vendor Marketplace with Escrow Payments

IT-Simplera Solutions, Full Stack Development Internship (Batch 02), Project 02.

Multiple vendors sell on one platform. A buyer can check out items from different vendors in one order. The buyer's money is held by the platform (escrow) and released to the vendor only after the buyer confirms delivery. Refunds and disputes are supported.

**Live demo:** PASTE_YOUR_LIVE_URL_HERE (runs on GitHub Codespaces)

## Tech stack

| Part | Technology |
|---|---|
| Frontend | React, TypeScript, Tailwind CSS, React Router |
| Backend | Node.js, Express, TypeScript, Zod |
| Database | PostgreSQL with Prisma ORM |
| Auth | JWT, bcryptjs password hashing, role-based access (Buyer, Vendor, Admin) |
| Payments | Test payment mode (mock gateway). Stripe PaymentIntent code is included but was not tested live |
| Infrastructure | Docker Compose (PostgreSQL and Redis) |

## Features that are built

- Register and login with three roles: Buyer, Vendor, Admin
- Vendor onboarding with business name, tax ID and bank account placeholder, admin approval endpoint
- Product management: create, edit, delete, archive. A vendor can only access their own products (enforced on the server)
- Admin can view all products, flag or remove them
- Storefront with category chips, name search, sorting (newest, price, popularity), in-stock filter and cursor pagination
- Multi-vendor cart. Checkout groups items by vendor, shows per-vendor totals and the platform fee
- Prices, stock and fees are calculated on the server, never trusted from the client
- Money is stored as integers in minor units (paisa), with a ledger for charges, fees, payouts and refunds
- Order state machine: PENDING, PAID, SHIPPED, DELIVERED, REFUNDED, DISPUTED, CANCELLED. Invalid transitions are rejected, every transition is logged with time and actor, and updates are race-safe
- Escrow flow: payment is held, vendor ships, buyer confirms delivery, payout is scheduled, admin approves the payout
- Refund requests by the buyer, approve or reject by admin (stock is restored and the payout is cancelled on refund)
- Idempotent payment and webhook handling (the same event id is never processed twice)
- Admin dashboard: vendors, disputes, payouts, platform revenue, orders per day, revenue per vendor

## Not built yet (future work)

- Email notifications and BullMQ background jobs (emails, payout scheduling, search index refresh)
- Forgot password flow
- PostgreSQL full-text search (current search uses case-insensitive matching)
- Unit, integration and load tests
- Dockerfiles for the app itself and a production deployment
- Real Stripe Connect split payments (the test payment mode is used for the demo)

## Run locally

Requirements: Node.js 20+, Docker.

```bash
# 1. Start the database and Redis
docker compose up -d db redis

# 2. Backend
cd server
npm install
# create server/.env with the values below, then:
npx prisma migrate dev
npm run dev

# 3. Frontend (new terminal)
cd client
npm install
npm run dev
```

`server/.env`:

```
DATABASE_URL="postgresql://market:market@localhost:5432/market"
REDIS_URL="redis://localhost:6379"
JWT_SECRET="change-this-to-a-long-random-string"
STRIPE_SECRET_KEY="sk_test_xxx"
STRIPE_WEBHOOK_SECRET="whsec_xxx"
PLATFORM_FEE_PERCENT=10
PAYMENT_MODE="mock"
```

The frontend runs on port 5173 and proxies `/api` to the backend on port 4000.

## API overview

| Method | Endpoint | Who | Purpose |
|---|---|---|---|
| POST | /api/auth/register | Public | Register as buyer or vendor |
| POST | /api/auth/login | Public | Login, returns JWT |
| PUT | /api/auth/profile | Logged in | Update name and avatar |
| GET | /api/products | Public | List with search, filters, sort, cursor |
| GET | /api/products/:id | Public | Product details |
| GET | /api/products/vendor/mine | Vendor | Own products only |
| POST | /api/products | Vendor | Create product |
| PUT | /api/products/:id | Vendor | Edit own product |
| PATCH | /api/products/:id/archive | Vendor | Archive own product |
| DELETE | /api/products/:id | Vendor | Delete own product |
| GET | /api/products/admin/all | Admin | All products |
| PATCH | /api/products/admin/:id/flag | Admin | Flag a product |
| DELETE | /api/products/admin/:id | Admin | Remove a product |
| POST | /api/checkout | Buyer | Create order, split by vendor |
| GET | /api/checkout/:id | Buyer | Order details and logs |
| POST | /api/orders/:id/mock-pay | Buyer | Test payment, order becomes PAID |
| GET | /api/orders/mine | Buyer | Own orders |
| GET | /api/orders/vendor/mine | Vendor | Own vendor orders |
| PATCH | /api/orders/vendor/:id/ship | Vendor | Mark shipped |
| POST | /api/orders/:id/confirm-delivery | Buyer | Confirm delivery, schedule payout |
| GET | /api/orders/admin/payouts | Admin | List payouts |
| POST | /api/orders/admin/payouts/:id/approve | Admin | Release payout |
| POST | /api/orders/admin/payouts/:id/reject | Admin | Reject payout |
| POST | /api/refunds/:orderId/request | Buyer | Request refund (order becomes DISPUTED) |
| GET | /api/refunds/admin/disputes | Admin | List disputes |
| POST | /api/refunds/admin/:orderId/approve | Admin | Approve refund |
| POST | /api/refunds/admin/:orderId/reject | Admin | Reject refund |
| GET | /api/admin/users | Admin | All users |
| GET | /api/admin/vendors | Admin | All vendors |
| POST | /api/admin/vendors/:id/approve | Admin | Approve vendor |
| GET | /api/admin/orders | Admin | All orders |
| GET | /api/admin/ledger | Admin | Transaction ledger |
| GET | /api/admin/analytics | Admin | Orders per day, revenue per vendor, fees |
| POST | /api/webhooks/stripe | Stripe | Payment webhook (signature check, idempotent) |

## Project structure

```
client/   React frontend (components, pages, context, services)
server/   Express API (routes, middleware, services, prisma)
docker-compose.yml   PostgreSQL and Redis
```

## Author

Sughra Afreen