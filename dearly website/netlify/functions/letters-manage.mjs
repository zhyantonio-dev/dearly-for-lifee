import {
  errorResponse,
  getSql,
  hashCreatorToken,
  HttpError,
  isCreatorToken,
  isShareId,
  json,
  readJson,
  requirePost
} from "../lib/backend.mjs";

export default async (request, context) => {
  try {
    requirePost(request);
    const body = await readJson(request, 16 * 1024);
    if (!isShareId(body.shareId) || !isCreatorToken(body.managementToken)) {
      throw new HttpError(404, "This creator link is invalid or unavailable.");
    }

    const sql = getSql();
    const tokenHash = hashCreatorToken(body.managementToken);
    if (body.action === "status") {
      const rows = await sql`
        select revoked, status
        from public.dearly_letters
        where share_id = ${body.shareId}
          and creator_token_hash = ${tokenHash}
        limit 1
      `;
      if (!rows.length) {
        throw new HttpError(404, "This creator link is invalid or unavailable.");
      }
      return json({
        revoked: rows[0].revoked,
        status: rows[0].status
      });
    }
    if (body.action === "revoke") {
      const rows = await sql`
        update public.dearly_letters
        set revoked = true, updated_at = now()
        where share_id = ${body.shareId}
          and creator_token_hash = ${tokenHash}
        returning revoked
      `;
      if (rows.length) return json({ ok: true, revoked: rows[0].revoked });
    } else {
      throw new HttpError(400, "The creator action is not supported.");
    }

    throw new HttpError(404, "This creator link is invalid or unavailable.");
  } catch (error) {
    return errorResponse(error);
  }
};
