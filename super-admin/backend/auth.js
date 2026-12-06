import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);

export function hashSessionToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

export function hashLoginAddress(address, secret) {
  return createHash("sha256").update(`${secret}:${address}`).digest("hex");
}

export function createSessionToken() {
  return randomBytes(32).toString("base64url");
}

export function matchesAdminUsername(username, configuredUsername) {
  const submittedHash = createHash("sha256").update(username).digest();
  const configuredHash = createHash("sha256").update(configuredUsername).digest();
  return timingSafeEqual(submittedHash, configuredHash);
}

export async function verifyAdminPassword(password, encodedHash) {
  const match = /^scrypt\$([a-f0-9]{32,})\$([a-f0-9]{128})$/i.exec(encodedHash);
  if (!match || match[1].length % 2 !== 0) return false;

  const salt = Buffer.from(match[1], "hex");
  const expectedHash = Buffer.from(match[2], "hex");
  const actualHash = await scryptAsync(password, salt, expectedHash.length, {
    maxmem: 128 * 1024 * 1024
  });
  return timingSafeEqual(actualHash, expectedHash);
}
