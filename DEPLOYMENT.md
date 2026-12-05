# Petal &amp; Stem Deployment

## Live Vercel URLs

- User storefront: https://petal-user-store.vercel.app
- Super Admin: https://petal-admin-six.vercel.app
- User API: https://petal-user-api.vercel.app
- Super Admin API: https://petal-admin-api.vercel.app

## Local URLs

- User storefront: `http://localhost:5000`
- User API: `http://localhost:3000`
- Super Admin: `http://localhost:5001`
- Super Admin API: `http://localhost:3001`

## Run locally

You must start both APIs, then open both frontends through a local server.

```powershell
cd super-admin/backend
npm install
npm start

cd ../frontend
npm install
npm start

cd ../../user/backend
npm install
npm start

cd ../frontend
npm install
npm start
```

Alternative local process order:

```powershell
cd user/backend
npm install
npm start

cd ../frontend
npm install
npm start

cd ../../super-admin/backend
npm install
npm start

cd ../frontend
npm install
npm start
```

## Environment variables

User backend:

- `PORT=3000`
- `FRONTEND_URL=https://your-storefront-domain.com`
- `ADMIN_API_URL=https://your-admin-api-domain.com`

User frontend `config.js`:

- `USER_API_URL=https://your-storefront-api-domain.com`
- `ADMIN_API_URL=https://your-admin-api-domain.com`

Super Admin backend:

- `PORT=3001`
- `FRONTEND_URL=https://your-admin-domain.com`
- `DATABASE_URL=<PostgreSQL connection string>`
- `DATABASE_URL_UNPOOLED=<direct PostgreSQL connection string>`

Super Admin frontend `config.js`:

- `ADMIN_API_URL=https://your-admin-api-domain.com`

## Separate hosting

Deploy these as separate services:

1. `user/frontend` as a static storefront site.
2. `user/backend` as a Node API service.
3. `super-admin/frontend` as a static dashboard site.
4. `super-admin/backend` as a Node API service.

Recommended production domains:

- Storefront frontend: `https://shop.yourdomain.com`
- User API: `https://api.yourdomain.com`
- Super Admin frontend: `https://admin.yourdomain.com`
- Super Admin API: `https://admin-api.yourdomain.com`

Set these exact public URLs before deployment:

- `user/frontend/config.js`: set `USER_API_URL` and `ADMIN_API_URL`
- `super-admin/frontend/config.js`: set `ADMIN_API_URL`
- `user/backend/.env`: set `FRONTEND_URL` and `ADMIN_API_URL`
- `super-admin/backend/.env`: set `FRONTEND_URL`

The user backend forwards checkout and enquiry submissions to the super-admin API. The admin product endpoints are the shared product source when the user gallery is configured to fetch them.

The Super Admin API is the shared data service for both apps. Configure `DATABASE_URL` and `DATABASE_URL_UNPOOLED` only on that backend; do not put database credentials in frontend configuration or the User API. The pooled URL handles application queries, while the direct URL is used for schema setup. It stores products, orders, enquiries, and refunds in PostgreSQL. The User API sends new orders and enquiries to it, and the Super Admin dashboard reads those same records.

Checkout updates the order record and product inventory together in a database transaction. The Super Admin dashboard polls persisted orders and uses database-backed sales series for its reports. The storefront refreshes products every 10 seconds and when it regains focus; unchanged inventory does not rebuild cart controls, and an API outage retains the last known product IDs and stock.

## Separate production folders

Ready-to-deploy frontend copies are isolated under:

- `production/user` - storefront production output
- `production/super-admin` - Super Admin production output

Before deployment, replace `.example.com` URLs in:

- `production/user/config.js`
- `production/super-admin/config.js`

Deploy these folders to separate hosting projects. The API services remain in `user/backend` and `super-admin/backend`.

## Production requirement

PostgreSQL must be configured before starting or deploying the Super Admin API. The API initializes its tables on startup and imports a local `data.json` file if one exists. Hosted deployments need a persistent PostgreSQL service and the `DATABASE_URL` environment variable; do not rely on local files or process memory. Restrict admin routes with authentication before exposing management endpoints publicly.
