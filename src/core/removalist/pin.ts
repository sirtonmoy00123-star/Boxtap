// Crew-mode PIN (Phase 6): 4 digits, stored only as a salted PBKDF2-SHA-256 hash (WebCrypto). A 4-digit PIN has
// 10 000 values, so this only stops casual use of a shared phone. It is not strong security, and the app never says it is.
import { bytesToHex, hexToBytes, utf8 } from '../util/encoding';

export const PIN_ITERATIONS = 100_000;
const PIN = /^\d{4}$/;

export const isPin = (pin: string): boolean => PIN.test(pin);

export async function hashPin(pin: string, saltHex?: string): Promise<{ hash: string; salt: string }> {
  if (!isPin(pin)) throw new RangeError('the PIN must be 4 digits');
  const salt = saltHex ? hexToBytes(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', utf8(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new Uint8Array(salt), iterations: PIN_ITERATIONS }, key, 256);
  return { hash: bytesToHex(new Uint8Array(bits)), salt: bytesToHex(salt) };
}

export async function verifyPin(pin: string, hash: string, salt: string): Promise<boolean> {
  if (!isPin(pin)) return false;
  const got = (await hashPin(pin, salt)).hash;
  let diff = got.length ^ hash.length;
  for (let i = 0; i < Math.min(got.length, hash.length); i++) diff |= got.charCodeAt(i) ^ hash.charCodeAt(i);
  return diff === 0;
}
