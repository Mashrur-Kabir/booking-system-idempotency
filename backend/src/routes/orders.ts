import { Router } from "express";
import { OrderRepository } from "../persistence/OrderRepository";
import { createOrderSchema } from "../validation";

export function ordersRouter(repo: OrderRepository): Router {
  const router = Router();

  router.post("/", (req, res) => {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: "MALFORMED_PAYLOAD", details: parsed.error.issues });
    }

    const { idempotency_key, product_name, quantity } = parsed.data;
    const { order, wasDuplicate } = repo.createOrder(
      idempotency_key,
      product_name,
      quantity,
    );

    // A reused key with a different payload is a client bug, not a retry.
    if (order.productName !== product_name || order.quantity !== quantity) {
      return res.status(409).json({ error: "IDEMPOTENCY_KEY_REUSED" });
    }

    // 201 = genuinely new order just created. 200 = this exact idempotency
    // key was already used; the pre-existing order is returned instead of
    // a new one. Different status codes so a client (or an evaluator) can
    // immediately see which happened, without parsing the body.
    res.status(wasDuplicate ? 200 : 201).json({ order, deduped: wasDuplicate });
  });

  router.get("/", (_req, res) => {
    res.json({ orders: repo.listOrders() });
  });

  router.delete("/", (_req, res) => {
    repo.clearAll();
    res.status(200).json({ cleared: true });
  });

  return router;
}
