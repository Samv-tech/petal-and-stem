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
# Set DATABASE_URL and DATABASE_URL_UNPOOLED in .env.
npm start
```

The API runs at `http://localhost:3001`.
The backend creates its PostgreSQL table automatically and stores products, orders, enquiries, and refunds there. On first startup, existing `data.json` records are imported when that file exists; otherwise the current sample records are inserted once.
The backend reads `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, and `DATABASE_CA_CERT_BASE64` from its `.env` file or the deployment environment. `DATABASE_URL` handles application queries; `DATABASE_URL_UNPOOLED` handles schema setup and should be a direct PostgreSQL connection. For Aiven, use the PostgreSQL service URI from **Quick connect** for both database URL variables unless you have configured a separate pooler. Set `DATABASE_CA_CERT_BASE64` to the Base64-encoded Aiven project CA certificate. The API uses that certificate to verify the server's TLS identity. Environment variables supplied by the host take precedence.

## API endpoints

- `GET /api/health`
- `POST /api/auth/login`, `GET /api/auth/session`, `POST /api/auth/logout`
- Public storefront endpoints: `GET /api/products`, `GET /api/products/:id`, `POST /api/orders`, `POST /api/enquiries`
- Authenticated admin endpoints: `GET /api/dashboard?period=daily|weekly|monthly|yearly`, `POST /api/products`, `PUT|DELETE /api/products/:id`, `GET /api/orders`, `GET /api/orders/:id`, `PATCH /api/orders/:id/status`, `GET /api/enquiries`, `PATCH /api/enquiries/:id/read`, `GET /api/refunds`, and `PATCH /api/refunds/:id`

Set both database URLs on the Super Admin API deployment (for example, in the Vercel project's environment settings). Do not expose them in either frontend or the User API. The User API writes orders and enquiries through the Super Admin API, so both frontends read the same persistent records.

The database URL is required; the API will fail to start rather than silently fall back to process-local storage. Configure an Aiven for PostgreSQL service before running it.

## Moving data to Aiven

The application uses standard PostgreSQL and the existing `pg` driver; no provider-specific client is required. To preserve existing products, orders, enquiries, refunds, and sessions, export the source database with `pg_dump` and restore it into Aiven with `pg_restore` before changing the API's production environment variables. Keep the current database available until the Aiven API health check and storefront/admin flows are verified. If the source database is suspended or over quota, restore access or obtain an export/backup before attempting the migration.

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
