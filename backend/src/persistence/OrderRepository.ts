import Database from "better-sqlite3";

export interface Order {
  id: number;
  idempotencyKey: string;
  productName: string;
  quantity: number;
  status: string;
  createdAt: number;
}

export interface CreateOrderResult {
  order: Order;
  wasDuplicate: boolean;
}

interface Row {
  id: number;
  idempotency_key: string;
  product_name: string;
  quantity: number;
  status: string;
  created_at: number;
}

function rowToOrder(row: Row): Order {
  return {
    id: row.id,
    idempotencyKey: row.idempotency_key,
    productName: row.product_name,
    quantity: row.quantity,
    status: row.status,
    createdAt: row.created_at,
  };
}

export class OrderRepository {
  constructor(private db: Database.Database) {}

  /**
   * The core protection: one atomic INSERT, never "check, then insert".
   * The UNIQUE constraint on idempotency_key decides. A repeated key inserts
   * nothing (changes === 0), and the original order is returned.
   */
  createOrder(
    idempotencyKey: string,
    productName: string,
    quantity: number,
  ): CreateOrderResult {
    const result = this.db
      .prepare(
        `
      INSERT INTO orders (idempotency_key, product_name, quantity, status, created_at)
      VALUES (?, ?, ?, 'CONFIRMED', ?)
      ON CONFLICT(idempotency_key) DO NOTHING
    `,
      )
      .run(idempotencyKey, productName, quantity, Date.now());

    const row = this.db
      .prepare(`SELECT * FROM orders WHERE idempotency_key = ?`)
      .get(idempotencyKey) as Row;
    return { order: rowToOrder(row), wasDuplicate: result.changes === 0 };
  }

  listOrders(): Order[] {
    const rows = this.db
      .prepare(`SELECT * FROM orders ORDER BY created_at DESC`)
      .all() as Row[];
    return rows.map(rowToOrder);
  }

  /** Testing/QA convenience only — not part of the challenge's required behavior. */
  clearAll(): void {
    this.db.prepare(`DELETE FROM orders`).run();
  }
}
