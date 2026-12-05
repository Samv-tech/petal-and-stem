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

## API endpoints

- `GET /api/health`
- `GET /api/dashboard?period=daily|weekly|monthly|yearly`
- `GET|POST /api/products`
- `GET|PUT|DELETE /api/products/:id`
- `GET /api/orders`
- `GET /api/orders/:id`
- `PATCH /api/orders/:id/status`
- `GET /api/enquiries`
- `PATCH /api/enquiries/:id/read`
- `GET /api/refunds`
- `PATCH /api/refunds/:id`

Set `DATABASE_URL` on the Super Admin API deployment (for example, in the Render service's environment settings). Do not expose this value in either frontend or the User API. The User API writes orders and enquiries through the Super Admin API, so both frontends read the same persistent records.

The database URL is required; the API will fail to start rather than silently fall back to process-local storage. Configure a PostgreSQL service before running it. Admin authentication is still required before exposing management endpoints publicly.
