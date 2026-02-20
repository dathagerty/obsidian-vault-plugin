import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createTestVault, addNote } from "../test-helpers.js";
import { type Vault } from "../vault.js";
import { registerEditTool } from "./edit.js";
import { parseNote } from "../frontmatter.js";

describe("edit_note tool", () => {
  let vault: Vault;
  let cleanup: () => Promise<void>;
  let server: McpServer;

  beforeEach(async () => {
    ({ vault, cleanup } = await createTestVault({
      readOnlyFolders: ["archive"],
    }));
    server = new McpServer({ name: "test", version: "0.0.1" });
    registerEditTool(server, vault, "claude-opus-4-6");

    await addNote(vault, "test-note", `---
title: Test Note
tags:
  - original
---
Original body content.`);
  });

  afterEach(async () => {
    await cleanup();
  });

  async function callEdit(args: Record<string, unknown>) {
    const tools = (server as unknown as { _registeredTools: Record<string, { handler: Function }> })._registeredTools;
    const tool = tools["edit_note"];
    return tool.handler(args, {});
  }

  it("replaces body content", async () => {
    await callEdit({ path: "test-note", content: "New body" });
    const fullPath = vault.resolvePath("test-note");
    const raw = await vault.readNote(fullPath);
    const note = parseNote(raw);
    expect(note.body).toContain("New body");
    expect(note.body).not.toContain("Original body");
  });

  it("appends content", async () => {
    await callEdit({ path: "test-note", appendContent: "Appended text" });
    const fullPath = vault.resolvePath("test-note");
    const raw = await vault.readNote(fullPath);
    const note = parseNote(raw);
    expect(note.body).toContain("Original body content.");
    expect(note.body).toContain("Appended text");
  });

  it("updates frontmatter fields", async () => {
    await callEdit({ path: "test-note", frontmatter: { status: "reviewed" } });
    const fullPath = vault.resolvePath("test-note");
    const raw = await vault.readNote(fullPath);
    const note = parseNote(raw);
    expect(note.frontmatter.status).toBe("reviewed");
    expect(note.frontmatter.title).toBe("Test Note"); // Preserved
  });

  it("appends modified_by audit entry", async () => {
    await callEdit({ path: "test-note", content: "Updated" });
    const fullPath = vault.resolvePath("test-note");
    const raw = await vault.readNote(fullPath);
    const note = parseNote(raw);
    expect(note.frontmatter.modified_by).toBeDefined();
    const entries = note.frontmatter.modified_by as { agent: string; date: string }[];
    expect(entries.length).toBe(1);
    expect(entries[0].agent).toBe("Claude Opus 4.6");
  });

  it("rejects edits to read-only folders", async () => {
    await addNote(vault, "archive/locked", "locked content");
    // Force-write bypassing vault.writeNote
    const result = await callEdit({ path: "archive/locked", content: "hacked" });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("read-only");
  });

  it("returns error for missing notes", async () => {
    const result = await callEdit({ path: "nonexistent", content: "body" });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("not found");
  });
});
