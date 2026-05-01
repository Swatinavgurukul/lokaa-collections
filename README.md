# Lokaa Collections

A full-stack e-commerce platform for Indian ethnic wear built with **FastAPI + PostgreSQL** on the backend and **React + Vite** on the frontend.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Tech Stack](#2-tech-stack)
3. [Project Structure](#3-project-structure)
4. [Database Schema](#4-database-schema)
5. [Environment Setup](#5-environment-setup)
6. [Running the Project](#6-running-the-project)
7. [Alembic Migrations](#7-alembic-migrations)
8. [Authentication — OTP Flow](#8-authentication--otp-flow)
9. [Role-Based Access](#9-role-based-access)
10. [API Reference](#10-api-reference)
11. [Frontend Pages & Features](#11-frontend-pages--features)
12. [Key Implementation Details](#12-key-implementation-details)
13. [Known Dev-Mode Behaviours](#13-known-dev-mode-behaviours)

---

## 1. Project Overview

Lokaa Collections is a production-grade e-commerce web application with:

- OTP-based authentication (email or phone — no passwords)
- Role-based access: **customer**, **seller**, **admin**
- Full product catalogue with search, filters, categories, and multi-image upload
- Shopping cart, checkout with delivery address, and order management
- Customer management dashboard for sellers/admins
- Product reviews and ratings
- Wishlist support
- Bulk product CSV import

---

## 2. Tech Stack

### Backend
| Package | Version | Purpose |
|---|---|---|
| FastAPI | 0.111.0 | Web framework |
| Uvicorn | 0.29.0 | ASGI server |
| SQLAlchemy | 2.0.30 | ORM (async) |
| asyncpg | 0.29.0 | Async PostgreSQL driver |
| psycopg2-binary | 2.9.9 | Sync driver for Alembic |
| Alembic | 1.13.1 | Database migrations |
| Pydantic v2 | 2.7.1 | Validation & settings |
| python-jose | 3.3.0 | JWT tokens |
| passlib + bcrypt | 1.7.4 + 3.2.2 | Password hashing (legacy users) |
| python-multipart | 0.0.9 | File upload support |
| eval_type_backport | 0.2.0 | Python 3.9 `X \| None` compat with Pydantic v2 |
| greenlet | 3.1.1 | SQLAlchemy async on Python 3.9 |

### Frontend
| Package | Version | Purpose |
|---|---|---|
| React | 18.2.0 | UI library |
| Vite | 5.1.4 | Build tool + dev server |
| React Router DOM | 6.22.2 | Client-side routing |
| Axios | 1.6.7 | HTTP client |

### Infrastructure
- **PostgreSQL** — primary database
- **OpenStreetMap Nominatim** — free reverse geocoding for "Use My Location"
- Local filesystem (`backend/uploads/images/`) — product image storage

---

## 3. Project Structure

```
lokaa_collections/
├── backend/
│   ├── alembic/                  # Migration scripts
│   │   └── versions/
│   │       ├── 07cc5473f6e5_initial_schema.py
│   │       ├── a4f2077dadc5_add_address_to_users.py
│   │       ├── e6865e4525d8_add_phone_nullable_email_to_users.py
│   │       └── 20f90976292a_add_otp_codes_nullable_password.py
│   ├── app/
│   │   ├── api/v1/endpoints/
│   │   │   ├── auth.py           # OTP, signup, login, profile, admin user list
│   │   │   ├── products.py       # CRUD, categories, image upload, bulk CSV
│   │   │   ├── cart.py           # Cart get / add / update / clear
│   │   │   ├── orders.py         # Create order, list orders, list by user
│   │   │   ├── payments.py       # Initiate payment (COD / Razorpay stub)
│   │   │   ├── reviews.py        # Add / get product reviews
│   │   │   └── wishlist.py       # Add / remove / list wishlist
│   │   ├── core/
│   │   │   ├── config.py         # Pydantic settings (reads .env)
│   │   │   ├── dependencies.py   # FastAPI Depends: CurrentUser, DBSession, role guards
│   │   │   └── security.py       # JWT create/decode, password hash/verify
│   │   ├── db/session.py         # Async SQLAlchemy engine + session factory
│   │   ├── models/
│   │   │   ├── base.py           # DeclarativeBase, UUIDPrimaryKeyMixin, TimestampMixin
│   │   │   ├── user.py           # User (name, email, phone, address, role)
│   │   │   ├── otp.py            # OTPCode (identifier, code, expires_at, used)
│   │   │   ├── product.py        # Product, Category, ProductImage
│   │   │   ├── cart.py           # Cart, CartItem
│   │   │   ├── order.py          # Order, OrderItem
│   │   │   ├── payment.py        # Payment
│   │   │   ├── review.py         # Review
│   │   │   └── wishlist.py       # Wishlist
│   │   ├── schemas/              # Pydantic request/response models (mirrors models/)
│   │   ├── services/
│   │   │   ├── auth_service.py   # User CRUD, lookup by email/phone
│   │   │   ├── otp_service.py    # Generate + verify 6-digit OTPs
│   │   │   ├── product_service.py
│   │   │   ├── cart_service.py
│   │   │   ├── order_service.py
│   │   │   ├── payment_service.py
│   │   │   ├── review_service.py
│   │   │   └── wishlist_service.py
│   │   ├── utils/
│   │   │   ├── image_upload.py   # Save file to uploads/images/, return URL
│   │   │   └── csv_parser.py     # Parse product bulk-upload CSV
│   │   └── main.py               # FastAPI app factory, CORS, static files, router
│   ├── uploads/images/           # Product images stored here
│   ├── requirements.txt
│   └── .env                      # Local secrets (not committed)
│
└── frontend/
    ├── src/
    │   ├── App.jsx               # Route definitions
    │   ├── main.jsx              # React entry point, context providers
    │   ├── components/
    │   │   ├── common/
    │   │   │   ├── Navbar.jsx    # Role-aware navigation
    │   │   │   ├── Alert.jsx     # Dismissable alert banner
    │   │   │   ├── Spinner.jsx
    │   │   │   ├── ProtectedRoute.jsx   # Redirect to /login if not authed
    │   │   │   └── SellerRoute.jsx      # Redirect if not seller/admin
    │   │   ├── product/
    │   │   │   ├── ProductCard.jsx      # Card with image carousel
    │   │   │   └── ProductFilters.jsx   # Search, category, price, sort
    │   │   └── cart/
    │   │       └── CartItem.jsx
    │   ├── pages/
    │   │   ├── LoginPage.jsx            # OTP login — 2-step
    │   │   ├── SignupPage.jsx           # OTP signup — details then OTP
    │   │   ├── ProductListingPage.jsx   # Browse / search / filter products
    │   │   ├── ProductDetailPage.jsx    # Images, info, reviews, image manager (seller)
    │   │   ├── AddProductPage.jsx       # 2-step: details → image upload (seller/admin)
    │   │   ├── CartPage.jsx
    │   │   ├── CheckoutPage.jsx         # Address gate + payment method
    │   │   ├── MyOrdersPage.jsx         # Customer order history
    │   │   ├── CustomersPage.jsx        # User management table (seller/admin)
    │   │   └── CustomerDetailPage.jsx   # Per-user order history (seller/admin)
    │   ├── hooks/
    │   │   ├── useAuth.js        # Re-exports AuthContext
    │   │   ├── useCart.js        # Re-exports CartContext
    │   │   └── useProducts.js    # Fetches paginated product list
    │   ├── services/
    │   │   ├── api.js            # Axios instance, JWT attach, token refresh interceptor
    │   │   ├── authService.js    # sendOTP, signup, login, getMe, updateProfile
    │   │   ├── productService.js # list, get, create, categories, uploadImage, deleteImage
    │   │   ├── cartService.js
    │   │   ├── orderService.js
    │   │   ├── reviewService.js
    │   │   └── cartService.js
    │   └── store/
    │       ├── AuthContext.jsx   # user, login(identifier, otp), logout, setUser
    │       └── CartContext.jsx   # cart, cartCount, addToCart, fetchCart
    └── package.json
```

---

## 4. Database Schema

### users
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| name | VARCHAR(100) | |
| email | VARCHAR(255) | unique, nullable (phone-only accounts) |
| phone | VARCHAR(20) | unique, nullable (email-only accounts) |
| password | VARCHAR(255) | nullable — OTP users have no password |
| role | ENUM | customer / seller / admin |
| is_active | BOOLEAN | |
| address | TEXT | delivery address, nullable |
| created_at / updated_at | TIMESTAMPTZ | |

### otp_codes
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| identifier | VARCHAR(255) | email or phone (indexed) |
| code | VARCHAR(6) | 6-digit numeric OTP |
| expires_at | TIMESTAMPTZ | 10 minutes from creation |
| used | BOOLEAN | marked true after successful verify |
| created_at | TIMESTAMPTZ | |

### products
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| name | VARCHAR(255) | |
| description | TEXT | |
| price | NUMERIC(10,2) | |
| stock | INTEGER | |
| category_id | UUID FK → categories | |
| seller_id | UUID FK → users | |
| is_active | BOOLEAN | soft delete |

### product_images
| id | product_id FK | image_url | is_primary |

### categories
| id | name (unique) |

### carts / cart_items
Cart is per-user. CartItem links to product with quantity.

### orders / order_items
Order belongs to user. OrderItem links to product with quantity + unit price snapshot.

### payments
One payment per order. Status: pending / completed / failed.

### reviews
One review per user per product. Rating 1–5 with optional comment.

### wishlists
One wishlist entry per user per product.

---

## 5. Environment Setup

### Prerequisites
- Python 3.9+
- Node.js 18+
- PostgreSQL 14+

### Backend `.env`

Create `backend/.env` (copy from `.env.example`):

```env
APP_ENV=development
APP_DEBUG=true
APP_SECRET_KEY=your-secret-key-here

POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=lokaa_collections
POSTGRES_USER=postgres
POSTGRES_PASSWORD=your-db-password

# Must be a JSON array for pydantic-settings v2
ALLOWED_ORIGINS=["http://localhost:5173","http://localhost:3000"]

ACCESS_TOKEN_EXPIRE_MINUTES=30
REFRESH_TOKEN_EXPIRE_DAYS=7

# Optional — for future Razorpay integration
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
```

> **Important:** `ALLOWED_ORIGINS` must be a JSON array string, not comma-separated.

### Backend Python environment

```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### Frontend

```bash
cd frontend
npm install
```

---

## 6. Running the Project

### Backend

```bash
cd backend
source venv/bin/activate
uvicorn app.main:app --reload --port 8000
```

API is available at `http://localhost:8000`
Interactive docs (dev only): `http://localhost:8000/docs`

### Frontend

```bash
cd frontend
npm run dev
```

App is available at `http://localhost:5173`

The Vite dev server proxies all `/api/*` requests to `http://localhost:8000`, so no CORS issues during development.

> **Port conflict:** If port 8000 is already in use:
> ```bash
> lsof -i :8000 -t | xargs kill -9
> ```

---

## 7. Alembic Migrations

Migrations are in `backend/alembic/versions/` and run in order:

| Migration | Description |
|---|---|
| `07cc5473f6e5` | Initial schema — all core tables |
| `a4f2077dadc5` | Add `address` column to `users` |
| `e6865e4525d8` | Add `phone` column, make `email` nullable |
| `20f90976292a` | Add `otp_codes` table, make `password` nullable |

### Apply all migrations

```bash
cd backend
source venv/bin/activate
alembic upgrade head
```

### Create a new migration after model changes

```bash
alembic revision --autogenerate -m "description_of_change"
alembic upgrade head
```

---

## 8. Authentication — OTP Flow

No passwords. Authentication is fully OTP-based.

### Step 1 — Request OTP

```
POST /api/v1/auth/send-otp
{ "identifier": "priya@example.com" }   ← email or phone number
```

- Generates a 6-digit numeric OTP
- Stores it in the `otp_codes` table with a 10-minute expiry
- In **development mode** (`APP_DEBUG=true`), the OTP is returned in the response body and printed to the server console — no real SMS/email service required
- In **production**, replace the `send_otp` endpoint body with your SMS (e.g., Twilio) or email (e.g., SendGrid) integration

### Step 2a — Sign Up

```
POST /api/v1/auth/signup
{
  "name": "Priya Sharma",
  "email": "priya@example.com",   ← or "phone": "9876543210"
  "otp": "483920",
  "role": "customer",             ← customer | seller | admin
  "address": "42, MG Road, Bangalore"   ← optional
}
```

### Step 2b — Log In

```
POST /api/v1/auth/login
{
  "identifier": "priya@example.com",   ← email or phone
  "otp": "483920"
}
```

Returns `{ access_token, refresh_token }`.

### Token Refresh

```
POST /api/v1/auth/refresh
{ "refresh_token": "<token>" }
```

The frontend Axios interceptor calls this automatically when any request returns 401, then silently retries the original request. The user is only redirected to `/login` if the refresh token itself has expired (7 days).

### Token lifetimes
- Access token: **30 minutes**
- Refresh token: **7 days**

---

## 9. Role-Based Access

| Role | What they can do |
|---|---|
| **customer** | Browse products, manage cart, checkout, view own orders, write reviews, manage wishlist |
| **seller** | Everything a customer can + create/edit/delete own products, upload product images, create categories, view all customers and their orders |
| **admin** | Everything a seller can + manage any product, view all users |

### Frontend route guards
- `ProtectedRoute` — redirects to `/login` if not authenticated
- `SellerRoute` — redirects to `/` if authenticated but not seller/admin

### Navbar links (conditional)
- **All users:** Products listing
- **Logged-in customer:** My Orders, Cart
- **Seller/Admin:** + Add Product, Users (customer management), Cart
- **Not logged in:** Login, Sign Up

---

## 10. API Reference

Base URL: `http://localhost:8000/api/v1`

All responses follow the envelope format:
```json
{ "success": true, "message": "...", "data": { ... } }
```

### Auth
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/auth/send-otp` | — | Request OTP for email/phone |
| POST | `/auth/signup` | — | Create account with OTP |
| POST | `/auth/login` | — | Login with OTP, get JWT tokens |
| POST | `/auth/refresh` | — | Rotate tokens using refresh token |
| GET | `/auth/me` | ✓ | Get current user profile |
| PATCH | `/auth/me` | ✓ | Update address / phone |
| GET | `/auth/users` | Admin | List all users (paginated, filterable by role) |

### Products
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/products` | — | List products (search, filter, paginate) |
| GET | `/products/{id}` | — | Get single product |
| POST | `/products` | Seller/Admin | Create product |
| PATCH | `/products/{id}` | Seller/Admin | Update product |
| DELETE | `/products/{id}` | Seller/Admin | Soft-delete product |
| GET | `/products/categories` | — | List all categories |
| POST | `/products/categories` | Seller/Admin | Create category |
| POST | `/products/{id}/images` | Seller/Admin | Upload product image |
| DELETE | `/products/{id}/images/{img_id}` | Seller/Admin | Delete product image |
| POST | `/products/bulk-upload` | Seller/Admin | Create products from CSV |

**Product list query params:** `search`, `category_id`, `min_price`, `max_price`, `seller_id`, `sort_by` (price_asc / price_desc / name_asc / name_desc / created_at_desc), `page`, `page_size`

### Cart
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/cart` | ✓ | Get current user's cart |
| POST | `/cart/items` | ✓ | Add item to cart |
| PATCH | `/cart/items/{id}` | ✓ | Update item quantity |
| DELETE | `/cart/items/{id}` | ✓ | Remove item |
| DELETE | `/cart` | ✓ | Clear entire cart |

### Orders
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/orders` | ✓ | Create order from cart |
| GET | `/orders` | ✓ | List own orders |
| GET | `/orders/{id}` | ✓ | Get order detail |
| GET | `/orders/user/{user_id}` | Seller/Admin | Get orders for a specific user |

### Payments
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/payments/initiate` | ✓ | Initiate payment (COD supported; Razorpay stub) |

### Reviews
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/reviews` | ✓ | Submit a product review |
| GET | `/reviews/product/{id}` | — | Get reviews + avg rating for a product |

### Wishlist
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/wishlist` | ✓ | Get own wishlist |
| POST | `/wishlist` | ✓ | Add product to wishlist |
| DELETE | `/wishlist/{id}` | ✓ | Remove from wishlist |

---

## 11. Frontend Pages & Features

### `/` — Product Listing
- Grid of product cards with primary image, name, price, rating
- Filters: keyword search, category dropdown, price range, sort order
- Pagination

### `/products/:id` — Product Detail
- Full-screen image viewer with thumbnail strip
- Product info: name, price, category, stock badge, description, ratings
- Add to cart with quantity selector
- Customer review form + review list
- **Seller/Admin only:** "Manage Product Images" panel at bottom — upload new images (device picker + drag-and-drop), delete existing images

### `/login` — Login (OTP)
- Step 1: Enter email or phone → Send OTP
- Step 2: Enter 6-digit OTP → Verify & Sign In
- Resend OTP with 30-second cooldown
- Dev mode yellow box shows OTP with Auto-fill button

### `/signup` — Sign Up (OTP)
- Step 1: Fill details (name, email/phone toggle, role, optional address with "Use My Location")
- Step 2: Enter 6-digit OTP → Verify & Create Account
- Address auto-filled from browser geolocation via OpenStreetMap Nominatim

### `/add-product` — Add Product *(Seller/Admin)*
- Step 1 (with progress bar): Product name, description, price, stock, category
  - Inline "New category" creation (no page reload)
- Step 2: Image upload
  - "💻 Your Device" button opens multi-file picker
  - Drag-and-drop zone
  - Per-file upload queue with status overlay (⏳ uploading / ✅ done / ❌ error)
  - Uploaded images grid with PRIMARY badge on first image and delete buttons

### `/customers` — Customer Management *(Seller/Admin)*
- Table of all registered users
- Filter tabs: All / Customer / Seller / Admin
- "View Orders" button navigates to customer detail

### `/customers/:id` — Customer Detail *(Seller/Admin)*
- User info card (name, email/phone, role, join date, total spend)
- Full order history with expandable item breakdown and payment info

### `/my-orders` — My Orders *(Customer)*
- Own order history
- Expandable order cards with item details and payment status
- "Pay Now" button for pending payments
- Empty state with "Start Shopping" link

### `/cart` — Cart
- List of cart items with quantity controls and subtotal
- Remove individual items or clear cart
- Link to checkout

### `/checkout` — Checkout
- **Address gate:** if no delivery address saved, prompts with text area + "Use My Location" before allowing order placement
- Shows confirmed address with "Change" option
- Payment method selector (Cash on Delivery active; Razorpay coming soon)
- Order summary sidebar (sticky)
- "Place Order" button disabled until address is set
- Order success screen with order ID and delivery address confirmation

---

## 12. Key Implementation Details

### OTP Security
- OTPs are single-use — marked `used=true` immediately after verification
- 10-minute TTL enforced at query level (`expires_at > now`)
- Each new `send-otp` call issues a fresh OTP; old ones expire naturally

### Token Refresh (Silent)
`frontend/src/services/api.js` has an Axios response interceptor that:
1. Catches any 401 response
2. Calls `POST /auth/refresh` with the stored refresh token
3. Saves the new token pair to `localStorage`
4. Retries the original failed request transparently
5. If multiple requests fail simultaneously, queues them and replays all after one refresh call
6. Only redirects to `/login` if the refresh token itself is expired/invalid

### Image Upload — Multipart Boundary Fix
The Axios instance has **no default `Content-Type` header**. This is intentional. When Axios sends a `FormData` object, the browser automatically sets `Content-Type: multipart/form-data; boundary=<boundary>`. Setting a default `Content-Type: application/json` on the instance would override this, breaking FastAPI's multipart body parser (returns 422).

### Nested Form Bug (Category Creation)
HTML does not allow nested `<form>` elements. The "New Category" form inside the product form was replaced with a `<div>` + `type="button"` to prevent the outer form from submitting when creating a category.

### SQLAlchemy Identity Map Cache
`cart_service.py` uses `.execution_options(populate_existing=True)` on the cart query. Without this, SQLAlchemy returns a cached Cart object from the session's identity map that doesn't include newly added relationships (items, product refs), causing the cart to appear empty after adding an item.

### Python 3.9 Compatibility
- `from __future__ import annotations` on all schema/service files — enables `X | None` union syntax in type hints
- `eval_type_backport` installed — lets Pydantic v2 evaluate deferred annotations at runtime on Python 3.9
- SQLAlchemy `Mapped[...]` columns use `Optional[X]` not `X | None` — SQLAlchemy evaluates these at class definition time where `from __future__` doesn't help

### Static File Serving
Product images are saved to `backend/uploads/images/` and served at `/static/uploads/images/<filename>`. FastAPI mounts the `uploads/` directory at startup via `StaticFiles`.

---

## 13. Known Dev-Mode Behaviours

| Behaviour | Why |
|---|---|
| OTP shown on screen in yellow box | `APP_DEBUG=true` — `dev_otp` field in `SendOTPResponse` |
| OTP printed in server console | `logger.info("OTP for %s: %s", ...)` always runs |
| `/docs` and `/redoc` available | FastAPI `docs_url` enabled when `APP_DEBUG=true` |
| Product images stored locally | `uploads/images/` — swap `image_upload.py` body to use S3 for production |
| COD-only payments | Razorpay integration is stubbed — keys are in config but gateway is not wired |

---

## Production Checklist

- [ ] Set `APP_DEBUG=false` and a strong `APP_SECRET_KEY`
- [ ] Replace `send_otp` with real SMS (Twilio) or email (SendGrid/SES) delivery
- [ ] Replace `image_upload.py` local storage with S3 / CloudFront
- [ ] Wire up Razorpay with `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`
- [ ] Set `ALLOWED_ORIGINS` to your production frontend domain
- [ ] Run behind a reverse proxy (Nginx) with HTTPS
- [ ] Set up periodic cleanup of expired OTP rows from `otp_codes`
