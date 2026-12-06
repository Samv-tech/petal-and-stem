# Petal & Stem

Petal & Stem is a static flower storefront with a separate Super Admin dashboard and Node API services.

## Structure

- `user/frontend` - storefront website
- `user/backend` - storefront API and checkout/enquiry forwarding
- `super-admin/frontend` - operations dashboard
- `super-admin/backend` - product, order, enquiry, refund, and analytics API

## Local development

The Super Admin API requires a PostgreSQL database. For production, create an Aiven for PostgreSQL service and set its connection URI as `DATABASE_URL` and `DATABASE_URL_UNPOOLED` on the Super Admin API host. Also set `DATABASE_CA_CERT_BASE64` to the Base64-encoded Aiven project CA certificate so the API verifies TLS. Keep database credentials private and never add them to frontend configuration. For local development, copy `super-admin/backend/.env.example` to `.env` in that folder and set both database URLs and the CA certificate variable. The User API and both frontends use the Super Admin API as their shared data source.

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
