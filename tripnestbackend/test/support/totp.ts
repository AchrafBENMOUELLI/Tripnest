import { createHmac } from 'node:crypto';

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Decode(text: string) {
  let bits = '';
  for (const c of text.replace(/=+$/, '').toUpperCase()) bits += BASE32.indexOf(c).toString(2).padStart(5, '0');
  const bytes = bits.match(/.{8}/g) ?? [];
  return Buffer.from(bytes.map((b) => parseInt(b, 2)));
}

/**
 * The 6-digit code an authenticator app shows for `secret` (RFC 6238: SHA-1, 30-second steps).
 * `steps` moves away from now: the API accepts one step either side, and each step only once per
 * user, so a test that needs several codes for one user takes -1, then 0, then +1.
 */
export function totp(secret: string, steps = 0) {
  const counter = Math.floor(Date.now() / 30_000) + steps;
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const hash = createHmac('sha1', base32Decode(secret)).update(message).digest();
  const offset = hash[hash.length - 1] & 0x0f;
  const value = (hash.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return String(value).padStart(6, '0');
}

/**
 * The previous step's code, taken early enough in the current step that it is still accepted
 * when the API checks it. Near the end of a step, the next one could start before the request
 * arrives, making this code two steps old (refused); so this waits for the new step first.
 */
export async function previousCode(secret: string) {
  const left = 30_000 - (Date.now() % 30_000);
  if (left < 3_000) await new Promise((resolve) => setTimeout(resolve, left + 100));
  return totp(secret, -1);
}
