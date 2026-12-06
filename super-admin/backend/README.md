# Petal & Stem Super Admin

## Run the frontend

```powershell
cd super-admin/frontend
npx serve . -l 5001
```

Open `http://localhost:5001`.

## Run the backend

```powershell
cd super-admin/backend
npm install
Copy-Item .env.example .env
# Set DATABASE_URL in .env to your PostgreSQL connection string.
npm start
```

The API runs at `http://localhost:3001`.
The backend creates its PostgreSQL table automatically and stores products, orders, enquiries, and refunds there. On first startup, existing `data.json` records are imported when that file exists; otherwise the current sample records are inserted once.
The backend reads `DATABASE_URL` and `DATABASE_URL_UNPOOLED` from the repository-root `.env.local` created by `neon init`, or from its own `.env` for manual configuration. It uses the pooled URL for app queries and the direct URL for schema setup; if the direct URL is not supplied, schema setup falls back to `DATABASE_URL`. Environment variables supplied by the host take precedence.

## API endpoints

- `GET /api/health`
- `POST /api/auth/login`, `GET /api/auth/session`, `POST /api/auth/logout`
- Public storefront endpoints: `GET /api/products`, `GET /api/products/:id`, `POST /api/orders`, `POST /api/enquiries`
- Authenticated admin endpoints: `GET /api/dashboard?period=daily|weekly|monthly|yearly`, `POST /api/products`, `PUT|DELETE /api/products/:id`, `GET /api/orders`, `GET /api/orders/:id`, `PATCH /api/orders/:id/status`, `GET /api/enquiries`, `PATCH /api/enquiries/:id/read`, `GET /api/refunds`, and `PATCH /api/refunds/:id`

Set both database URLs on the Super Admin API deployment (for example, in the Render service's environment settings). Do not expose them in either frontend or the User API. The User API writes orders and enquiries through the Super Admin API, so both frontends read the same persistent records.

The database URL is required; the API will fail to start rather than silently fall back to process-local storage. Configure a PostgreSQL service before running it.

Storefront checkout validates live product IDs and prices in this API, then creates the order and decrements product stock in one PostgreSQL transaction. If an item is unavailable, the order is rejected without changing any inventory. Dashboard sales series are computed from persisted confirmed orders.

## Super Admin sign-in

The Super Admin requires `ADMIN_USERNAME` (defaults to `admin`), `ADMIN_PASSWORD_HASH`, and `ADMIN_SESSION_SECRET` (at least 32 bytes). Generate the password hash in a private terminal without placing the password in shell history:

```powershell
$secure = Read-Host "Choose a strong Super Admin password" -AsSecureString
$plain = [System.Net.NetworkCredential]::new("", $secure).Password
$env:ADMIN_PASSWORD = $plain
node -e "const c=require('node:crypto');const s=c.randomBytes(16);console.log('scrypt$'+s.toString('hex')+'$'+c.scryptSync(process.env.ADMIN_PASSWORD,s,64).toString('hex'))"
Remove-Item Env:ADMIN_PASSWORD
$plain = $null
$secure = $null
```

Set the generated hash as `ADMIN_PASSWORD_HASH`, and generate `ADMIN_SESSION_SECRET` with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Configure `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `ADMIN_SESSION_SECRET`, and `FRONTEND_URL` (the exact admin site origin) on the Super Admin API host before deploying. The production admin site proxies `/api/*` to the API so its HttpOnly session cookie remains first-party in the browser. Do not use the example `admin/admin` credentials or commit secrets. The API rate-limits failed sign-ins, stores only hashed random session tokens in PostgreSQL, issues an HttpOnly session cookie, and requires that session for dashboard, order, enquiry, refund, and product-management routes. Storefront product reads and checkout order/enquiry creation remain public.
