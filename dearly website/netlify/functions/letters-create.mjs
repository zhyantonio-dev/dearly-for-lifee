import { randomBytes } from "node:crypto";
import {
  errorResponse,
  getSql,
  hashCreatorToken,
  json,
  readJson,
  requirePost
} from "../lib/backend.mjs";
import { validateCreateInput } from "../lib/validation.mjs";

export default async (request, context) => {
  try {
    requirePost(request);
    const body = validateCreateInput(await readJson(request));
    const shareId = randomBytes(18).toString("hex");
    const creatorTokenHash = hashCreatorToken(body.managementToken);
    const sql = getSql();
    await sql`
        insert into public.dearly_letters (
          share_id, ciphertext, salt, iv, iterations, password_protected,
          creator_token_hash, status
        ) values (
          ${shareId}, ${body.ciphertext}, ${body.salt}, ${body.iv},
          ${body.iterations}, ${body.passwordProtected},
          ${creatorTokenHash}, 'published'
        )
      `;

    return json({ shareId }, 201);
  } catch (error) {
    return errorResponse(error);
  }
};
