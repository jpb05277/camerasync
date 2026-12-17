import { useEffect, useId, useRef, useState } from "react";

import { filterMembers, findMentionQuery, insertMention } from "./mentions.js";

/// A text input where typing "@" opens a list of `members` ([{ id, name }])
/// that narrows as you type, like Discord. Arrow keys move through it, Enter
/// or Tab picks, Escape closes it; clicking a name picks it too. Picking puts
/// "@<name> " in the text and calls onPick(member), so the parent can send the
/// ids with the comment (see activeMentions in mentions.js). Other props go
/// to the <input>.
export function MentionInput({ value, onChange, members = [], onPick, maxLength, onKeyDown, ...inputProps }) {
  const input = useRef(null);
  const listId = useId();
  const [caret, setCaret] = useState(0);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(0);
  // The "@" whose list Escape closed: it stays closed until the text changes.
  const [dismissed, setDismissed] = useState(null);

  const found = focused && members.length > 0 ? findMentionQuery(value, caret) : null;
  const matches = found ? filterMembers(members, found.query) : [];
  const open = matches.length > 0 && dismissed !== found.start;
  const current = Math.min(active, matches.length - 1);

  // A new search starts at the top of the list.
  useEffect(() => { setActive(0); }, [found?.start, found?.query]);

  const syncCaret = () => setCaret(input.current?.selectionStart ?? 0);

  const pick = (member) => {
    const next = insertMention(value, found.start, caret, member.name);
    if (maxLength && next.text.length > maxLength) return;
    onChange(next.text);
    onPick?.(member);
    setCaret(next.caret);
    // The finished mention doesn't reopen the list; typing on starts afresh.
    setDismissed(found.start);
    // After React puts the new text in, put the caret after the name.
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.setSelectionRange(next.caret, next.caret);
    });
  };

  const handleKeyDown = (event) => {
    if (open) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        setActive((current + step + matches.length) % matches.length);
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        // Picks the name instead of sending the comment.
        event.preventDefault();
        pick(matches[current]);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setDismissed(found.start);
        return;
      }
    }
    onKeyDown?.(event);
  };

  const optionId = (index) => `${listId}-${index}`;

  return (
    <span className="mention-input">
      <style>{css}</style>
      <input
        {...inputProps}
        ref={input}
        value={value}
        maxLength={maxLength}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? optionId(current) : undefined}
        onChange={(event) => {
          onChange(event.target.value);
          setCaret(event.target.selectionStart ?? event.target.value.length);
          setDismissed(null);
        }}
        onKeyDown={handleKeyDown}
        onKeyUp={syncCaret}
        onClick={syncCaret}
        onSelect={syncCaret}
        onFocus={(event) => { setFocused(true); setCaret(event.target.selectionStart ?? 0); }}
        onBlur={() => setFocused(false)}
      />
      <ul id={listId} role="listbox" aria-label="Mention someone" className="mention-list" hidden={!open}>
        {open && matches.map((member, index) => (
          <li
            key={member.id}
            id={optionId(index)}
            role="option"
            aria-selected={index === current}
            className={index === current ? "mention-option is-active" : "mention-option"}
            // Keeps focus in the input, so the click lands before blur closes the list.
            onMouseDown={(event) => event.preventDefault()}
            onMouseEnter={() => setActive(index)}
            onClick={() => pick(member)}
          >
            <span className="mention-avatar" aria-hidden="true">{initials(member.name)}</span>
            <Highlight name={member.name} query={found.query} />
          </li>
        ))}
      </ul>
    </span>
  );
}

// The member's name with the typed part in bold.
function Highlight({ name, query }) {
  const q = query.trim().toLowerCase();
  const at = q ? name.toLowerCase().indexOf(q) : -1;
  if (at === -1) return <span className="mention-name">{name}</span>;
  return (
    <span className="mention-name">
      {name.slice(0, at)}<b>{name.slice(at, at + q.length)}</b>{name.slice(at + q.length)}
    </span>
  );
}

function initials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("");
}

const css = `
  .mention-input { position: relative; display: flex; flex: 1; min-width: 0; }
  .mention-input > input { flex: 1; min-width: 0; }
  .mention-list {
    position: absolute; z-index: 8; left: 0; bottom: calc(100% + 6px);
    width: max(100%, 240px); max-width: min(340px, calc(100vw - 32px)); max-height: 264px; overflow-y: auto;
    margin: 0; padding: 6px; list-style: none; box-sizing: border-box;
    border: 1px solid #444; border-radius: 12px; background: #171717; box-shadow: 0 10px 32px rgba(0, 0, 0, 0.55);
  }
  .mention-list[hidden] { display: none; }
  .mention-option {
    display: flex; align-items: center; gap: 10px; padding: 7px 8px; border-radius: 8px;
    color: #ddd; font-size: 0.9rem; cursor: pointer;
  }
  .mention-option.is-active { background: #2a2a2a; color: #fff; }
  .mention-avatar {
    display: inline-flex; align-items: center; justify-content: center; flex: none;
    width: 26px; height: 26px; border-radius: 50%; background: var(--accent); color: var(--accent-ink);
    font-size: 0.68rem; font-weight: 700;
  }
  .mention-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mention-name b { color: var(--accent); font-weight: 700; }
`;
