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
- `POST /api/checkout` - create an order through the shared Super Admin API and send the customer a confirmation email; prices, availability, and inventory are validated there
- `GET /api/orders/:orderNumber` - retrieve a persisted order from the shared Super Admin API

## Order confirmation email

Set `RESEND_API_KEY` and `ORDER_EMAIL_FROM` on the User API host. The sender address must use a domain verified in Resend. The checkout still saves the order if the email provider is temporarily unavailable, and the response includes `emailSent` so clients can distinguish delivery status.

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
