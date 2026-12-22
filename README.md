# Matir Swad — Homemade & Organic Pantry E-Commerce Platform

Full-stack e-commerce platform for an artisanal Bangladeshi homemade food brand built with React, Vite, Tailwind CSS, Node.js, Express, and Mongoose/MongoDB (with automatic local persistent JSON fallback when `MONGODB_URI` is unset).

## Quick Start

1. Configure environment variables in `.env` (see `.env.example`):
   - `MONGODB_URI`: MongoDB Atlas or local MongoDB connection string (optional in local preview).
   - `JWT_SECRET`: Secret used to sign Bearer JWT tokens.
   - `ADMIN_PASSCODE`: Optional server-side passcode for claiming/logging into the Admin Portal.
   - Payment gateway keys (`BKASH_APP_KEY`, `NAGAD_MERCHANT_ID`, `SSLCOMMERZ_STORE_ID`, etc.) when enabling online gateways alongside Cash on Delivery.
2. Install dependencies: `npm install`
3. Development server (port 3000): `npm run dev`
4. Production build & run:
   - `npm run build`
   - `NODE_ENV=production npm start`

## Core REST API Endpoints

### Authentication & Account
- `GET /api/auth/admin-status` — Check whether an administrator account has been claimed.
- `POST /api/auth/claim-admin` — One-time bootstrap endpoint to create the primary admin account.
- `POST /api/auth/register` — Register a customer account (supports referral bonus points).
- `POST /api/auth/login` — Authenticate customer or admin and receive a Bearer JWT.
- `POST /api/auth/forgot-password` / `POST /api/auth/reset-password` — Phone-verified recovery code password reset.
- `GET /api/auth/me`, `PUT /api/auth/profile`, `PUT /api/auth/password`
- `POST /api/auth/addresses`, `DELETE /api/auth/addresses/:id`

### Storefront & Catalog
- `GET /api/store/bootstrap` — Initial store settings, banners, active categories, and featured collections.
- `GET /api/products` — Filter by `search`, `category`, `minPrice`, `maxPrice`, `minRating`, `inStock`, `onSale`, `sort`, `page`, `limit`.
- `GET /api/products/suggestions` — Instant search autocomplete.
- `GET /api/products/:slugOrId` — Full product details, active batches, reviews, Q&A, frequently bought together, and related products.
- `POST /api/products/:id/reviews` (Auth) & `POST /api/products/:id/questions` (Auth)
- `POST /api/newsletter` & `POST /api/contact`

### Cart, Wishlist, Coupons & Orders
- `GET /api/cart`, `POST /api/cart/sync` (Auth)
- `GET /api/wishlist`, `POST /api/wishlist/toggle` (Auth)
- `POST /api/coupons/validate` — Server-side coupon calculation.
- `POST /api/orders` — Server-verified checkout with atomic variant & batch stock deduction, COD fulfillment, and loyalty point accrual.
- `GET /api/orders/my` (Auth), `GET /api/orders/track/:orderNumber`, `GET /api/orders/:id` (Auth)
- `POST /api/orders/:id/cancel` (Auth), `POST /api/orders/:id/refund` (Auth)

### Admin Portal (`/api/admin/*`, Admin Role Required)
- `GET /api/admin/dashboard` — KPI metrics, monthly/weekly revenue analytics, low-stock alerts, and best sellers.
- `POST/PUT/DELETE /api/admin/products`, `POST/PUT/DELETE /api/admin/categories`
- `POST /api/admin/upload` — Multipart image upload saved to `/uploads`.
- `GET /api/admin/orders`, `PUT /api/admin/orders/:id/status`, `PUT /api/admin/orders/:id/payment`, `PUT /api/admin/orders/:id/refund`
- `GET /api/admin/inventory`, `POST /api/admin/inventory/adjust`, `POST /api/admin/batches`
- `GET /api/admin/customers`, `PUT /api/admin/customers/:id/toggle-block`
- `GET/POST/PUT/DELETE /api/admin/coupons`, `GET /api/admin/content`, `PUT /api/admin/settings`
