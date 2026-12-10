import { createHash } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { HttpError } from "./errors.mjs";
import { isCreatorToken, isShareId } from "./validation.mjs";

export { HttpError, isCreatorToken, isShareId };

let sqlClient;
export function getSql() {
  if (!process.env.DATABASE_URL) {
    throw new HttpError(503, "The database is not configured on the server.");
  }
  sqlClient ??= neon(process.env.DATABASE_URL);
  return sqlClient;
}

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

export function errorResponse(error) {
  if (error instanceof HttpError) return json({ error: error.message }, error.status);
  console.error("Dearly function failed.", error);
  return json({ error: "The request could not be completed. Please try again later." }, 500);
}

export async function readJson(request, maxBytes = 1024 * 1024) {
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > maxBytes) throw new HttpError(413, "Request is too large.");

  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > maxBytes) throw new HttpError(413, "Request is too large.");
  let value;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new HttpError(400, "The request body must be valid JSON.");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new HttpError(400, "The request body must be a JSON object.");
  }
  return value;
}

export function requirePost(request) {
  if (request.method !== "POST") throw new HttpError(405, "Use POST for this endpoint.");
}

export function hashCreatorToken(token) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}
