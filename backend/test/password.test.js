import assert from "node:assert/strict";
import test from "node:test";
import { hashPassword, verifyPassword } from "../src/password.js";

test("scrypt password hashes verify only their matching password", async () => {
  const hash = await hashPassword("test-password-for-unit-tests");

  assert.match(hash, /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
  assert.equal(await verifyPassword("test-password-for-unit-tests", hash), true);
  assert.equal(await verifyPassword("different-password", hash), false);
});

test("invalid stored password hashes are rejected", async () => {
  assert.equal(await verifyPassword("any-password", "not-a-scrypt-hash"), false);
});
