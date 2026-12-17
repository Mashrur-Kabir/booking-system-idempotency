"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const PRODUCT = "Running Shoes";
const STORAGE_KEY = "pending-order";

type Order = { id: number; quantity: number; productName: string };
type Pending = { key: string; quantity: number };

const api = () =>
  process.env.NEXT_PUBLIC_API_URL ?? `http://${window.location.hostname}:4001`;

// crypto.randomUUID is missing on plain http LAN addresses; getRandomValues is not.
const newKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");

const send = (p: Pending) =>
  fetch(`${api()}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      idempotency_key: p.key,
      product_name: PRODUCT,
      quantity: p.quantity,
    }),
    signal: AbortSignal.timeout(8000),
  });

function readPending(): Pending | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
  } catch {
    return null;
  }
}

export default function Home() {
  const [quantity, setQuantity] = useState(1);
  const [sending, setSending] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [receipt, setReceipt] = useState<Order | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [log, setLog] = useState<string[]>([]);

  // Refs change immediately; state only changes on the next render, so two
  // fast clicks could both see sending === false.
  const lock = useRef(false);
  const pending = useRef<Pending | null>(null);

  const note = (line: string) => setLog((l) => [...l, line]);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`${api()}/api/orders`);
      setOrders((await res.json()).orders);
    } catch {
      note("Could not load orders. Is the backend running on port 4001?");
    }
  }, []);

  useEffect(() => {
    // An order interrupted by a refresh keeps its key.
    const saved = readPending();
    if (saved) {
      pending.current = saved;
      setQuantity(saved.quantity);
      setUnconfirmed(true);
    }
    refresh();
  }, [refresh]);

  async function placeOrder() {
    if (lock.current) return note("Second click stopped in the browser.");
    lock.current = true;
    setSending(true);

    // One key per intended purchase, reused by every retry.
    const attempt = pending.current ??
      readPending() ?? { key: newKey(), quantity };
    pending.current = attempt;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(attempt));
    } catch {}

    try {
      const res = await send(attempt);
      if (res.status >= 500) throw new Error("server error");
      // Any other answer is final, so the key is finished with.
      pending.current = null;
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {}
      setUnconfirmed(false);
      if (res.ok) {
        const data = await res.json();
        setReceipt(data.order);
        note(
          `Server replied ${res.status}: order #${data.order.id}${data.deduped ? " (already placed)" : ""}.`,
        );
      } else {
        note(`Order rejected (${res.status}).`);
      }
      await refresh();
    } catch {
      // The order may or may not have arrived. Keep the key.
      setUnconfirmed(true);
      note("No confirmation received. Retrying is safe.");
    } finally {
      lock.current = false;
      setSending(false);
    }
  }

  function doubleClick() {
    setReceipt(null);
    setLog([]);
    placeOrder();
    placeOrder();
  }

  // Skips every browser guard to show the backend holding on its own.
  async function twoRawRequests() {
    setLog([]);
    const p = { key: newKey(), quantity };
    try {
      const replies = await Promise.all([send(p), send(p)]);
      for (const r of replies)
        note(
          `Server replied ${r.status}: order #${(await r.json()).order.id}.`,
        );
      await refresh();
    } catch {
      note("Requests failed. Is the backend running?");
    }
  }

  return (
    <main className="shop">
      <h1>Atelier Stride</h1>

      <div className="stage" aria-hidden="true">
        <div className="glow" />
        <svg
          className="shoe"
          viewBox="0 0 400 200"
          fill="none"
          stroke="#eef2ea"
          strokeWidth="3"
          strokeLinejoin="round"
        >
          <path d="M40 150V125C42 95 50 70 70 60C92 82 130 85 150 62L170 52C200 85 250 110 320 118C355 122 372 135 370 150Z" />
          <path
            d="M36 150H370C370 170 350 176 330 176H60C42 176 36 166 36 150Z"
            stroke="#d5b26e"
          />
          <path d="M172 68l-18 18M195 84l-18 18M220 97l-16 17M300 150c0-20 20-30 42-28" />
          <path
            d="M42 124C95 124 120 138 175 138H260"
            strokeDasharray="4 7"
            stroke="#d5b26e"
          />
        </svg>
        <svg className="seal" viewBox="0 0 100 100">
          <path id="ring" fill="none" d="M50 12a38 38 0 1 1-.1 0" />
          <text>
            <textPath href="#ring" textLength="236">
              one tap, one order, one pair,
            </textPath>
          </text>
        </svg>
      </div>

      <section className="panel">
        <h2>{PRODUCT}</h2>
        <p>৳ 4,500 a pair</p>
        {receipt ? (
          <div role="status" className="receipt">
            <h2>Order #{receipt.id} placed</h2>
            <p>
              {receipt.quantity} × {receipt.productName}
            </p>
            <button className="ghost mt-6" onClick={() => setReceipt(null)}>
              Order another pair
            </button>
          </div>
        ) : (
          <>
            <div className="stepper">
              <button
                className="round"
                aria-label="Fewer pairs"
                disabled={sending || unconfirmed}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                −
              </button>
              <span className="num">{quantity}</span>
              <button
                className="round"
                aria-label="More pairs"
                disabled={sending || unconfirmed}
                onClick={() => setQuantity((q) => Math.min(10, q + 1))}
              >
                +
              </button>
            </div>
            <button className="buy" onClick={placeOrder} disabled={sending}>
              {sending
                ? "Placing order…"
                : unconfirmed
                  ? "Retry this order"
                  : "Place order"}
            </button>
            {unconfirmed && (
              <p role="alert" className="mt-3">
                We couldn’t confirm your order. Retrying won’t create a second
                one.
              </p>
            )}
          </>
        )}
      </section>

      <section className="proof">
        <h2>Try to break it</h2>
        <div className="row">
          <button
            className="ghost"
            onClick={doubleClick}
            disabled={sending || unconfirmed}
          >
            Simulate double-click
          </button>
          <button className="ghost" onClick={twoRawRequests}>
            Send 2 raw requests
          </button>
        </div>
        <ul aria-live="polite">
          {log.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
        <p className="mt-4">Orders in the database: {orders.length}</p>
        <ul className="row">
          {orders.map((o) => (
            <li className="chip" key={o.id}>
              #{o.id}, {o.quantity} × {o.productName}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
