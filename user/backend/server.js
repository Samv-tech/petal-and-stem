import "dotenv/config";
import { randomUUID } from "node:crypto";
import express from "express";
import cors from "cors";
import multer from "multer";
import { isValidEmail, sendOrderConfirmationEmail } from "./order-email.js";

const app = express();
const port = process.env.PORT || 3000;
const adminApiUrl = process.env.ADMIN_API_URL || "http://localhost:3001";

const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5000")
  .split(",")
  .map((origin) => origin.trim());
app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_request, file, callback) => {
    if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      callback(null, true);
    } else {
      callback(new Error("Only JPG, PNG, and WebP images are allowed."));
    }
  }
});

const flowers = [
  { id: "pink-garden-rose", name: "Pink Garden Rose", price: 68, details: "1 single pink rose stem" },
  { id: "golden-sunflower", name: "Golden Sunflower", price: 48, details: "1 single sunflower stem" },
  { id: "white-peony", name: "White Peony", price: 82, details: "1 single white peony stem" },
  { id: "red-rose", name: "Red Rose", price: 74, details: "1 single red rose stem" },
  { id: "pink-tulip", name: "Pink Tulip", price: 52, details: "1 single pink tulip stem" },
  { id: "blush-peony", name: "Blush Peony", price: 88, details: "1 single blush peony stem" },
  { id: "pink-orchid", name: "Pink Orchid", price: 70, details: "1 single pink orchid stem" },
  { id: "pink-gerbera", name: "Pink Gerbera Daisy", price: 38, details: "1 single pink gerbera stem" },
  { id: "pink-carnation", name: "Pink Carnation", price: 46, details: "1 single pink carnation stem" },
  { id: "mixed-spring", name: "Mixed Spring Stem", price: 64, details: "1 single mixed spring stem" },
  { id: "lavender", name: "Lavender Stem", price: 36, details: "1 single lavender stem" },
  { id: "white-calla", name: "White Calla Lily", price: 76, details: "1 single calla lily stem" },
  { id: "pink-hydrangea", name: "Pink Hydrangea", price: 58, details: "1 single hydrangea bloom" },
  { id: "wildflower", name: "Wildflower Stem", price: 54, details: "1 single seasonal wildflower" },
  { id: "red-tulip", name: "Red Tulip", price: 44, details: "1 single red tulip stem" }
];

app.get("/api/health", async (_request, response) => {
  let admin = { status: "offline", url: adminApiUrl };
  try {
    const upstream = await fetch(`${adminApiUrl}/api/health`);
    if (upstream.ok) admin = { status: "connected", url: adminApiUrl, ...(await upstream.json()) };
  } catch (_error) {}
  response.json({
    status: "ok",
    service: "Petal & Stem API",
    admin,
    orderEmailConfigured: Boolean(process.env.RESEND_API_KEY && process.env.ORDER_EMAIL_FROM)
  });
});

app.get("/api/flowers", async (_request, response, next) => {
  try {
    const upstream = await fetch(`${adminApiUrl}/api/products`);
    if (!upstream.ok) throw new Error("Admin product service unavailable.");
    response.json(await upstream.json());
  } catch (error) {
    next(error);
  }
});

app.get("/api/flowers/:id", async (request, response, next) => {
  try {
    const upstream = await fetch(`${adminApiUrl}/api/products/${request.params.id}`);
    if (upstream.status === 404) return response.status(404).json({ error: "Flower not found." });
    if (!upstream.ok) throw new Error("Admin product service unavailable.");
    response.json(await upstream.json());
  } catch (error) {
    next(error);
  }
});

app.post("/api/inquiries", upload.single("image"), async (request, response, next) => {
  const { name, email, message } = request.body;
  if (!name || !email || !message) {
    return response.status(400).json({ error: "Name, email, and message are required." });
  }

  try {
    const upstream = await fetch(`${adminApiUrl}/api/enquiries`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, subject: "Storefront enquiry", message, unread: true })
    });
    const result = await upstream.json();
    response.status(upstream.status).json(result);
  } catch (error) {
    next(error);
  }
});

app.post("/api/checkout", async (request, response, next) => {
  const { customer, items, paymentMethod } = request.body;
  if (!customer?.name || !customer?.address) {
    return response.status(400).json({ error: "Full name and delivery address are required." });
  }
  if (!isValidEmail(customer.email)) {
    return response.status(400).json({ error: "A valid email address is required." });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return response.status(400).json({ error: "Cart cannot be empty." });
  }
  if (!["card", "paypal", "bank"].includes(paymentMethod)) {
    return response.status(400).json({ error: "Payment method is invalid." });
  }
  if (items.some((item) =>
    !item ||
    typeof item.id !== "string" ||
    !Number.isSafeInteger(Number(item.quantity)) ||
    Number(item.quantity) < 1
  )) {
    return response.status(400).json({ error: "Every cart item must have a product ID and positive whole-number quantity." });
  }

  try {
    const orderNumber = `PS-${randomUUID()}`;
    const upstream = await fetch(`${adminApiUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: orderNumber,
        customer: customer.name,
        email: customer.email || "",
        address: customer.address,
        region: customer.region || "Unspecified",
        items,
        status: "received",
        paymentMethod
      })
    });
    const result = await upstream.json();
    if (!upstream.ok) return response.status(upstream.status).json(result);

    let emailSent = false;
    try {
      await sendOrderConfirmationEmail(result);
      emailSent = true;
    } catch (error) {
      console.warn(`Could not send confirmation email for order ${result.id}: ${error.message}`);
    }

    response.status(201).json({
      orderNumber: result.id,
      status: result.status,
      customer,
      items: result.items,
      paymentMethod: result.paymentMethod,
      total: result.total,
      createdAt: result.createdAt,
      inventory: result.inventory,
      emailSent
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/orders/:orderNumber", async (request, response, next) => {
  try {
    const upstream = await fetch(`${adminApiUrl}/api/orders/${encodeURIComponent(request.params.orderNumber)}`);
    const result = await upstream.json();
    if (upstream.status === 404) return response.status(404).json({ error: "Order not found." });
    if (!upstream.ok) throw new Error(result.error || "Shared order service unavailable.");
    response.json({
      orderNumber: result.id,
      status: result.status,
      customer: {
        name: result.customer,
        email: result.email,
        address: result.address,
        region: result.region
      },
      items: result.items,
      paymentMethod: result.paymentMethod,
      total: result.total,
      createdAt: result.createdAt
    });
  } catch (error) {
    next(error);
  }
});

app.use((error, _request, response, _next) => {
  console.error(error.message);
  response.status(error.status || 500).json({ error: error.message || "Server error." });
});

if (!process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`Petal & Stem API running at http://localhost:${port}`);
  });
}

export default app;
