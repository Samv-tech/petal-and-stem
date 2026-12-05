import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import pg from "pg";

const { Pool } = pg;
const storePath = process.env.DATA_FILE || path.join(process.cwd(), "data.json");
const recordTypes = new Set(["products", "orders", "enquiries", "refunds"]);

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required. Configure a PostgreSQL connection before starting the Super Admin API.");
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 3,
  connectionTimeoutMillis: 5000
});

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
  await pool.query(`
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
  await pool.query(`
    CREATE INDEX IF NOT EXISTS app_records_type_position_idx
    ON app_records (record_type, position)
  `);

  for (const type of recordTypes) {
    for (const record of initialStore[type] || []) {
      await pool.query(
        `INSERT INTO app_records (record_type, id, data)
         VALUES ($1, $2, $3::jsonb)
         ON CONFLICT (record_type, id) DO NOTHING`,
        [type, record.id, JSON.stringify(record)]
      );
    }
  }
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
