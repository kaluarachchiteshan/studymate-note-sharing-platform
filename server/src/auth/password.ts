import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback) as (password: string, salt: string, keyLength: number) => Promise<Buffer>;
const KEY_LENGTH = 64;

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, KEY_LENGTH);
  return `${salt}:${key.toString("hex")}`;
}

export async function verifyPassword(password: string, storedHash: string) {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex || !/^[0-9a-f]{128}$/.test(keyHex)) return false;
  const expected = Buffer.from(keyHex, "hex");
  const actual = await scrypt(password, salt, KEY_LENGTH);
  return timingSafeEqual(actual, expected);
}

// A fixed hash used when the account does not exist, so a failed sign-in takes
// the same time whether or not the email is registered.
const DUMMY_HASH = `${"0".repeat(32)}:${"0".repeat(128)}`;

export async function verifyPasswordOrDummy(password: string, storedHash: string | undefined) {
  const matches = await verifyPassword(password, storedHash ?? DUMMY_HASH);
  return storedHash !== undefined && matches;
}
