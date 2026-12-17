import request from "supertest";
import { describe, expect, test } from "@jest/globals";
import { createDb } from "../../persistence/db";
import { OrderRepository } from "../../persistence/OrderRepository";
import { createApp } from "../../app";

function buildApp() {
  const repo = new OrderRepository(createDb(":memory:"));
  return createApp(repo);
}

describe("POST /api/orders — the double-click scenario, for real", () => {
  test("two IDENTICAL requests fired with no delay between them (the actual double-click/slow-network bug) still produce exactly one order", async () => {
    const app = buildApp();
    const payload = {
      idempotency_key: "race-key-001",
      product_name: "Running Shoes",
      quantity: 1,
    };

    // No await between these two — this is a genuine race, not a simulation of one.
    const [res1, res2] = await Promise.all([
      request(app).post("/api/orders").send(payload),
      request(app).post("/api/orders").send(payload),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([200, 201]); // one created it, one was told "already done"

    const listRes = await request(app).get("/api/orders");
    expect(listRes.body.orders.length).toBe(1); // the actual proof: only one order exists
  });

  test("malformed payload is rejected with 400", async () => {
    const app = buildApp();
    const res = await request(app)
      .post("/api/orders")
      .send({ product_name: "Shoes" }); // missing key, quantity
    expect(res.status).toBe(400);
  });

  test("quantity above the allowed max is rejected", async () => {
    const app = buildApp();
    const res = await request(app).post("/api/orders").send({
      idempotency_key: "key-quantity-001",
      product_name: "Running Shoes",
      quantity: 999,
    });
    expect(res.status).toBe(400);
  });

  test("the same key with a different quantity is rejected with 409", async () => {
    const app = buildApp();
    const body = {
      idempotency_key: "key-reuse-001",
      product_name: "Running Shoes",
      quantity: 1,
    };
    await request(app).post("/api/orders").send(body).expect(201);
    await request(app)
      .post("/api/orders")
      .send({ ...body, quantity: 2 })
      .expect(409);
  });
});
