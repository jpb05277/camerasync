// The text side of @mentions in comments (see MentionInput.jsx): finding the
// "@..." being typed, narrowing the members to it, inserting the chosen name
// and finding mentions again in a saved comment to highlight them.

/// The longest search after "@" before the list gives up.
const MAX_QUERY = 40;
/// The most names the list shows at once.
export const MAX_SUGGESTIONS = 8;

/// The "@..." the caret is in, if any: { start, query }, start being the
/// index of the "@" and query the text between it and the caret. The "@" has
/// to start the text or follow a space (so an email address doesn't count).
export function findMentionQuery(text, caret) {
  const before = text.slice(0, caret);
  const at = before.lastIndexOf("@");
  if (at === -1) return null;
  if (at > 0 && !/\s/.test(before[at - 1])) return null;
  const query = before.slice(at + 1);
  if (query.length > MAX_QUERY || /[\n@]/.test(query) || /^\s/.test(query)) return null;
  return { start: at, query };
}

/// The members matching what's typed, best first: names starting with it,
/// then names with a word starting with it, then names containing it. Case
/// doesn't matter; at most MAX_SUGGESTIONS.
export function filterMembers(members, query) {
  const q = query.trim().toLowerCase();
  if (!q) return members.slice(0, MAX_SUGGESTIONS);
  const rank = (name) => {
    const lower = name.toLowerCase();
    if (lower.startsWith(q)) return 0;
    if (lower.split(/\s+/).some((word) => word.startsWith(q))) return 1;
    return lower.includes(q) ? 2 : -1;
  };
  return members
    .map((member) => ({ member, rank: rank(member.name) }))
    .filter((entry) => entry.rank >= 0)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, MAX_SUGGESTIONS)
    .map((entry) => entry.member);
}

/// Replaces the "@query" from `start` to the caret with "@<name> " and puts
/// the caret after it. Returns { text, caret }.
export function insertMention(text, start, caret, name) {
  const inserted = `@${name} `;
  const after = text.slice(caret).replace(/^ /, "");
  return { text: text.slice(0, start) + inserted + after, caret: start + inserted.length };
}

/// The picked members still mentioned in the text (their "@<name>" not
/// deleted), each once: what to send with the comment.
export function activeMentions(text, picked) {
  const seen = new Set();
  return picked.filter((member) => {
    if (seen.has(member.id) || !text.includes(`@${member.name}`)) return false;
    seen.add(member.id);
    return true;
  });
}

/// Splits a saved comment into plain text and mentions, for highlighting:
/// [{ text }] and [{ text, mention }] in order. Longer names are matched
/// first, so "@Ray Hu" doesn't swallow the start of "@Ray Hunter".
export function splitMentions(body, mentions) {
  if (!mentions?.length) return [{ text: body }];
  const names = [...mentions].sort((a, b) => b.name.length - a.name.length);
  const parts = [];
  let plain = "";
  let i = 0;
  while (i < body.length) {
    const mention = body[i] === "@"
      ? names.find((m) => body.startsWith(m.name, i + 1))
      : null;
    if (mention) {
      if (plain) parts.push({ text: plain });
      plain = "";
      parts.push({ text: `@${mention.name}`, mention });
      i += mention.name.length + 1;
    } else {
      plain += body[i];
      i += 1;
    }
  }
  if (plain) parts.push({ text: plain });
  return parts;
}
