# order-system-idempotency

## The problem

The internet was slow, so a customer pressed the order button twice. They wanted one pair of shoes and got two.

The task was to build a small order system where, whatever happens, only one order is placed. Disabling the button isn't enough, so both the frontend and the backend needed protection.

## How I approached it

A double order can happen in several ways: a quick second tap, a retry after a timeout, a page refresh, or requests sent straight to the server. One guard can't cover all of these, so there are layers.

1. **A lock in the browser.** A React ref blocks the second tap immediately, without waiting for the button to re-render as disabled.
2. **One key per purchase.** Each intended order gets a random idempotency key. It stays in localStorage until the server gives a final answer, so a retry or refresh reuses it.
3. **The database decides.** The key column is UNIQUE and the insert uses `ON CONFLICT DO NOTHING`. There is no "check first, then insert" gap for a second request to slip through.

The first request gets `201`. A repeat gets `200` with the original order. The same key with different details gets `409`.

## Built with

Next.js, TypeScript and Tailwind on the frontend. Express, TypeScript, SQLite and Zod on the backend.

## Run it

You need Git and a recent version of Node.js.

```bash
git clone https://github.com/Mashrur-Kabir/booking-system-idempotency.git
cd booking-system-idempotency
```

Terminal 1:

```bash
cd backend
npm install
npm run typecheck
npm test
npm run dev
```

Terminal 2:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000. The API runs on port 4001.

## Test it in the browser

| Do this                               | What should happen                              |
| ------------------------------------- | ----------------------------------------------- |
| Press "Simulate double-click"         | The second click is stopped. One order is added |
| Press "Send 2 raw requests"           | One `201`, one `200`, same order number         |
| Double-click "Place order" quickly    | One order is added                              |
| Stop the backend, then place an order | "Retry this order" appears                      |
| Refresh the page                      | It still offers the retry                       |
| Start the backend and press Retry     | Exactly one order is added                      |

Press "Order another pair" to get the order button back.

## Test it with curl (Windows PowerShell)

Keep the backend running. The DELETE line erases all saved orders.

```powershell
cd $env:TEMP
$u = "http://localhost:4001/api/orders"
$h = "Content-Type: application/json"
Set-Content a.json '{"idempotency_key":"test-key-001","product_name":"Running Shoes","quantity":1}' -Encoding ascii
Set-Content b.json '{"idempotency_key":"test-key-001","product_name":"Running Shoes","quantity":2}' -Encoding ascii
Set-Content bad.json '{"idempotency_key":"test-key-002","product_name":"Running Shoes","quantity":999}' -Encoding ascii
Set-Content race.json '{"idempotency_key":"race-key-001","product_name":"Running Shoes","quantity":1}' -Encoding ascii

curl.exe -i -X DELETE $u
curl.exe -i -X POST $u -H $h -d "@a.json"
curl.exe -i -X POST $u -H $h -d "@a.json"
curl.exe -i -X POST $u -H $h -d "@b.json"
curl.exe -i -X POST $u -H $h -d "@bad.json"
curl.exe --parallel --parallel-immediate -s -o NUL -w "%{http_code}\n" -X POST -H $h -d "@race.json" "${u}?n=[1-10]"
curl.exe -s $u
```

## What I got

| Test                                | Result                                |
| ----------------------------------- | ------------------------------------- |
| Type check                          | No errors                             |
| Automated tests                     | 8 of 8 passed                         |
| First order, then the same again    | `201`, then `200` with the same order |
| Same key, different quantity        | `409`                                 |
| Quantity of 999                     | `400`                                 |
| 10 parallel requests with one key   | One `201`, nine `200`                 |
| Orders saved after all of the above | 2, one per valid key                  |
| Browser checks                      | No duplicate orders                   |

Order numbers can skip (1, then 4). Blocked repeats use up an ID without saving a row.

## Design

I wanted it to feel like a small shoe boutique rather than a plain checkout form: deep emerald and champagne gold, Italiana for headings, Jost for text, an arched display with a line-drawn shoe, and a turning seal. The animations only move, scale or fade, and switch off if your system asks for reduced motion.

## How I used AI

I used Claude for much of this: the structure, the code, the tests, the design and this README draft. I ran everything on my own machine, sent back the errors and results, and asked for changes, including a new look for the interface. Some first attempts were wrong, such as two failing tests and a broken curl command, and they were fixed after I ran them.

## Limits

There is no login or payment. `DELETE /api/orders` is left open for testing. Clearing browser storage during an unconfirmed order loses its key. SQLite suits a demo, not a large shop.
