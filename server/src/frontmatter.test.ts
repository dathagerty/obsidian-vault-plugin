import { describe, it, expect } from "vitest";
import {
  parseNote,
  serializeNote,
  expandDefaults,
  applyDefaults,
  appendModifiedBy,
} from "./frontmatter.js";

describe("parseNote", () => {
  it("parses frontmatter and body", () => {
    const content = `---
title: Test Note
tags:
  - foo
---
Hello world`;

    const result = parseNote(content);
    expect(result.frontmatter.title).toBe("Test Note");
    expect(result.frontmatter.tags).toEqual(["foo"]);
    expect(result.body).toContain("Hello world");
    expect(result.raw).toBe(content);
  });

  it("handles notes without frontmatter", () => {
    const content = "Just some text";
    const result = parseNote(content);
    expect(result.frontmatter).toEqual({});
    expect(result.body).toContain("Just some text");
  });
});

describe("serializeNote", () => {
  it("produces valid frontmatter + body", () => {
    const output = serializeNote({ title: "My Note", status: "draft" }, "Body content");
    expect(output).toContain("---");
    expect(output).toContain("title: My Note");
    expect(output).toContain("status: draft");
    expect(output).toContain("Body content");
  });
});

describe("expandDefaults", () => {
  it("replaces $DATE with ISO date", () => {
    const result = expandDefaults({ created: "$DATE" }, "Claude");
    expect(result.created).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("replaces $MODEL with model name", () => {
    const result = expandDefaults({ author: "$MODEL" }, "Claude Opus 4.6");
    expect(result.author).toBe("Claude Opus 4.6");
  });

  it("leaves non-string values unchanged", () => {
    const result = expandDefaults({ count: 42 }, "Claude");
    expect(result.count).toBe(42);
  });
});

describe("applyDefaults", () => {
  it("adds missing keys from defaults", () => {
    const result = applyDefaults({ title: "My Note" }, { status: "draft", title: "Default" });
    expect(result.title).toBe("My Note");
    expect(result.status).toBe("draft");
  });

  it("does not overwrite existing keys", () => {
    const result = applyDefaults({ status: "published" }, { status: "draft" });
    expect(result.status).toBe("published");
  });
});

describe("appendModifiedBy", () => {
  it("creates modified_by array if not present", () => {
    const result = appendModifiedBy({}, "Claude Opus 4.6", "2026-02-20");
    expect(result.modified_by).toEqual([{ agent: "Claude Opus 4.6", date: "2026-02-20" }]);
  });

  it("appends to existing modified_by array", () => {
    const existing = {
      modified_by: [{ agent: "Claude Sonnet", date: "2026-02-19" }],
    };
    const result = appendModifiedBy(existing, "Claude Opus 4.6", "2026-02-20");
    expect(result.modified_by).toHaveLength(2);
    expect((result.modified_by as { agent: string }[])[1].agent).toBe("Claude Opus 4.6");
  });

  it("initializes modified_by when existing value is not an array", () => {
    const result = appendModifiedBy({ modified_by: "bad" }, "Claude", "2026-02-20");
    expect(Array.isArray(result.modified_by)).toBe(true);
    expect(result.modified_by).toHaveLength(1);
  });
});
