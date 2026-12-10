import { HttpError } from "./errors.mjs";

const MAX_LETTER_CIPHERTEXT_LENGTH = 100_000;

export function isShareId(value) {
  return typeof value === "string" && /^[a-f0-9]{36}$/.test(value);
}

export function isCreatorToken(value) {
  return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
}

export function isBase64(value, maxLength) {
  return typeof value === "string"
    && value.length > 0
    && value.length <= maxLength
    && value.length % 4 === 0
    && /^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value);
}

export function validateCreateInput(body) {
  if (typeof body.ciphertext !== "string"
    || !isBase64(body.ciphertext, MAX_LETTER_CIPHERTEXT_LENGTH)
    || body.ciphertext.length < 24
    || !isBase64(body.salt, 24)
    || body.salt.length !== 24
    || !isBase64(body.iv, 16)
    || body.iv.length !== 16
    || !Number.isInteger(body.iterations)
    || body.iterations < 100_000
    || body.iterations > 1_000_000
    || body.passwordProtected !== true
    || !isCreatorToken(body.managementToken)) {
    throw new HttpError(400, "Letter encryption data is invalid.");
  }
  return body;
}
