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
copy .env.example .env
npm start
```

The API runs at `http://localhost:3001`.

## API endpoints

- `GET /api/health`
- `GET /api/dashboard?period=daily|weekly|monthly|yearly`
- `GET|POST /api/products`
- `PUT|DELETE /api/products/:id`
- `GET /api/orders`
- `GET /api/orders/:id`
- `PATCH /api/orders/:id/status`
- `GET /api/enquiries`
- `PATCH /api/enquiries/:id/read`
- `GET /api/refunds`
- `PATCH /api/refunds/:id`

The current backend uses in-memory seed data. Connect a database and authentication before production use.
