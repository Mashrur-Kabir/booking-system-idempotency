import { createDb } from "../db";
import { OrderRepository } from "../OrderRepository";
import { beforeEach, describe, expect, test } from "@jest/globals";

describe("OrderRepository — idempotency guarantee", () => {
  let repo: OrderRepository;

  beforeEach(() => {
    repo = new OrderRepository(createDb(":memory:"));
  });

  test("a new idempotency key creates a genuinely new order", () => {
    const { order, wasDuplicate } = repo.createOrder(
      "key-1",
      "Running Shoes",
      1,
    );
    expect(wasDuplicate).toBe(false);
    expect(order.productName).toBe("Running Shoes");
    expect(repo.listOrders().length).toBe(1);
  });

  test("the SAME idempotency key called twice returns the SAME order, and creates only one row", () => {
    const first = repo.createOrder("key-2", "Running Shoes", 1);
    const second = repo.createOrder("key-2", "Running Shoes", 1);

    expect(first.wasDuplicate).toBe(false);
    expect(second.wasDuplicate).toBe(true);
    expect(second.order.id).toBe(first.order.id); // exact same row, not a new one
    expect(repo.listOrders().length).toBe(1); // critically: only ONE order exists
  });

  test("calling the same key many times in a tight loop still produces exactly one order", () => {
    for (let i = 0; i < 20; i++) {
      repo.createOrder("key-hammered", "Running Shoes", 1);
    }
    expect(repo.listOrders().length).toBe(1);
  });

  test("different idempotency keys are genuinely different orders (sanity check against over-deduping)", () => {
    repo.createOrder("key-a", "Running Shoes", 1);
    repo.createOrder("key-b", "Running Shoes", 1);
    expect(repo.listOrders().length).toBe(2);
  });
});
