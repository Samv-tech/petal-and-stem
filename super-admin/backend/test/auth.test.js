import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, scryptSync } from "node:crypto";
import {
  createSessionToken,
  hashLoginAddress,
  hashSessionToken,
  matchesAdminUsername,
  verifyAdminPassword
} from "../auth.js";

test("admin username checks are exact and timing-safe", () => {
  assert.equal(matchesAdminUsername("admin", "admin"), true);
  assert.equal(matchesAdminUsername("Admin", "admin"), false);
  assert.equal(matchesAdminUsername("", "admin"), false);
});

test("admin passwords verify against scrypt hashes only", async () => {
  const salt = randomBytes(16);
  const passwordHash = scryptSync("a-long-test-password", salt, 64).toString("hex");
  const encodedHash = `scrypt$${salt.toString("hex")}$${passwordHash}`;

  assert.equal(await verifyAdminPassword("a-long-test-password", encodedHash), true);
  assert.equal(await verifyAdminPassword("wrong-password", encodedHash), false);
  assert.equal(await verifyAdminPassword("a-long-test-password", "plain-text"), false);
});

test("session tokens are random and stored as one-way hashes", () => {
  const firstToken = createSessionToken();
  const secondToken = createSessionToken();

  assert.notEqual(firstToken, secondToken);
  assert.notEqual(hashSessionToken(firstToken), firstToken);
  assert.notEqual(hashSessionToken(firstToken), hashSessionToken(secondToken));
});

test("login rate-limit address keys do not expose addresses", () => {
  const firstHash = hashLoginAddress("192.0.2.1", "test-session-secret");
  const sameHash = hashLoginAddress("192.0.2.1", "test-session-secret");

  assert.equal(firstHash, sameHash);
  assert.equal(firstHash.includes("192.0.2.1"), false);
  assert.notEqual(firstHash, hashLoginAddress("192.0.2.2", "test-session-secret"));
});
