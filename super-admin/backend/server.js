import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import { readStore, writeStore } from "./store.js";

const app = express();
const port = process.env.PORT || 3001;
const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5001")
  .split(",")
  .map((origin) => origin.trim());
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: "2mb" }));

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

let products = [
  { id: "pink-garden-rose", name: "Pink Garden Rose", price: 68, stock: 42, category: "Rose", description: "1 single pink rose stem", status: "active" },
  { id: "golden-sunflower", name: "Golden Sunflower", price: 48, stock: 35, category: "Sunflower", description: "1 single sunflower stem", status: "active" },
  { id: "white-peony", name: "White Peony", price: 82, stock: 18, category: "Peony", description: "1 single white peony stem", status: "active" },
  { id: "pink-tulip", name: "Pink Tulip", price: 52, stock: 28, category: "Tulip", description: "1 single pink tulip stem", status: "active" },
  { id: "pink-orchid", name: "Pink Orchid", price: 70, stock: 12, category: "Orchid", description: "1 single pink orchid stem", status: "active" }
];

let orders = [
  { id: "PS-204881", customer: "Maya Roberts", email: "maya@example.com", address: "18 Willow Lane, Portland, OR", region: "Portland", items: [{ name: "Pink Garden Rose", quantity: 2, price: 68 }, { name: "Lavender Stem", quantity: 1, price: 36 }], total: 172, status: "confirmed", paymentMethod: "card", createdAt: "2026-12-03T10:42:00Z" },
  { id: "PS-204879", customer: "Daniel Kim", email: "daniel@example.com", address: "44 Market Street, Seattle, WA", region: "Seattle", items: [{ name: "Golden Sunflower", quantity: 3, price: 48 }], total: 144, status: "processing", paymentMethod: "paypal", createdAt: "2026-12-03T09:18:00Z" },
  { id: "PS-204872", customer: "Amelia Scott", email: "amelia@example.com", address: "9 Garden Row, Austin, TX", region: "Austin", items: [{ name: "Pink Tulip", quantity: 4, price: 52 }], total: 208, status: "confirmed", paymentMethod: "bank", createdAt: "2026-12-02T16:05:00Z" },
  { id: "PS-204866", customer: "Noah Williams", email: "noah@example.com", address: "72 Oak Avenue, Boston, MA", region: "Boston", items: [{ name: "Pink Orchid", quantity: 1, price: 70 }], total: 70, status: "refunded", paymentMethod: "card", createdAt: "2026-12-02T12:31:00Z" }
];

let enquiries = [
  { id: "EN-001", name: "Sofia Green", email: "sofia@example.com", subject: "Wedding flower enquiry", message: "I need soft pink stems for a 120 guest wedding.", unread: true, createdAt: "2026-12-03T10:50:00Z" },
  { id: "EN-002", name: "Marcus Bell", email: "marcus@example.com", subject: "Restaurant interior", message: "Can you prepare a weekly floral plan for our dining room?", unread: true, createdAt: "2026-12-03T10:20:00Z" }
];

let refunds = [{ id: "RF-001", orderId: "PS-204866", customer: "Noah Williams", amount: 70, reason: "Delivery damaged", status: "pending", createdAt: "2026-12-02T13:00:00Z" }];

const persisted = await readStore({ products, orders, enquiries, refunds });
products = persisted.products || products;
orders = persisted.orders || orders;
enquiries = persisted.enquiries || enquiries;
refunds = persisted.refunds || refunds;

async function persistStore() {
  await writeStore({ products, orders, enquiries, refunds });
}

app.get("/api/health", (_request, response) => response.json({ status: "ok", service: "Petal & Stem Super Admin API" }));
app.get("/api/dashboard", (request, response) => {
  const period = requestPeriod(request.query.period);
  const successful = orders.filter((order) => order.status === "confirmed");
  const revenue = successful.reduce((sum, order) => sum + order.total, 0);
  const regions = Object.values(orders.reduce((result, order) => { result[order.region] = (result[order.region] || 0) + order.total; return result; }, {}));
  const regionalMap = orders.reduce((result, order) => { result[order.region] = (result[order.region] || 0) + order.total; return result; }, {});
  response.json({ period, revenue, orders: orders.length, successfulOrders: successful.length, averageOrder: successful.length ? revenue / successful.length : 0, refunds: refunds.length, regions: regionalMap, recentOrders: orders.slice(0, 5), topProducts: topProducts(), leastProducts: leastProducts() });
});

function topProducts(){const totals={};orders.forEach(order=>order.items.forEach(item=>totals[item.name]=(totals[item.name]||0)+item.quantity));return Object.entries(totals).sort((a,b)=>b[1]-a[1]).map(([name,quantity])=>({name,quantity}));}
function leastProducts(){return topProducts().slice().sort((a,b)=>a.quantity-b.quantity)}
function requestPeriod(period){return ["daily","weekly","monthly","yearly"].includes(period)?period:"daily"}

app.get("/api/products", (_request, response) => response.json(products));
app.post("/api/products", upload.single("image"), async (request, response) => {
  const { name, price, stock, category, description } = request.body;
  if (!name || !price || !description) return response.status(400).json({ error: "Name, price, and description are required." });
  const imageUrl = request.file ? `data:${request.file.mimetype};base64,${request.file.buffer.toString('base64')}` : null;
  const product = { id: `${name.toLowerCase().replace(/[^a-z0-9]+/g,"-")}-${Date.now()}`, name, price: Number(price), stock: Number(stock || 0), category: category || "Flower", description, status: "active", imageName: request.file?.originalname || null, imageUrl };
  products.push(product);
  await persistStore();
  response.status(201).json(product);
});
app.put("/api/products/:id", async (request, response) => {
  const index = products.findIndex((product) => product.id === request.params.id);
  if (index < 0) return response.status(404).json({ error: "Product not found." });
  products[index] = { ...products[index], ...request.body, price: request.body.price === undefined ? products[index].price : Number(request.body.price), stock: request.body.stock === undefined ? products[index].stock : Number(request.body.stock) };
  await persistStore();
  response.json(products[index]);
});
app.delete("/api/products/:id", async (request, response) => {
  const exists = products.some((product) => product.id === request.params.id);
  if (!exists) return response.status(404).json({ error: "Product not found." });
  products = products.filter((product) => product.id !== request.params.id);
  await persistStore();
  response.json({ deleted: request.params.id });
});

app.get("/api/orders", (_request, response) => response.json(orders));
app.post("/api/orders", async (request, response) => {
  const order = request.body;
  if (!order.id || !order.customer || !order.address || !Array.isArray(order.items)) return response.status(400).json({ error: "Invalid order payload." });
  orders.unshift(order);
  await persistStore();
  response.status(201).json(order);
});
app.get("/api/orders/:id", (request, response) => {
  const order = orders.find((item) => item.id === request.params.id);
  if (!order) return response.status(404).json({ error: "Order not found." });
  response.json(order);
});
app.patch("/api/orders/:id/status", async (request, response) => {
  const order = orders.find((item) => item.id === request.params.id);
  if (!order) return response.status(404).json({ error: "Order not found." });
  if (!["confirmed", "processing", "shipped", "refunded"].includes(request.body.status)) return response.status(400).json({ error: "Invalid status." });
  order.status = request.body.status;
  await persistStore();
  response.json(order);
});

app.get("/api/enquiries", (_request, response) => response.json(enquiries));
app.post("/api/enquiries", async (request, response) => {
  const { name, email, subject, message } = request.body;
  if (!name || !email || !message) return response.status(400).json({ error: "Name, email, and message are required." });
  const enquiry = { id: `EN-${Date.now()}`, name, email, subject: subject || "Storefront enquiry", message, unread: true, createdAt: new Date().toISOString() };
  enquiries.push(enquiry);
  await persistStore();
  response.status(201).json(enquiry);
});
app.patch("/api/enquiries/:id/read", async (request, response) => {
  const enquiry = enquiries.find((item) => item.id === request.params.id);
  if (!enquiry) return response.status(404).json({ error: "Enquiry not found." });
  enquiry.unread = false;
  await persistStore();
  response.json(enquiry);
});

app.get("/api/refunds", (_request, response) => response.json(refunds));
app.patch("/api/refunds/:id", async (request, response) => {
  const refund = refunds.find((item) => item.id === request.params.id);
  if (!refund) return response.status(404).json({ error: "Refund not found." });
  if (!["pending", "approved", "rejected"].includes(request.body.status)) return response.status(400).json({ error: "Invalid refund status." });
  refund.status = request.body.status;
  if (request.body.status === "approved") { const order = orders.find((item) => item.id === refund.orderId); if (order) order.status = "refunded"; }
  await persistStore();
  response.json(refund);
});

app.use((error, _request, response, _next) => response.status(error.status || 500).json({ error: error.message || "Server error." }));

if (!process.env.VERCEL) {
  app.listen(port, () => console.log(`Super Admin API running at http://localhost:${port}`));
}

export default app;
