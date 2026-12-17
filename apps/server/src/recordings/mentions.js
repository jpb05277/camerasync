// @mentions in session comments (session_notes). The web app offers the
// session's group members as you type "@", inserts "@<name>" into the text and
// sends the chosen user ids with the comment. The server keeps a mention only
// when that person is in the group and "@<their name>" is still in the text,
// so a deleted mention, or an id that was never offered, is dropped. Mentions
// are stored in session_note_mentions and show in the mentioned person's
// notifications (routes/notifications.js).
import { pool } from "../db/pool.js";

/// The most mentions one comment keeps.
export const MAX_MENTIONS = 20;

/// The people who can be mentioned in a session's comments: its group's
/// members with a name, by name, without the asking user. A session with no
/// group has nobody to notify, so nobody.
export async function mentionableMembers(sessionId, userId) {
  const { rows } = await pool.query(
    `SELECT u.user_id AS id, u.display_name AS name
       FROM recording_sessions rs
       JOIN group_members gm ON gm.group_id = rs.group_id
       JOIN users u ON u.user_id = gm.user_id
      WHERE rs.id = $1
        AND u.user_id <> $2
        AND NULLIF(TRIM(u.display_name), '') IS NOT NULL
      ORDER BY LOWER(u.display_name), u.user_id`,
    [sessionId, userId]
  );
  return rows.map((row) => ({ id: Number(row.id), name: row.name }));
}

/// Which of the requested mentions to keep: ids of members (from
/// mentionableMembers) whose "@<name>" appears in the body, each once, in the
/// order requested. Returns [{ userId, text }], text being the name as
/// written. Anything else in `requested` is ignored.
export function pickMentions(body, requested, members) {
  if (!Array.isArray(requested)) return [];
  const byId = new Map(members.map((member) => [member.id, member]));
  const lowerBody = String(body).toLowerCase();
  const kept = [];
  const seen = new Set();
  for (const value of requested) {
    const id = Number(value);
    if (!Number.isSafeInteger(id) || seen.has(id)) continue;
    const member = byId.get(id);
    if (!member || !lowerBody.includes(`@${member.name.toLowerCase()}`)) continue;
    seen.add(id);
    kept.push({ userId: id, text: member.name });
    if (kept.length === MAX_MENTIONS) break;
  }
  return kept;
}

/// Saves a note's mentions, inside the transaction that saved the note.
export async function saveMentions(client, noteId, mentions) {
  if (mentions.length === 0) return;
  await client.query(
    `INSERT INTO session_note_mentions (note_id, user_id, mention_text)
     SELECT $1, m.user_id, m.mention_text
       FROM UNNEST($2::bigint[], $3::text[]) AS m(user_id, mention_text)
     ON CONFLICT DO NOTHING`,
    [noteId, mentions.map((m) => m.userId), mentions.map((m) => m.text)]
  );
}

/// SQL for a note row's mentions as a JSON array of { id, name }, name being
/// the text after "@" as it was written (a later rename doesn't change it).
/// `note` is the alias of session_notes in the surrounding query.
export function mentionsJsonSql(note) {
  return `COALESCE((
    SELECT json_agg(json_build_object('id', m.user_id, 'name', m.mention_text) ORDER BY m.mention_text)
      FROM session_note_mentions m
     WHERE m.note_id = ${note}.note_id
  ), '[]'::json)`;
}
