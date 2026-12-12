import express from "express";
import cors from "cors";
import multer from "multer";
import {
  createSessionToken,
  hashLoginAddress,
  hashSessionToken,
  matchesAdminUsername,
  verifyAdminPassword
} from "./auth.js";
import {
  checkStore,
  clearAdminLoginAttempts,
  cleanupExpiredAdminSessions,
  countRecentAdminLoginAttempts,
  createAdminSession,
  createOrderWithInventory,
  deleteAdminSession,
  deleteRecord,
  getRecord,
  hasActiveAdminSession,
  initializeStore,
  insertRecord,
  listRecords,
  recordAdminLoginAttempt,
  updateRecord,
  updateRefundStatus
} from "./store.js";

const app = express();
const port = process.env.PORT || 3001;
const sessionCookieName = "admin_session";
const sessionDurationMs = 8 * 60 * 60 * 1000;
const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5001")
  .split(",")
  .map((origin) => origin.trim());
app.set("trust proxy", 1);
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: "2mb" }));

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

function getAdminAuthConfig() {
  const passwordHash = process.env.ADMIN_PASSWORD_HASH;
  const sessionSecret = process.env.ADMIN_SESSION_SECRET;
  if (!passwordHash || !sessionSecret || Buffer.byteLength(sessionSecret) < 32) return null;
  return {
    username: process.env.ADMIN_USERNAME || "admin",
    passwordHash,
    sessionSecret
  };
}

function isTrustedOrigin(request) {
  return allowedOrigins.includes(request.get("origin"));
}

function readSessionToken(request) {
  const cookie = request.headers.cookie
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${sessionCookieName}=`));
  return cookie ? cookie.slice(sessionCookieName.length + 1) : "";
}

function setSessionCookie(request, response, token, maxAgeSeconds) {
  const crossSite = request.secure ? "; SameSite=None; Secure" : "; SameSite=Lax";
  response.setHeader(
    "Set-Cookie",
    `${sessionCookieName}=${encodeURIComponent(token)}; HttpOnly; Path=/api; Max-Age=${maxAgeSeconds}${crossSite}`
  );
}

function clearSessionCookie(request, response) {
  setSessionCookie(request, response, "", 0);
}

async function requireAdmin(request, response, next) {
  response.set("Cache-Control", "no-store");
  if (request.method !== "GET" && !isTrustedOrigin(request)) {
    return response.status(403).json({ error: "Request origin is not allowed." });
  }

  const authConfig = getAdminAuthConfig();
  const token = readSessionToken(request);
  if (!authConfig || !token) {
    return response.status(401).json({ error: "Admin authentication required." });
  }

  try {
    const active = await hasActiveAdminSession(hashSessionToken(token));
    if (!active) {
      clearSessionCookie(request, response);
      return response.status(401).json({ error: "Admin authentication required." });
    }
    request.adminUsername = authConfig.username;
    return next();
  } catch (error) {
    return next(error);
  }
}

const defaultStore = {
  products: [
    { id: "pink-garden-rose", name: "Pink Garden Rose", price: 68, stock: 42, category: "Rose", description: "1 single pink rose stem", status: "active" },
    { id: "golden-sunflower", name: "Golden Sunflower", price: 48, stock: 35, category: "Sunflower", description: "1 single sunflower stem", status: "active" },
    { id: "white-peony", name: "White Peony", price: 82, stock: 18, category: "Peony", description: "1 single white peony stem", status: "active" },
    { id: "pink-tulip", name: "Pink Tulip", price: 52, stock: 28, category: "Tulip", description: "1 single pink tulip stem", status: "active" },
    { id: "pink-orchid", name: "Pink Orchid", price: 70, stock: 12, category: "Orchid", description: "1 single pink orchid stem", status: "active" }
  ],
  orders: [
    { id: "PS-204881", customer: "Maya Roberts", email: "maya@example.com", address: "18 Willow Lane, Portland, OR", region: "Portland", items: [{ name: "Pink Garden Rose", quantity: 2, price: 68 }, { name: "Lavender Stem", quantity: 1, price: 36 }], total: 172, status: "confirmed", paymentMethod: "card", createdAt: "2026-12-03T10:42:00Z" },
    { id: "PS-204879", customer: "Daniel Kim", email: "daniel@example.com", address: "44 Market Street, Seattle, WA", region: "Seattle", items: [{ name: "Golden Sunflower", quantity: 3, price: 48 }], total: 144, status: "processing", paymentMethod: "paypal", createdAt: "2026-12-03T09:18:00Z" },
    { id: "PS-204872", customer: "Amelia Scott", email: "amelia@example.com", address: "9 Garden Row, Austin, TX", region: "Austin", items: [{ name: "Pink Tulip", quantity: 4, price: 52 }], total: 208, status: "confirmed", paymentMethod: "bank", createdAt: "2026-12-02T16:05:00Z" },
    { id: "PS-204866", customer: "Noah Williams", email: "noah@example.com", address: "72 Oak Avenue, Boston, MA", region: "Boston", items: [{ name: "Pink Orchid", quantity: 1, price: 70 }], total: 70, status: "refunded", paymentMethod: "card", createdAt: "2026-12-02T12:31:00Z" }
  ],
  enquiries: [
    { id: "EN-001", name: "Sofia Green", email: "sofia@example.com", subject: "Wedding flower enquiry", message: "I need soft pink stems for a 120 guest wedding.", unread: true, createdAt: "2026-12-03T10:50:00Z" },
    { id: "EN-002", name: "Marcus Bell", email: "marcus@example.com", subject: "Restaurant interior", message: "Can you prepare a weekly floral plan for our dining room?", unread: true, createdAt: "2026-12-03T10:20:00Z" }
  ],
  refunds: [
    { id: "RF-001", orderId: "PS-204866", customer: "Noah Williams", amount: 70, reason: "Delivery damaged", status: "pending", createdAt: "2026-12-02T13:00:00Z" }
  ]
};

await initializeStore(defaultStore);

app.get("/api/health", async (_request, response, next) => {
  try {
    await checkStore();
    response.json({ status: "ok", database: "connected", service: "Petal & Stem Super Admin API" });
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/login", async (request, response, next) => {
  response.set("Cache-Control", "no-store");
  if (!isTrustedOrigin(request)) {
    return response.status(403).json({ error: "Request origin is not allowed." });
  }

  const authConfig = getAdminAuthConfig();
  if (!authConfig) {
    return response.status(503).json({ error: "Admin login has not been configured." });
  }

  const addressHash = hashLoginAddress(request.ip || "unknown", authConfig.sessionSecret);
  try {
    await cleanupExpiredAdminSessions();
    if (await countRecentAdminLoginAttempts(addressHash) >= 5) {
      return response.status(429).json({ error: "Too many sign-in attempts. Try again in 15 minutes." });
    }

    const username = typeof request.body?.username === "string" ? request.body.username : "";
    const password = typeof request.body?.password === "string" ? request.body.password : "";
    const usernameMatches = username.length <= 128 &&
      matchesAdminUsername(username, authConfig.username);
    const passwordMatches = password.length <= 1024 &&
      await verifyAdminPassword(password, authConfig.passwordHash);
    if (!usernameMatches || !passwordMatches) {
      await recordAdminLoginAttempt(addressHash);
      return response.status(401).json({ error: "Incorrect username or password." });
    }

    await clearAdminLoginAttempts(addressHash);
    const token = createSessionToken();
    const expiresAt = new Date(Date.now() + sessionDurationMs);
    await createAdminSession(hashSessionToken(token), expiresAt);
    setSessionCookie(request, response, token, sessionDurationMs / 1000);
    response.set("Cache-Control", "no-store");
    return response.json({ username: authConfig.username });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/auth/session", async (request, response, next) => {
  response.set("Cache-Control", "no-store");
  const authConfig = getAdminAuthConfig();
  const token = readSessionToken(request);
  if (!authConfig || !token) {
    return response.status(401).json({ authenticated: false });
  }
  try {
    const active = await hasActiveAdminSession(hashSessionToken(token));
    if (!active) return response.status(401).json({ authenticated: false });
    return response.json({ authenticated: true, username: authConfig.username });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/auth/logout", async (request, response, next) => {
  response.set("Cache-Control", "no-store");
  if (!isTrustedOrigin(request)) {
    return response.status(403).json({ error: "Request origin is not allowed." });
  }
  const token = readSessionToken(request);
  try {
    if (token) await deleteAdminSession(hashSessionToken(token));
    clearSessionCookie(request, response);
    return response.status(204).end();
  } catch (error) {
    return next(error);
  }
});



app.get("/api/dashboard", requireAdmin, async (request, response, next) => {
  try {
    const [orders, refunds] = await Promise.all([
      listRecords("orders", true),
      listRecords("refunds")
    ]);
    const period = requestPeriod(request.query.period);
    const successful = orders.filter((order) => order.status !== "refunded");
    const revenue = successful.reduce((sum, order) => sum + Number(order.total), 0);
    const regions = orders.reduce((result, order) => {
      result[order.region] = (result[order.region] || 0) + Number(order.total);
      return result;
    }, {});
    response.json({
      period,
      revenue,
      orders: orders.length,
      successfulOrders: successful.length,
      averageOrder: successful.length ? revenue / successful.length : 0,
      refunds: refunds.length,
      regions,
      recentOrders: orders.slice(0, 5),
      salesSeries: buildSalesSeries(successful, period),
      topProducts: topProducts(orders),
      leastProducts: leastProducts(orders)
    });
  } catch (error) {
    next(error);
  }
});

function topProducts(orders) {
  const totals = {};
  orders.forEach((order) => order.items.forEach((item) => {
    totals[item.name] = (totals[item.name] || 0) + Number(item.quantity || item.qty || 0);
  }));
  return Object.entries(totals)
    .sort((a, b) => b[1] - a[1])
    .map(([name, quantity]) => ({ name, quantity }));
}

function leastProducts(orders) {
  return topProducts(orders).slice().sort((a, b) => a.quantity - b.quantity);
}

function requestPeriod(period) {
  return ["daily", "weekly", "monthly", "yearly"].includes(period) ? period : "daily";
}

function startOfWeek(date) {
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  return start;
}

function salesBucket(date, period) {
  if (period === "daily") return date.toISOString().slice(0, 10);
  if (period === "weekly") return startOfWeek(date).toISOString().slice(0, 10);
  if (period === "monthly") return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  return String(date.getUTCFullYear());
}

function buildSalesSeries(orders, period) {
  const now = new Date();
  const buckets = Array.from({ length: 7 }, (_, index) => {
    const offset = index - 6;
    let start;
    if (period === "daily") {
      start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset));
    } else if (period === "weekly") {
      start = startOfWeek(now);
      start.setUTCDate(start.getUTCDate() + offset * 7);
    } else if (period === "monthly") {
      start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
    } else {
      start = new Date(Date.UTC(now.getUTCFullYear() + offset, 0, 1));
    }

    const label = period === "daily"
      ? new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" }).format(start)
      : period === "weekly"
        ? `${start.getUTCMonth() + 1}/${start.getUTCDate()}`
        : period === "monthly"
          ? new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(start)
          : String(start.getUTCFullYear());

    return { key: salesBucket(start, period), label, value: 0 };
  });
  const bucketByKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));

  for (const order of orders) {
    const createdAt = new Date(order.createdAt);
    if (Number.isNaN(createdAt.getTime())) continue;
    const bucket = bucketByKey.get(salesBucket(createdAt, period));
    if (bucket) bucket.value = Math.round((bucket.value + Number(order.total)) * 100) / 100;
  }

  return buckets.map(({ label, value }) => ({ label, value }));
}

app.get("/api/products", async (_request, response, next) => {
  try {
    const products = await listRecords("products", true);
    response.json(products.map((product) => ({
      ...product,
      imageUrl: product.imageUrl ? `/api/products/${encodeURIComponent(product.id)}/image` : null
    })));
  } catch (error) {
    next(error);
  }
});

app.get("/api/products/:id/image", async (request, response, next) => {
  try {
    const product = await getRecord("products", request.params.id);
    if (!product) return response.status(404).json({ error: "Product not found." });
    const image = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/i.exec(product.imageUrl || "");
    if (!image) return response.status(404).json({ error: "Product image not found." });
    response.set("Cache-Control", "public, max-age=86400");
    response.type(image[1]);
    response.send(Buffer.from(image[2], "base64"));
  } catch (error) {
    next(error);
  }
});

app.get("/api/products/:id", async (request, response, next) => {
  try {
    const product = await getRecord("products", request.params.id);
    if (!product) return response.status(404).json({ error: "Product not found." });
    response.json(product);
  } catch (error) {
    next(error);
  }
});

app.post("/api/products", requireAdmin, upload.single("image"), async (request, response, next) => {
  const { name, price, stock, category, description } = request.body;
  const numericPrice = Number(price);
  const numericStock = Number(stock || 0);
  if (!name?.trim() || !description?.trim() || !Number.isFinite(numericPrice) || numericPrice <= 0 ||
      !Number.isInteger(numericStock) || numericStock < 0 || numericStock > 2147483647) {
    return response.status(400).json({ error: "A name, description, positive price, and valid stock quantity are required." });
  }

  const imageUrl = request.file
    ? `data:${request.file.mimetype};base64,${request.file.buffer.toString("base64")}`
    : null;
  const product = {
    id: `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`,
    name: name.trim(),
    price: numericPrice,
    stock: numericStock,
    category: category || "Flower",
    description: description.trim(),
    status: "active",
    imageName: request.file?.originalname || null,
    imageUrl
  };
  try {
    response.status(201).json(await insertRecord("products", product));
  } catch (error) {
    next(error);
  }
});

app.put("/api/products/:id", requireAdmin, async (request, response, next) => {
  const changes = { ...request.body };
  delete changes.id;
  if (changes.name !== undefined && !changes.name.trim()) {
    return response.status(400).json({ error: "Product name cannot be empty." });
  }
  if (changes.description !== undefined && !changes.description.trim()) {
    return response.status(400).json({ error: "Product description cannot be empty." });
  }
  if (changes.price !== undefined) {
    changes.price = Number(changes.price);
    if (!Number.isFinite(changes.price) || changes.price <= 0) {
      return response.status(400).json({ error: "Product price must be greater than zero." });
    }
  }
  if (changes.stock !== undefined) {
    changes.stock = Number(changes.stock);
    if (!Number.isInteger(changes.stock) || changes.stock < 0 || changes.stock > 2147483647) {
      return response.status(400).json({ error: "Product stock must be a non-negative whole number." });
    }
  }
  try {
    const product = await updateRecord("products", request.params.id, changes);
    if (!product) return response.status(404).json({ error: "Product not found." });
    response.json(product);
  } catch (error) {
    next(error);
  }
});

app.delete("/api/products/:id", requireAdmin, async (request, response, next) => {
  try {
    const deleted = await deleteRecord("products", request.params.id);
    if (!deleted) return response.status(404).json({ error: "Product not found." });
    response.json({ deleted: request.params.id });
  } catch (error) {
    next(error);
  }
});

app.get("/api/orders", requireAdmin, async (_request, response, next) => {
  try {
    response.json(await listRecords("orders", true));
  } catch (error) {
    next(error);
  }
});

app.post("/api/orders", async (request, response, next) => {
  const order = request.body;
  if (typeof order.id !== "string" || !order.id.trim() ||
      typeof order.customer !== "string" || !order.customer.trim() ||
      typeof order.address !== "string" || !order.address.trim() ||
      !Array.isArray(order.items) || order.items.length === 0) {
    return response.status(400).json({ error: "Invalid order payload." });
  }
  if (order.paymentMethod && !["card", "paypal", "bank"].includes(order.paymentMethod)) {
    return response.status(400).json({ error: "Invalid payment method." });
  }
  try {
    const result = await createOrderWithInventory({
      id: order.id.trim(),
      customer: order.customer.trim(),
      email: typeof order.email === "string" ? order.email : "",
      address: order.address.trim(),
      region: typeof order.region === "string" && order.region.trim() ? order.region.trim() : "Unspecified",
      status: "received",
      paymentMethod: order.paymentMethod || "card",
      createdAt: new Date().toISOString(),
      items: order.items
    });
    response.status(201).json({ ...result.order, inventory: result.inventory });
  } catch (error) {
    next(error);
  }
});

app.get("/api/orders/:id", async (request, response, next) => {
  try {
    const order = await getRecord("orders", request.params.id);
    if (!order) return response.status(404).json({ error: "Order not found." });
    response.json(order);
  } catch (error) {
    next(error);
  }
});

app.patch("/api/orders/:id/status", requireAdmin, async (request, response, next) => {
  if (!["confirmed", "processing", "shipped", "refunded", "received", "packing", "transit", "delivered"].includes(request.body.status)) {
    return response.status(400).json({ error: "Invalid status." });
  }
  try {
    const order = await updateRecord("orders", request.params.id, { status: request.body.status });
    if (!order) return response.status(404).json({ error: "Order not found." });
    response.json(order);
  } catch (error) {
    next(error);
  }
});

app.get("/api/enquiries", requireAdmin, async (_request, response, next) => {
  try {
    response.json(await listRecords("enquiries", true));
  } catch (error) {
    next(error);
  }
});

app.post("/api/enquiries", async (request, response, next) => {
  const { name, email, subject, message } = request.body;
  if (!name || !email || !message) {
    return response.status(400).json({ error: "Name, email, and message are required." });
  }
  const enquiry = {
    id: `EN-${Date.now()}`,
    name,
    email,
    subject: subject || "Storefront enquiry",
    message,
    unread: true,
    createdAt: new Date().toISOString()
  };
  try {
    response.status(201).json(await insertRecord("enquiries", enquiry));
  } catch (error) {
    next(error);
  }
});

app.patch("/api/enquiries/:id/read", requireAdmin, async (request, response, next) => {
  try {
    const enquiry = await updateRecord("enquiries", request.params.id, { unread: false });
    if (!enquiry) return response.status(404).json({ error: "Enquiry not found." });
    response.json(enquiry);
  } catch (error) {
    next(error);
  }
});

app.get("/api/refunds", requireAdmin, async (_request, response, next) => {
  try {
    response.json(await listRecords("refunds"));
  } catch (error) {
    next(error);
  }
});

app.patch("/api/refunds/:id", requireAdmin, async (request, response, next) => {
  if (!["pending", "approved", "rejected"].includes(request.body.status)) {
    return response.status(400).json({ error: "Invalid refund status." });
  }
  try {
    const refund = await updateRefundStatus(request.params.id, request.body.status);
    if (!refund) return response.status(404).json({ error: "Refund not found." });
    response.json(refund);
  } catch (error) {
    next(error);
  }
});

app.use((error, _request, response, _next) => {
  console.error(error.message);
  response.status(error.status || 500).json({ error: error.message || "Server error." });
});

if (!process.env.VERCEL) {
  app.listen(port, () => console.log(`Super Admin API running at http://localhost:${port}`));
}

export default app;
