# Shopify Clone

Phase 1 provides the project scaffold, Express server, MongoDB connection, EJS layout setup, and Docker configuration.

## Prerequisites

- Docker Desktop
- Node.js 20+ (for local non-Docker development)

## Run with Docker

```bash
cd shopify-clone
docker compose up --build
```

Open http://localhost:3000 and http://localhost:3000/health.

Stop the containers:

```bash
docker compose down
```

MongoDB data is stored in the `mongo-data` Docker volume.

## Admin setup

Copy `.env.example` to `.env`, replace all development secrets, then run:

```bash
npm install
npm run seed:admin
```

With Docker, seed the admin after the containers start:

```bash
docker compose exec app npm run seed:admin
```

Log in through `/auth/login`. Accounts created through `/auth/register` always receive the `user` role.

## Main workflows

- Storefront: http://localhost:3000
- Product catalog: http://localhost:3000/products
- Shopping cart: http://localhost:3000/cart
- Admin dashboard: http://localhost:3000/admin/dashboard
- Health check: http://localhost:3000/health

## Persistence

MongoDB data persists in the `mongo-data` Docker volume. Product uploads persist in the local `uploads` directory through the Compose bind mount.

## Automated tests

The test suite uses an in-memory MongoDB instance and Supertest:

```bash
npm test
```

It covers the health endpoint, CSRF registration page, password hashing, and validation for user, product, cart, and order models.
