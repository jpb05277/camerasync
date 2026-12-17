import { splitMentions } from "./mentions.js";

/// A comment's text with its @mentions highlighted, and the viewer's own
/// mentions (userId) stronger, as Discord does.
export function CommentText({ body, mentions, userId }) {
  return (
    <>
      <style>{css}</style>
      {splitMentions(body, mentions).map((part, index) => {
        if (!part.mention) return part.text;
        const mine = Number(part.mention.id) === Number(userId);
        return (
          <span key={index} className={mine ? "comment-mention comment-mention-me" : "comment-mention"}>
            {part.text}
          </span>
        );
      })}
    </>
  );
}

const css = `
  .comment-mention { color: var(--accent); font-weight: 600; }
  .comment-mention-me {
    padding: 0 3px; border-radius: 4px;
    background: color-mix(in srgb, var(--accent) 22%, transparent);
  }
`;
