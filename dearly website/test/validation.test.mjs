import test from "node:test";
import assert from "node:assert/strict";
import { validateCreateInput } from "../netlify/lib/validation.mjs";

const validBody = () => ({
  ciphertext: "AAAAAAAAAAAAAAAAAAAAAAAA",
  salt: "AAAAAAAAAAAAAAAAAAAAAA==",
  iv: "AAAAAAAAAAAAAAAA",
  iterations: 210000,
  passwordProtected: true,
  managementToken: "A".repeat(43)
});

test("valid encrypted letter input passes", () => {
  assert.ok(validateCreateInput(validBody()));
});

test("password protection is required", () => {
  const body = validBody();
  body.passwordProtected = false;
  assert.throws(() => validateCreateInput(body, 1_000_000), { status: 400 });
});

test("invalid ciphertext encoding is rejected", () => {
  const body = validBody();
  body.ciphertext = "%%%";
  assert.throws(() => validateCreateInput(body, 1_000_000), { status: 400 });
});

