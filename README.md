# Epay Next.js Webhook Boilerplate

A ready-to-use [Next.js](https://nextjs.org) API route scaffold for handling **Epay asynchronous payment notifications** (webhooks). Includes TypeScript types, ASCII-sorted MD5 sign verification, and a clean, extensible handler.

## Features

- ✅ Full TypeScript support with typed callback parameters
- ✅ ASCII dictionary-order key sorting (Epay-compatible)
- ✅ MD5 sign generation & verification using Node.js built-in `crypto`
- ✅ Next.js API Route (`pages/api`) — works out of the box with Vercel
- ✅ Detailed error handling & logging
- ✅ Clear separation of utility functions and route handler

---

## Quick Start

### 1. Install dependencies

```bash
npm install
# or
yarn
# or
pnpm install
```

### 2. Set the merchant key

Create a `.env.local` file in the project root:

```env
EPAY_KEY=your_epay_merchant_key_here
```

> ⚠️ **Never commit `.env.local`** to version control. It is already ignored by Next.js.

### 3. Run the development server

```bash
npm run dev
# or
yarn dev
```

The callback endpoint will be available at:

```
POST http://localhost:3000/api/epay-callback
```

---

## API Route

### `POST /api/epay-callback`

Handles Epay's asynchronous payment notification.

#### Request

- **Method:** `POST`
- **Content-Type:** `application/x-www-form-urlencoded`
- **Body:** Epay callback parameters (see [Callback Parameters](#callback-parameters) below)

#### Response

| Scenario            | HTTP Status | Body                                                      |
|---------------------|-------------|-----------------------------------------------------------|
| Sign valid          | `200`       | `success` (plain text)                                    |
| Sign invalid        | `400`       | `{ "code": -1, "msg": "sign verify failed" }`            |
| Missing `sign`      | `400`       | `{ "code": -1, "msg": "missing sign parameter" }`        |
| Wrong method        | `405`       | `{ "code": -1, "msg": "method not allowed" }`            |
| Config error        | `500`       | `{ "code": -1, "msg": "server configuration error" }`    |
| Internal error      | `500`       | `{ "code": -1, "msg": "internal server error" }`         |

> ⚠️ **Important:** Epay expects a plain-text `success` response. Returning JSON indicates failure and will cause Epay to retry the callback.

---

## Callback Parameters

| Field          | Type     | Description                                      |
|----------------|----------|--------------------------------------------------|
| `pid`          | `string` | Merchant ID assigned by Epay                    |
| `out_trade_no` | `string` | Your system's unique order number               |
| `trade_no`     | `string` | Epay's system trade number                      |
| `name`         | `string` | Order name / product description                |
| `money`        | `string` | Order amount (e.g. `"10.00"`)                  |
| `param`        | `string` | Extra parameters you passed when creating the order |
| `status`       | `string` | Payment status (`"1"` = success)               |
| `addtime`      | `string` | Order creation timestamp (Unix seconds)         |
| `sign`         | `string` | MD5 signature for verification                  |
| `sign_type`    | `string` | Signature type (usually `"MD5"`)               |

---

## Sign Verification Logic

1. Extract the `sign` and `sign_type` fields from the callback parameters.
2. Sort the **remaining** parameters by key in **ASCII dictionary order**.
3. Build a raw string: `key1=value1&key2=value2&keyN=valueN`
4. Append the merchant key: `rawString&key=YOUR_MERCHANT_KEY`
5. Compute the MD5 hash of the full string (lowercase hex).
6. Compare the computed hash with the received `sign`.

This logic is implemented in [`utils/epay-crypto.ts`](utils/epay-crypto.ts) and consumed by [`pages/api/epay-callback.ts`](pages/api/epay-callback.ts).

---

## Local Testing

Use `curl` to simulate an Epay callback. You will need:

- Your **merchant key** (`EPAY_KEY`)
- A **valid sign** computed offline (or copy one from a real Epay callback)

### Compute a sign (Node.js one-liner)

```bash
node -e "
const { createHash } = require('crypto');
const params = {
  pid: '1001',
  out_trade_no: '20250101001',
  trade_no: 'EP2025010100001',
  name: 'Test Product',
  money: '10.00',
  param: '',
  status: '1',
  addtime: '1735689600',
  sign_type: 'MD5'
};
const key = 'YOUR_MERCHANT_KEY';
const sorted = Object.keys(params).sort().reduce((acc, k) => { acc[k]=params[k]; return acc; }, {});
const raw = Object.entries(sorted).map(([k,v]) => k+'='+v).join('&') + '&key=' + key;
console.log('Raw string:', raw);
console.log('Sign:', createHash('md5').update(raw).digest('hex'));
"
```

### Send the test callback

```bash
curl -X POST http://localhost:3000/api/epay-callback \
  -d "pid=1001&out_trade_no=20250101001&trade_no=EP2025010100001&name=Test%20Product&money=10.00&param=&status=1&addtime=1735689600&sign_type=MD5&sign=YOUR_COMPUTED_SIGN"
```

If the sign matches, you should receive:

```
success
```

If the sign is incorrect, you'll receive:

```json
{"code":-1,"msg":"sign verify failed"}
```

---

## Deployment

### Deploy to Vercel (Recommended)

1. Push this project to a GitHub repository.
2. Import the repository into [Vercel](https://vercel.com/new).
3. Add the environment variable in Vercel's dashboard:

   | Name       | Value                     |
   |------------|---------------------------|
   | `EPAY_KEY` | Your Epay merchant key    |

4. Deploy! Your callback URL will be:

   ```
   https://your-project.vercel.app/api/epay-callback
   ```

5. Set this URL as your Epay callback/notify URL in the Epay merchant backend.

### Deploy to Other Platforms

- **Railway / Render / Fly.io:** Set the `EPAY_KEY` environment variable and use the standard Next.js build command.
- **Docker:** Build with `npm run build` and start with `npm start`.

---

## Project Structure

```
epay-nextjs-webhook-boilerplate/
├── pages/
│   └── api/
│       ├── epay-callback.ts         # Next.js API route handler (Epay webhook)
│       └── check-order-status.ts    # Order status polling API endpoint
├── utils/
│   ├── epay-crypto.ts               # Sign & verification utilities
│   └── orderStore.ts                # In-memory order status store
├── .env.local                       # Local environment variables (ignored by git)
├── package.json
├── tsconfig.json
└── README.md
```

---

## Order Status Polling

After the user is redirected to the payment page (or the Epay QR-code page), the frontend can **poll** the `/api/check-order-status` endpoint to detect when the Epay callback has been received and processed.

### `GET /api/check-order-status?out_trade_no=xxx`

#### Query Parameters

| Parameter       | Type     | Required | Description                                  |
|-----------------|----------|----------|----------------------------------------------|
| `out_trade_no`  | `string` | ✅       | The unique order number from your system     |

#### Response

```json
{
  "success": true,
  "status": "paid" | "pending" | "not_found",
  "orderNo": "ORD-001"
}
```

| Scenario                | `status`       | Description                                           |
|-------------------------|----------------|-------------------------------------------------------|
| Callback received       | `paid`         | Payment confirmed, order is complete                  |
| Still waiting           | `pending`      | Order exists but hasn't been paid yet                 |
| Order never created     | `not_found`    | No record for this `out_trade_no`                     |

If `out_trade_no` is missing or invalid, the endpoint returns:

```json
{
  "success": false,
  "msg": "invalid out_trade_no"
}
```

### Frontend Polling Strategy

Below is a recommended polling implementation for your payment page.

```ts
/**
 * Poll the order status endpoint until the payment is confirmed
 * or the maximum number of retries is reached.
 *
 * @param outTradeNo - The unique order number from your system
 * @param onSuccess  - Callback invoked when payment is confirmed
 * @param onTimeout  - Callback invoked when the polling times out
 * @param options    - Optional overrides (interval, maxRetries)
 */
function pollOrderStatus(
  outTradeNo: string,
  onSuccess: () => void,
  onTimeout: () => void,
  options?: { intervalMs?: number; maxRetries?: number },
): { stop: () => void } {
  const intervalMs = options?.intervalMs ?? 3000; // 3 seconds
  const maxRetries = options?.maxRetries ?? 30;   // ~90 seconds total

  let retries = 0;
  let stopped = false;

  const timer = setInterval(async () => {
    if (stopped) return;

    retries++;

    try {
      const res = await fetch(
        `/api/check-order-status?out_trade_no=${encodeURIComponent(outTradeNo)}`,
      );
      const data = await res.json();

      if (data.success && data.status === 'paid') {
        clearInterval(timer);
        onSuccess();
        return;
      }
    } catch {
      // Network error — retry on the next tick
    }

    if (retries >= maxRetries) {
      clearInterval(timer);
      onTimeout();
    }
  }, intervalMs);

  return {
    stop: () => {
      stopped = true;
      clearInterval(timer);
    },
  };
}

// -----------------------------------------------------------------------
// Usage example
// -----------------------------------------------------------------------

// Start polling after the user is redirected to the payment page
pollOrderStatus(
  'ORD-001',
  () => {
    // Payment confirmed — redirect to success page
    window.location.href = '/order/success?orderNo=ORD-001';
  },
  () => {
    // Timed out — show an error message
    alert('Payment verification timed out. Please contact support.');
  },
);
```

> ⚠️ **Note:** Replace the in-memory `OrderStore` with your actual database
> queries before deploying to production. The in-memory store is lost when
> the server restarts.

---

## License

MIT
