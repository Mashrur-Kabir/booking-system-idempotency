import path from "path";
import { createDb } from "./persistence/db";
import { OrderRepository } from "./persistence/OrderRepository";
import { createApp } from "./app";

const DB_PATH =
  process.env.DB_PATH || path.join(__dirname, "..", "data", "orders.db");
const PORT = Number(process.env.PORT) || 4001;

const db = createDb(DB_PATH);
const repo = new OrderRepository(db);
const app = createApp(repo);

app.listen(PORT, () => {
  console.log(`Order system backend listening on http://localhost:${PORT}`);
  console.log(`Persisted DB at ${DB_PATH}`);
});
