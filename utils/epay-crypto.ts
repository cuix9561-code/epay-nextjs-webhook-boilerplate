import { createHash } from 'crypto';

/**
 * Sort the keys of an object in ASCII dictionary order.
 *
 * Epay requires all parameters (except `sign`) to be sorted
 * by their key names in ASCII ascending order before signing.
 *
 * @param params - The raw key-value parameters
 * @returns A new object with keys sorted in ASCII order
 */
export function sortObjectKeys(params: Record<string, any>): Record<string, any> {
  const sorted: Record<string, any> = {};
  Object.keys(params)
    .sort()
    .forEach((key) => {
      sorted[key] = params[key];
    });
  return sorted;
}

/**
 * Build a raw sign string from parameters.
 *
 * Concatenates all key-value pairs as `key=value` joined by `&`.
 * Keys must be sorted in ASCII order beforehand (use `sortObjectKeys`).
 * Empty or undefined values should be filtered out before calling this.
 *
 * @param params - The sorted key-value parameters
 * @returns A query-string-like concatenation, e.g. "key1=val1&key2=val2"
 */
export function buildSignStr(params: Record<string, any>): string {
  return Object.entries(params)
    .map(([key, value]) => `${key}=${value}`)
    .join('&');
}

/**
 * Generate an Epay-compatible MD5 sign.
 *
 * The signing process:
 * 1. Build the raw string from sorted parameters (without `sign`)
 * 2. Append `&key={merchantKey}` to the raw string
 * 3. MD5-hash the resulting string (lowercase)
 *
 * @param params - Parameters to sign (should NOT contain the `sign` field)
 * @param key    - The merchant key assigned by Epay
 * @returns The 32-character lowercase MD5 hex string
 */
export function generateSign(params: Record<string, any>, key: string): string {
  const sorted = sortObjectKeys(params);
  const rawStr = buildSignStr(sorted) + `&key=${key}`;
  return createHash('md5').update(rawStr, 'utf8').digest('hex');
}

/**
 * Verify an incoming sign against the local computed sign.
 *
 * This should be called on the callback handler:
 * 1. Extract the `sign` field from the incoming parameters
 * 2. Remove `sign` from the parameters
 * 3. Pass the remaining parameters (with the merchant key) to this function
 *
 * @param params - Callback parameters **without** the `sign` field
 * @param key    - The merchant key assigned by Epay
 * @param sign   - The `sign` value received in the callback
 * @returns `true` if the sign matches, `false` otherwise
 */
export function verifySign(
  params: Record<string, any>,
  key: string,
  sign: string,
): boolean {
  const localSign = generateSign(params, key);
  return localSign === sign;
}
