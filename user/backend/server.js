import "dotenv/config";
import { randomUUID } from "node:crypto";
import express from "express";
import cors from "cors";
import multer from "multer";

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
  response.json({ status: "ok", service: "Petal & Stem API", admin });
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
  if (!Array.isArray(items) || items.length === 0) {
    return response.status(400).json({ error: "Cart cannot be empty." });
  }
  if (!["card", "paypal", "bank"].includes(paymentMethod)) {
    return response.status(400).json({ error: "Payment method is invalid." });
  }

  try {
    const sharedProductsResponse = await fetch(`${adminApiUrl}/api/products`);
    if (!sharedProductsResponse.ok) throw new Error("Shared product service unavailable.");
    const sharedProducts = await sharedProductsResponse.json();

    const validatedItems = [];
    for (const item of items) {
      const flower = sharedProducts.find((entry) =>
        entry.id === item.id ||
        entry.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") === item.id
      );
      if (!flower) return response.status(400).json({ error: `Unknown flower: ${item.id}` });
      const quantity = Number(item.quantity);
      if (!Number.isInteger(quantity) || quantity < 1) {
        return response.status(400).json({ error: "Invalid quantity." });
      }
      validatedItems.push({
        id: flower.id || item.id,
        name: flower.name,
        price: Number(flower.price),
        quantity
      });
    }

    const total = validatedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const orderNumber = `PS-${randomUUID()}`;
    const createdAt = new Date().toISOString();
    const upstream = await fetch(`${adminApiUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: orderNumber,
        customer: customer.name,
        email: customer.email || "",
        address: customer.address,
        region: customer.region || "Unspecified",
        items: validatedItems,
        total,
        status: "confirmed",
        paymentMethod,
        createdAt
      })
    });
    const result = await upstream.json();
    if (!upstream.ok) throw new Error(result.error || "Admin order service unavailable.");
    response.status(201).json({
      orderNumber: result.id,
      status: result.status,
      customer,
      items: result.items,
      paymentMethod: result.paymentMethod,
      total: result.total,
      createdAt: result.createdAt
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
