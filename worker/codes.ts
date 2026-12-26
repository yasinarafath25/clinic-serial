// Short booking codes patients can read out or type (no 0/O, 1/I/L look-alikes).
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function newCode(length = 6) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  let s = '';
  for (const b of bytes) s += ALPHABET[b % ALPHABET.length];
  return s;
}

export const isCode = (s: unknown): s is string => typeof s === 'string' && /^[A-Z2-9]{6}$/.test(s);
