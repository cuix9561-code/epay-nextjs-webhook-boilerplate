/**
 * Simple in-memory order status store.
 *
 * This is a **demonstration / scaffold** replacement for a real database.
 * In production, replace the internal Map with your actual database
 * queries (e.g. Prisma / Drizzle / Supabase).
 *
 * Usage:
 * ```ts
 * import { orderStore } from '../../utils/orderStore';
 * orderStore.setOrderStatus('ORD-001', 'paid');
 * const status = orderStore.getOrderStatus('ORD-001'); // 'paid'
 * ```
 */

export type OrderStatus = 'pending' | 'paid' | 'failed';

class OrderStore {
  private store: Map<string, OrderStatus>;

  constructor() {
    this.store = new Map();
  }

  /**
   * Set (or update) the payment status for an order.
   *
   * @param outTradeNo - The unique order number from your system
   * @param status     - One of `'pending'`, `'paid'`, or `'failed'`
   */
  setOrderStatus(outTradeNo: string, status: OrderStatus): void {
    this.store.set(outTradeNo, status);
  }

  /**
   * Retrieve the payment status for an order.
   *
   * @param outTradeNo - The unique order number from your system
   * @returns The current status, or `null` if the order was never recorded
   */
  getOrderStatus(outTradeNo: string): OrderStatus | null {
    return this.store.get(outTradeNo) ?? null;
  }
}

/** Singleton instance shared across the application. */
export const orderStore = new OrderStore();
