import { describe, it, expect, beforeAll } from "vitest";

const BASE = process.env.API_URL || "http://localhost:4000";

async function call(path: string, init: RequestInit = {}, token?: string) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(BASE + path, { ...init, headers });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body: body as any };
}

let buyerToken = "";

beforeAll(async () => {
  const r = await call("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "a@a.com", password: "12345678" }),
  });
  buyerToken = r.body.token;
});

describe("API integration tests (server must be running)", () => {
  it("health check works", async () => {
    const r = await call("/health");
    expect(r.status).toBe(200);
    expect(r.body.ok).toBe(true);
  });

  it("public product list works", async () => {
    const r = await call("/api/products");
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.items)).toBe(true);
  });

  it("vendor route needs login", async () => {
    const r = await call("/api/products/vendor/mine");
    expect(r.status).toBe(401);
  });

  it("buyer cannot use vendor route (role check)", async () => {
    const r = await call("/api/products/vendor/mine", {}, buyerToken);
    expect(r.status).toBe(403);
  });

  it("webhook rejects a bad signature", async () => {
    const r = await call("/api/webhooks/stripe", {
      method: "POST",
      body: JSON.stringify({ id: "evt_fake", type: "payment_intent.succeeded" }),
    });
    expect(r.status).toBe(400);
  });

  it("payment is idempotent: paying twice does not double process", async () => {
    const list = await call("/api/products");
    const product = list.body.items.find((p: any) => p.stock > 0);
    const order = await call(
      "/api/checkout",
      { method: "POST", body: JSON.stringify({ items: [{ productId: product.id, qty: 1 }] }) },
      buyerToken
    );
    expect(order.status).toBe(201);

    const first = await call(`/api/orders/${order.body.orderId}/mock-pay`, { method: "POST" }, buyerToken);
    expect(first.body.status).toBe("PAID");

    const second = await call(`/api/orders/${order.body.orderId}/mock-pay`, { method: "POST" }, buyerToken);
    expect(second.body.duplicate).toBe(true);
  });
})