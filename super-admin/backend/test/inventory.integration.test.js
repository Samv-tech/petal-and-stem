import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });

test("orders atomically decrement stock and reject overselling", {
  skip: !process.env.DATABASE_URL
}, async () => {
  const {
    createOrderWithInventory,
    deleteRecord,
    getRecord,
    initializeStore,
    insertRecord
  } = await import("../store.js");
  await initializeStore({ products: [], orders: [], enquiries: [], refunds: [] });

  const suffix = randomUUID();
  const productId = `inventory-test-${suffix}`;
  const firstOrderId = `inventory-test-first-${suffix}`;
  const oversellOrderId = `inventory-test-oversell-${suffix}`;
  const concurrentOrderIds = [
    `inventory-test-concurrent-a-${suffix}`,
    `inventory-test-concurrent-b-${suffix}`
  ];

  await insertRecord("products", {
    id: productId,
    name: "Inventory integration fixture",
    price: 2.5,
    stock: 4,
    status: "active"
  });

  try {
    const first = await createOrderWithInventory({
      id: firstOrderId,
      customer: "Integration test",
      address: "Test address",
      status: "confirmed",
      createdAt: new Date().toISOString(),
      items: [
        { id: productId, quantity: 1 },
        { id: productId, quantity: 2 }
      ]
    });

    assert.equal(first.order.items.length, 1);
    assert.equal(first.order.items[0].quantity, 3);
    assert.equal(first.order.total, 7.5);
    assert.equal((await getRecord("products", productId)).stock, 1);

    await assert.rejects(
      createOrderWithInventory({
        id: oversellOrderId,
        customer: "Integration test",
        address: "Test address",
        status: "confirmed",
        createdAt: new Date().toISOString(),
        items: [{ id: productId, quantity: 2 }]
      }),
      (error) => error.status === 409
    );
    assert.equal(await getRecord("orders", oversellOrderId), null);
    assert.equal((await getRecord("products", productId)).stock, 1);

    const results = await Promise.allSettled(concurrentOrderIds.map((id) =>
      createOrderWithInventory({
        id,
        customer: "Integration test",
        address: "Test address",
        status: "confirmed",
        createdAt: new Date().toISOString(),
        items: [{ id: productId, quantity: 1 }]
      })
    ));

    assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
    assert.equal(results.filter((result) => result.status === "rejected" && result.reason.status === 409).length, 1);
    assert.equal((await getRecord("products", productId)).stock, 0);
  } finally {
    await Promise.all([
      deleteRecord("orders", firstOrderId),
      deleteRecord("orders", oversellOrderId),
      ...concurrentOrderIds.map((id) => deleteRecord("orders", id)),
      deleteRecord("products", productId)
    ]);
  }
});
