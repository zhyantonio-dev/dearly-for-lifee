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
    const body = await readJson(request);
    if (!isShareId(body.shareId) || !isCreatorToken(body.managementToken)) {
      throw new HttpError(400, "Creator credentials are invalid.");
    }

    const sql = getSql();
    const rows = await sql`
      select status
      from public.dearly_letters
      where share_id = ${body.shareId}
        and creator_token_hash = ${hashCreatorToken(body.managementToken)}
    `;
    if (!rows.length) {
      throw new HttpError(404, "This creator link is invalid or unavailable.");
    }
    if (rows[0].status === "published") return json({ ok: true });

    const updated = await sql`
      update public.dearly_letters
      set status = 'published', updated_at = now()
      where share_id = ${body.shareId}
        and creator_token_hash = ${hashCreatorToken(body.managementToken)}
        and status = 'uploading'
      returning share_id
    `;
    if (!updated.length) throw new HttpError(409, "This letter could not be published. Please try again.");
    return json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
};
