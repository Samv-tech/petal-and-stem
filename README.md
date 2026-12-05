# Petal & Stem

Petal & Stem is a static flower storefront with a separate Super Admin dashboard and Node API services.

## Structure

- `user/frontend` - storefront website
- `user/backend` - storefront API and checkout/enquiry forwarding
- `super-admin/frontend` - operations dashboard
- `super-admin/backend` - product, order, enquiry, refund, and analytics API

## Local development

The Super Admin API requires a PostgreSQL database. `neon init` writes its connection string to the repository-root `.env.local`, which the Admin API reads automatically. Alternatively, copy `super-admin/backend/.env.example` to `.env` in that folder and set `DATABASE_URL` manually. The User API and both frontends use that same Admin API as their shared data source.

Start the Super Admin backend:

```powershell
cd super-admin/backend
npm install
npm start
```

Start the Super Admin frontend:

```powershell
cd super-admin/frontend
npm install
npm start
```

Start the user backend:

```powershell
cd user/backend
npm install
npm start
```

Start the user frontend:

```powershell
cd user/frontend
npm install
npm start
```

See `DEPLOYMENT.md` for hosted URL configuration.
