# Pizza Delivery Full-Stack Application

**Track:** Web Development & Designing — Level 3
**Stack:** React.js (frontend), Node.js + Express.js (backend), MongoDB, Razorpay (test mode)

A full-stack pizza ordering and inventory management platform with separate
User and Admin roles, a custom pizza builder, real-time order status
tracking, and automated low-stock email alerts.

## Status

Work in progress. Current state:

- [x] Project scaffolding (`backend/`)
- [x] MongoDB models: `User`, `Pizza`, `Inventory`, `Order`
- [x] Auth: register, login, JWT, forgot/reset password, `/me`
- [x] Pizza dashboard + custom builder ingredient endpoints (`/api/pizzas`, `/api/inventory/options`)
- [x] Seed script for demo pizzas + inventory (`npm run seed`)
- [x] Order creation + Razorpay checkout (test mode) — checkout, payment verification, stock decrement
- [x] Order status endpoints for dashboard polling (`/api/orders/my`, `/api/orders/:id`)
- [x] Admin: inventory dashboard, manual stock updates, order management, order status updates
- [x] node-cron low-stock email alerts (every 30 min, configurable)
- [ ] React frontend
- [ ] Demo video

## Project Structure

```
WebDev-L3-PizzaDelivery/
├── backend/
│   ├── config/        # DB connection
│   ├── jobs/          # node-cron scheduled jobs
│   ├── middleware/     # JWT auth middleware
│   ├── models/         # Mongoose schemas
│   ├── routes/         # Express route handlers
│   ├── utils/          # Token signing, email sending
│   └── server.js
└── frontend/            # (coming soon)
```

## Backend Setup

```bash
cd backend
npm install
cp .env.example .env   # fill in your own values
npm run seed            # populates demo pizzas + inventory
npm run dev
```

### Environment variables

See `backend/.env.example` for the full list (Mongo URI, JWT secret, email
credentials, Razorpay test keys, client URL).

## API Endpoints (so far)

| Method | Endpoint                          | Auth     | Description                  |
|--------|------------------------------------|----------|-------------------------------|
| POST   | `/api/auth/register`              | Public   | Create a new user account     |
| POST   | `/api/auth/login`                 | Public   | Log in, returns JWT           |
| POST   | `/api/auth/forgot-password`       | Public   | Send password reset email     |
| PUT    | `/api/auth/reset-password/:token` | Public   | Reset password with token     |
| GET    | `/api/auth/me`                    | Required | Get current user profile      |
| GET    | `/api/pizzas`                     | Required | List available pizza varieties |
| GET    | `/api/inventory/options`          | Required | Builder ingredients grouped by category |
| POST   | `/api/orders/checkout`            | Required | Validate builder selection, create Razorpay order |
| POST   | `/api/orders/verify-payment`      | Required | Verify Razorpay signature, mark paid, decrement stock |
| GET    | `/api/orders/my`                  | Required | List the logged-in user's orders |
| GET    | `/api/orders/:id`                 | Required | Get single order (for status polling) |
| GET    | `/api/admin/inventory`            | Admin    | List all inventory items |
| PATCH  | `/api/admin/inventory/:id`        | Admin    | Manually set an item's stock |
| GET    | `/api/admin/orders`               | Admin    | List all orders (all users) |
| PATCH  | `/api/admin/orders/:id/status`    | Admin    | Update an order's status |

### Admin access

Admin accounts are never created through public `/api/auth/register` — the
only way one exists is via `npm run seed`, which creates (or promotes) the
user at `ADMIN_EMAIL`/`ADMIN_PASSWORD` from your `.env`. Log in through the
normal `/api/auth/login` endpoint; the response's `role` field determines
whether the frontend routes you to the user or admin dashboard.
