import { z } from "zod";

export const createOrderSchema = z.object({
  idempotency_key: z.string().min(10).max(128),
  product_name: z.string().min(1).max(100),
  quantity: z.number().int().min(1).max(10),
});
