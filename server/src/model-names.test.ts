import { describe, it, expect } from "vitest";
import { friendlyModelName } from "./model-names.js";

describe("friendlyModelName", () => {
  it("maps known model IDs", () => {
    expect(friendlyModelName("claude-opus-4-6")).toBe("Claude Opus 4.6");
    expect(friendlyModelName("claude-sonnet-4-6")).toBe("Claude Sonnet 4.6");
    expect(friendlyModelName("claude-haiku-4-5-20251001")).toBe("Claude Haiku 4.5");
    expect(friendlyModelName("claude-3-opus-20240229")).toBe("Claude 3 Opus");
  });

  it("best-effort parses unknown claude model IDs", () => {
    const result = friendlyModelName("claude-gemma-9");
    expect(result).toBe("Claude Gemma 9");
  });

  it("defaults to 'Claude' for missing ID", () => {
    expect(friendlyModelName()).toBe("Claude");
    expect(friendlyModelName(undefined)).toBe("Claude");
  });

  it("defaults to 'Claude' for non-claude IDs", () => {
    expect(friendlyModelName("gpt-4o")).toBe("Claude");
  });
});
