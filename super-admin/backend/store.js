import dotenv from "dotenv";
import { attachDatabasePool } from "@vercel/functions";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Pool } = pg;
const storePath = process.env.DATA_FILE || path.join(process.cwd(), "data.json");
const recordTypes = new Set(["products", "orders", "enquiries", "refunds"]);
const backendDirectory = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: path.join(backendDirectory, ".env") });

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required. Configure a PostgreSQL connection before starting the Super Admin API.");
}

function createPool(connectionString, max) {
  const options = { connectionString, max, connectionTimeoutMillis: 15000 };
  const caCertificate = process.env.DATABASE_CA_CERT_BASE64;
  if (!caCertificate) return new Pool(options);

  const connectionUrl = new URL(connectionString);
  ["sslmode", "sslcert", "sslkey", "sslrootcert"].forEach((parameter) => {
    connectionUrl.searchParams.delete(parameter);
  });

  return new Pool({
    ...options,
    connectionString: connectionUrl.toString(),
    ssl: {
      ca: Buffer.from(caCertificate, "base64").toString("utf8"),
      rejectUnauthorized: true
    }
  });
}

const pool = createPool(process.env.DATABASE_URL, 1);
const schemaPool = createPool(
  process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL,
  1
);
attachDatabasePool(pool);

async function loadInitialStore(defaultStore) {
  try {
    const raw = await fs.readFile(storePath, "utf8");
    const legacyStore = JSON.parse(raw);
    return Object.fromEntries(
      Object.keys(defaultStore).map((type) => [type, legacyStore[type] || defaultStore[type]])
    );
  } catch (error) {
    if (error.code === "ENOENT") return defaultStore;
    throw error;
  }
}

function assertRecordType(type) {
  if (!recordTypes.has(type)) throw new Error(`Unknown record type: ${type}`);
}

export async function initializeStore(defaultStore) {
  const initialStore = await loadInitialStore(defaultStore);
  await schemaPool.query(`
    CREATE TABLE IF NOT EXISTS app_records (
      record_type TEXT NOT NULL CHECK (record_type IN ('products', 'orders', 'enquiries', 'refunds')),
      id TEXT NOT NULL,
      data JSONB NOT NULL,
      position BIGSERIAL NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (record_type, id)
    )
  `);
  await schemaPool.query(`
    CREATE INDEX IF NOT EXISTS app_records_type_position_idx
    ON app_records (record_type, position)
  `);
  await schemaPool.query(`
    CREATE TABLE IF NOT EXISTS admin_sessions (
      token_hash CHAR(64) PRIMARY KEY,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await schemaPool.query(`
    CREATE INDEX IF NOT EXISTS admin_sessions_expires_at_idx
    ON admin_sessions (expires_at)
  `);
  await schemaPool.query(`
    CREATE TABLE IF NOT EXISTS admin_login_attempts (
      address_hash CHAR(64) NOT NULL,
      attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await schemaPool.query(`
    CREATE INDEX IF NOT EXISTS admin_login_attempts_address_time_idx
    ON admin_login_attempts (address_hash, attempted_at)
  `);

  for (const type of recordTypes) {
    for (const record of initialStore[type] || []) {
      await schemaPool.query(
        `INSERT INTO app_records (record_type, id, data)
         VALUES ($1, $2, $3::jsonb)
         ON CONFLICT (record_type, id) DO NOTHING`,
        [type, record.id, JSON.stringify(record)]
      );
    }
  }

  await schemaPool.query(`
    UPDATE app_records
    SET data = jsonb_set(data, '{status}', '"active"'::jsonb, true)
    WHERE record_type = 'products'
      AND (data->>'status' IS NULL OR data->>'status' = '')
  `);
  await schemaPool.query(`
    UPDATE app_records
    SET data = jsonb_set(data, '{stock}', '0'::jsonb, true)
    WHERE record_type = 'products'
      AND (
        jsonb_typeof(data->'stock') IS DISTINCT FROM 'number'
        OR (data->>'stock') !~ '^[0-9]+$'
        OR CASE
          WHEN (data->>'stock') ~ '^[0-9]+$'
          THEN (data->>'stock')::numeric > 2147483647
          ELSE false
        END
      )
  `);
  await schemaPool.query(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'app_records_product_stock_nonnegative'
      ) THEN
        ALTER TABLE app_records
        ADD CONSTRAINT app_records_product_stock_nonnegative
        CHECK (
          record_type <> 'products'
          OR (
            (data->>'stock') ~ '^[0-9]+$'
            AND (data->>'stock')::numeric <= 2147483647
          )
        );
      END IF;
    END $$
  `);
  await schemaPool.query(`
    CREATE INDEX IF NOT EXISTS app_records_order_created_at_idx
    ON app_records ((data->>'createdAt'))
    WHERE record_type = 'orders'
  `);
  await schemaPool.end();
}

export async function checkStore() {
  await pool.query("SELECT 1");
}

export async function listRecords(type, newestFirst = false) {
  assertRecordType(type);
  const direction = newestFirst ? "DESC" : "ASC";
  const result = await pool.query(
    `SELECT data FROM app_records WHERE record_type = $1 ORDER BY position ${direction}`,
    [type]
  );
  return result.rows.map((row) => row.data);
}

export async function getRecord(type, id) {
  assertRecordType(type);
  const result = await pool.query(
    "SELECT data FROM app_records WHERE record_type = $1 AND id = $2",
    [type, id]
  );
  return result.rows[0]?.data || null;
}

export async function insertRecord(type, record) {
  assertRecordType(type);
  const result = await pool.query(
    `INSERT INTO app_records (record_type, id, data)
     VALUES ($1, $2, $3::jsonb)
     RETURNING data`,
    [type, record.id, JSON.stringify(record)]
  );
  return result.rows[0].data;
}

export async function createOrderWithInventory(order) {
  const quantities = new Map();
  for (const item of order.items) {
    if (!item || typeof item.id !== "string" || !item.id.trim()) {
      const error = new Error("Every order item must include a product ID.");
      error.status = 400;
      throw error;
    }
    const quantity = Number(item.quantity);
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      const error = new Error("Every order item must have a positive whole-number quantity.");
      error.status = 400;
      throw error;
    }
    quantities.set(item.id, (quantities.get(item.id) || 0) + quantity);
    if (!Number.isSafeInteger(quantities.get(item.id))) {
      const error = new Error("Combined product quantities exceed the supported limit.");
      error.status = 400;
      throw error;
    }
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const products = new Map();

    for (const id of [...quantities.keys()].sort()) {
      const result = await client.query(
        "SELECT data FROM app_records WHERE record_type = 'products' AND id = $1 FOR UPDATE",
        [id]
      );
      const product = result.rows[0]?.data;
      if (!product || product.status !== "active") {
        const error = new Error(`Product "${id}" is unavailable.`);
        error.status = 404;
        throw error;
      }

      const stock = Number(product.stock);
      const price = Number(product.price);
      if (!Number.isSafeInteger(stock) || stock < 0 || stock > 2147483647 ||
          !Number.isFinite(price) || price <= 0) {
        throw new Error(`Product "${product.name}" has invalid inventory data.`);
      }
      const quantity = quantities.get(id);
      if (quantity > stock) {
        const error = new Error(`Only ${stock} of "${product.name}" are currently available.`);
        error.status = 409;
        throw error;
      }
      products.set(id, { ...product, stock: stock - quantity });
    }

    const items = [...quantities].map(([id, quantity]) => {
      const product = products.get(id);
      return {
        id,
        name: product.name,
        price: Number(product.price),
        quantity
      };
    });
    const total = Math.round(
      items.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100
    ) / 100;
    const storedOrder = { ...order, items, total };

    for (const [id, product] of products) {
      await client.query(
        `UPDATE app_records
         SET data = jsonb_set(data, '{stock}', to_jsonb($2::integer), true),
             updated_at = NOW()
         WHERE record_type = 'products' AND id = $1`,
        [id, product.stock]
      );
    }

    const orderResult = await client.query(
      `INSERT INTO app_records (record_type, id, data)
       VALUES ('orders', $1, $2::jsonb)
       RETURNING data`,
      [storedOrder.id, JSON.stringify(storedOrder)]
    );
    await client.query("COMMIT");

    return {
      order: orderResult.rows[0].data,
      inventory: [...products.values()]
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateRecord(type, id, changes) {
  assertRecordType(type);
  const result = await pool.query(
    `UPDATE app_records
     SET data = data || $3::jsonb, updated_at = NOW()
     WHERE record_type = $1 AND id = $2
     RETURNING data`,
    [type, id, JSON.stringify(changes)]
  );
  return result.rows[0]?.data || null;
}

export async function deleteRecord(type, id) {
  assertRecordType(type);
  const result = await pool.query(
    "DELETE FROM app_records WHERE record_type = $1 AND id = $2 RETURNING id",
    [type, id]
  );
  return result.rowCount > 0;
}

export async function createAdminSession(tokenHash, expiresAt) {
  await pool.query(
    "INSERT INTO admin_sessions (token_hash, expires_at) VALUES ($1, $2)",
    [tokenHash, expiresAt]
  );
}

export async function cleanupExpiredAdminSessions() {
  await pool.query("DELETE FROM admin_sessions WHERE expires_at <= NOW()");
  await pool.query(
    "DELETE FROM admin_login_attempts WHERE attempted_at <= NOW() - INTERVAL '15 minutes'"
  );
}

export async function hasActiveAdminSession(tokenHash) {
  const result = await pool.query(
    "SELECT 1 FROM admin_sessions WHERE token_hash = $1 AND expires_at > NOW()",
    [tokenHash]
  );
  return result.rowCount > 0;
}

export async function deleteAdminSession(tokenHash) {
  await pool.query("DELETE FROM admin_sessions WHERE token_hash = $1", [tokenHash]);
}

export async function countRecentAdminLoginAttempts(addressHash) {
  const result = await pool.query(
    `SELECT COUNT(*)::integer AS count
     FROM admin_login_attempts
     WHERE address_hash = $1 AND attempted_at > NOW() - INTERVAL '15 minutes'`,
    [addressHash]
  );
  return result.rows[0].count;
}

export async function recordAdminLoginAttempt(addressHash) {
  await pool.query(
    `INSERT INTO admin_login_attempts (address_hash)
     VALUES ($1)`,
    [addressHash]
  );
}

export async function clearAdminLoginAttempts(addressHash) {
  await pool.query(
    "DELETE FROM admin_login_attempts WHERE address_hash = $1",
    [addressHash]
  );
}

export async function updateRefundStatus(id, status) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const refundResult = await client.query(
      "SELECT data FROM app_records WHERE record_type = 'refunds' AND id = $1 FOR UPDATE",
      [id]
    );
    const refund = refundResult.rows[0]?.data;
    if (!refund) {
      await client.query("ROLLBACK");
      return null;
    }

    const updatedResult = await client.query(
      `UPDATE app_records
       SET data = data || $2::jsonb, updated_at = NOW()
       WHERE record_type = 'refunds' AND id = $1
       RETURNING data`,
      [id, JSON.stringify({ status })]
    );

    if (status === "approved") {
      await client.query(
        `UPDATE app_records
         SET data = data || '{"status":"refunded"}'::jsonb, updated_at = NOW()
         WHERE record_type = 'orders' AND id = $1`,
        [refund.orderId]
      );
    }

    await client.query("COMMIT");
    return updatedResult.rows[0].data;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
