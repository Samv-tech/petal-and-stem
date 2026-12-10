const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function isValidEmail(value) {
  return typeof value === "string" && emailPattern.test(value.trim());
}

export function buildOrderConfirmationEmail(order) {
  const items = Array.isArray(order.items) ? order.items : [];
  const quantity = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  const formattedTotal = Number(order.total || 0).toLocaleString("en-US", {
    style: "currency",
    currency: "USD"
  });
  const itemRows = items.map((item) => {
    const lineTotal = Number(item.price || 0) * Number(item.quantity || 0);
    return `<tr><td>${escapeHtml(item.name)}</td><td>${Number(item.quantity)}</td><td>${lineTotal.toLocaleString("en-US", { style: "currency", currency: "USD" })}</td></tr>`;
  }).join("");

  return {
    subject: `Order received - ${order.id}`,
    text: [
      `Thank you for your order, ${order.customer}.`,
      `Order ID: ${order.id}`,
      `Quantity: ${quantity}`,
      `Amount: ${formattedTotal}`,
      "You can track your order on our website using the Order ID."
    ].join("\n"),
    html: `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#18362c"><h1>Thank you for your order</h1><p>Hi ${escapeHtml(order.customer)}, your order has been received.</p><p><strong>Order ID:</strong> ${escapeHtml(order.id)}<br><strong>Total quantity:</strong> ${quantity}<br><strong>Amount:</strong> ${formattedTotal}</p><table cellpadding="8" cellspacing="0" border="1" style="border-collapse:collapse"><thead><tr><th>Item</th><th>Quantity</th><th>Amount</th></tr></thead><tbody>${itemRows}</tbody></table><p>Track your order on the Petal &amp; Stem website using your Order ID.</p></body></html>`
  };
}

export async function sendOrderConfirmationEmail(order, environment = process.env) {
  if (!environment.RESEND_API_KEY || !environment.ORDER_EMAIL_FROM) {
    throw new Error("Order email is not configured.");
  }
  if (!isValidEmail(order.email)) {
    throw new Error("The order does not have a valid customer email.");
  }

  const message = buildOrderConfirmationEmail(order);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${environment.RESEND_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: environment.ORDER_EMAIL_FROM,
      to: [order.email.trim()],
      subject: message.subject,
      text: message.text,
      html: message.html
    })
  });

  if (!response.ok) {
    throw new Error(`Order email provider returned ${response.status}.`);
  }

  return response.json();
}
