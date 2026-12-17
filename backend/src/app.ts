import express, { Express } from "express";
import cors from "cors";
import { OrderRepository } from "./persistence/OrderRepository";
import { ordersRouter } from "./routes/orders";

export function createApp(repo: OrderRepository): Express {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.use("/api/orders", ordersRouter(repo));

  return app;
}
