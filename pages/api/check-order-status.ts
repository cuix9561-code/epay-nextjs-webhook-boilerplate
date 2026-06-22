import type { NextApiRequest, NextApiResponse } from 'next';
import { orderStore } from '../../utils/orderStore';

// ---------------------------------------------------------------------------
// Type definitions
// ---------------------------------------------------------------------------

export interface CheckOrderStatusQuery {
  /** The unique order number from your system */
  out_trade_no?: string;
}

export interface CheckOrderStatusResponse {
  success: boolean;
  msg?: string;
  status?: 'paid' | 'pending' | 'not_found';
  orderNo?: string;
}

// ---------------------------------------------------------------------------
// Validation helpers
// ---------------------------------------------------------------------------

const VALID_OUT_TRADE_NO_REGEX = /^[a-zA-Z0-9_]+$/;
const MAX_OUT_TRADE_NO_LENGTH = 64;

/**
 * Validate the `out_trade_no` parameter.
 *
 * Rules:
 * - Must be a non-empty string
 * - Must be ≤ 64 characters
 * - Must only contain letters (a-z, A-Z), digits (0-9), and underscores (_)
 */
function validateOutTradeNo(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return null;
  }

  const trimmed = value.trim();

  if (trimmed.length > MAX_OUT_TRADE_NO_LENGTH) {
    return null;
  }

  if (!VALID_OUT_TRADE_NO_REGEX.test(trimmed)) {
    return null;
  }

  return trimmed;
}

// ---------------------------------------------------------------------------
// Next.js API Route handler
// ---------------------------------------------------------------------------

/**
 * Check the payment status of an order.
 *
 * **Endpoint**: `GET /api/check-order-status?out_trade_no=xxx`
 *
 * Designed to be polled by the frontend payment page after the user
 * completes a payment. The frontend can call this endpoint every ~3 seconds
 * to determine whether the Epay callback has been received and processed.
 *
 * **Workflow**:
 * 1. Extract `out_trade_no` from the query string.
 * 2. Validate the parameter (non-empty, alphanumeric + underscore, ≤ 64 chars).
 * 3. Look up the order status in the in-memory store.
 * 4. Return the current status (`paid`, `pending`, or `not_found`).
 *
 * @example
 * ```bash
 * curl 'http://localhost:3000/api/check-order-status?out_trade_no=ORD-001'
 * ```
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<CheckOrderStatusResponse>,
) {
  // -----------------------------------------------------------------------
  // 1. Only accept GET requests
  // -----------------------------------------------------------------------
  if (req.method !== 'GET') {
    return res.status(405).json({
      success: false,
      msg: 'method not allowed',
    });
  }

  // -----------------------------------------------------------------------
  // 2. Extract and validate `out_trade_no`
  // -----------------------------------------------------------------------
  const { out_trade_no } = req.query as CheckOrderStatusQuery;
  const validOutTradeNo = validateOutTradeNo(out_trade_no);

  if (!validOutTradeNo) {
    return res.status(400).json({
      success: false,
      msg: 'invalid out_trade_no',
    });
  }

  // -----------------------------------------------------------------------
  // 3. Look up the order status in the in-memory store
  // -----------------------------------------------------------------------
  const status = orderStore.getOrderStatus(validOutTradeNo);

  if (!status) {
    return res.status(200).json({
      success: true,
      status: 'not_found',
      orderNo: validOutTradeNo,
    });
  }

  // Map internal statuses to the API response
  const responseStatus = status === 'paid' ? 'paid' : 'pending';

  return res.status(200).json({
    success: true,
    status: responseStatus,
    orderNo: validOutTradeNo,
  });
}
