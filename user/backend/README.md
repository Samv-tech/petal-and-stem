# Petal & Stem Backend

## Setup

1. Enter this folder:
   `cd backend`
2. Install dependencies:
   `npm install`
3. Copy `.env.example` to `.env`.
4. Start the API:
   `npm start`

The API runs at `http://localhost:3000` by default.

## Available endpoints

- `GET /api/health` - API status
- `GET /api/flowers` - all flower products
- `GET /api/flowers/:id` - one flower product
- `POST /api/inquiries` - multipart enquiry with optional `image`
- `POST /api/checkout` - create a confirmed demo order through the shared Super Admin API; prices, availability, and inventory are validated there
- `GET /api/orders/:orderNumber` - retrieve a persisted order from the shared Super Admin API

## Frontend connection

Serve the frontend separately on `http://localhost:5000`, for example:

`cd ../frontend`
`npx serve . -l 5000`

Set `FRONTEND_URL=http://localhost:5000` in `.env`.

## Checkout example

```json
{
  "customer": {
    "name": "Sam Tester",
    "address": "18 Willow Lane, Portland"
  },
  "items": [
    { "id": "pink-garden-rose", "quantity": 2 }
  ],
  "paymentMethod": "card"
}
```

This backend confirms demo payments only. Live Card, PayPal, or bank charges require real provider credentials and server-side integration.
