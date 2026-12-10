import test from "node:test";
import assert from "node:assert/strict";
import { buildOrderConfirmationEmail, isValidEmail } from "./order-email.js";

test("validates customer email addresses", () => {
  assert.equal(isValidEmail("customer@example.com"), true);
  assert.equal(isValidEmail("not-an-email"), false);
  assert.equal(isValidEmail(""), false);
});

test("builds an order confirmation with ID, quantity, and amount", () => {
  const email = buildOrderConfirmationEmail({
    id: "PS-123",
    customer: "Sam & Alex",
    email: "customer@example.com",
    items: [
      { name: "Rose", price: 12, quantity: 2 },
      { name: "<Lily>", price: 8.5, quantity: 1 }
    ],
    total: 32.5
  });

  assert.match(email.subject, /PS-123/);
  assert.match(email.text, /Quantity: 3/);
  assert.match(email.text, /Amount: \$32\.50/);
  assert.match(email.html, /Sam &amp; Alex/);
  assert.match(email.html, /&lt;Lily&gt;/);
});
