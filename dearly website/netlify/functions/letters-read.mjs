import {
  errorResponse,
  getSql,
  HttpError,
  isShareId,
  json,
  readJson,
  requirePost
} from "../lib/backend.mjs";

export default async (request, context) => {
  try {
    requirePost(request);
    const body = await readJson(request, 16 * 1024);
    if (!isShareId(body.shareId)) throw new HttpError(400, "This letter link is invalid.");

    const sql = getSql();
    const letters = await sql`
      select share_id, ciphertext, salt, iv, iterations, password_protected
      from public.dearly_letters
      where share_id = ${body.shareId}
        and status = 'published'
        and revoked = false
      limit 1
    `;
    if (!letters.length) throw new HttpError(404, "This letter is unavailable, revoked, or not released yet.");

    const letter = letters[0];
    return json({
      ciphertext: letter.ciphertext,
      salt: letter.salt,
      iv: letter.iv,
      iterations: letter.iterations,
      passwordProtected: letter.password_protected
    });
  } catch (error) {
    return errorResponse(error);
  }
};
