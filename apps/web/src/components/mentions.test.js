import { describe, expect, it } from "vitest";

import {
  activeMentions,
  filterMembers,
  findMentionQuery,
  insertMention,
  MAX_SUGGESTIONS,
  splitMentions,
} from "./mentions.js";

const members = [
  { id: 1, name: "Rachel Hughes" },
  { id: 2, name: "Ray Hu" },
  { id: 3, name: "Daniel Brooks" },
  { id: 4, name: "Sam Taylor" },
];

describe("findMentionQuery", () => {
  it("finds the @ the caret is in", () => {
    expect(findMentionQuery("hey @ra", 7)).toEqual({ start: 4, query: "ra" });
    expect(findMentionQuery("@", 1)).toEqual({ start: 0, query: "" });
    expect(findMentionQuery("@Rachel Hu", 10)).toEqual({ start: 0, query: "Rachel Hu" });
  });

  it("ignores emails, a space straight after @, and text past the caret", () => {
    expect(findMentionQuery("mail me@x.com", 13)).toBeNull();
    expect(findMentionQuery("@ ra", 4)).toBeNull();
    expect(findMentionQuery("no mention", 10)).toBeNull();
    expect(findMentionQuery("@ra and more", 3)).toEqual({ start: 0, query: "ra" });
  });

  it("gives up on long searches", () => {
    expect(findMentionQuery(`@${"a".repeat(41)}`, 42)).toBeNull();
  });
});

describe("filterMembers", () => {
  it("ranks name starts, then word starts, then anywhere", () => {
    expect(filterMembers(members, "ra").map((m) => m.id)).toEqual([1, 2]);
    expect(filterMembers(members, "hu").map((m) => m.id)).toEqual([1, 2]);
    expect(filterMembers(members, "ylo").map((m) => m.id)).toEqual([4]);
    expect(filterMembers(members, "BROOKS").map((m) => m.id)).toEqual([3]);
    expect(filterMembers(members, "zz")).toEqual([]);
  });

  it("shows everyone (up to the limit) for a bare @", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ id: i, name: `P${i}` }));
    expect(filterMembers(many, "")).toHaveLength(MAX_SUGGESTIONS);
  });
});

describe("insertMention", () => {
  it("replaces the search with the name and a space", () => {
    expect(insertMention("hey @ra", 4, 7, "Rachel Hughes")).toEqual({
      text: "hey @Rachel Hughes ",
      caret: 19,
    });
  });

  it("keeps the text after the caret without doubling the space", () => {
    expect(insertMention("@ra nice", 0, 3, "Ray Hu")).toEqual({ text: "@Ray Hu nice", caret: 8 });
  });
});

describe("activeMentions", () => {
  it("keeps mentions still in the text, once each", () => {
    const picked = [members[0], members[1], members[0]];
    expect(activeMentions("thanks @Rachel Hughes", picked)).toEqual([members[0]]);
    expect(activeMentions("thanks", picked)).toEqual([]);
  });
});

describe("splitMentions", () => {
  it("splits out each mention", () => {
    expect(splitMentions("Nice @Ray Hu, see @Rachel Hughes", [members[0], members[1]])).toEqual([
      { text: "Nice " },
      { text: "@Ray Hu", mention: members[1] },
      { text: ", see " },
      { text: "@Rachel Hughes", mention: members[0] },
    ]);
  });

  it("matches the longest name first", () => {
    const hunter = { id: 9, name: "Ray Hunter" };
    expect(splitMentions("@Ray Hunter", [members[1], hunter])).toEqual([
      { text: "@Ray Hunter", mention: hunter },
    ]);
  });

  it("leaves text without mentions alone", () => {
    expect(splitMentions("plain @someone", [])).toEqual([{ text: "plain @someone" }]);
    expect(splitMentions("plain @someone", [members[0]])).toEqual([{ text: "plain @someone" }]);
  });
});
