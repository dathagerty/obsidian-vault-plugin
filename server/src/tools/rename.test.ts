import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createTestVault, addNote } from "../test-helpers.js";
import { type Vault } from "../vault.js";
import { registerRenameTool } from "./rename.js";
import { parseNote } from "../frontmatter.js";

describe("rename_note tool", () => {
  let vault: Vault;
  let cleanup: () => Promise<void>;
  let server: McpServer;

  beforeEach(async () => {
    ({ vault, cleanup } = await createTestVault({
      readOnlyFolders: ["archive"],
    }));
    server = new McpServer({ name: "test", version: "0.0.1" });
    registerRenameTool(server, vault, "claude-opus-4-6");
  });

  afterEach(async () => {
    await cleanup();
  });

  async function callRename(args: Record<string, unknown>) {
    const tools = (server as unknown as { _registeredTools: Record<string, { handler: Function }> })._registeredTools;
    const tool = tools["rename_note"];
    return tool.handler(args, {});
  }

  it("renames a note and adds old name as alias", async () => {
    await addNote(vault, "old-name", `---
title: My Note
---
Content here.`);

    const result = await callRename({ path: "old-name", newName: "new-name" });
    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.renamed).toBe("new-name.md");

    // Old file should be gone
    expect(await vault.exists(vault.resolvePath("old-name"))).toBe(false);
    // New file should exist
    expect(await vault.exists(vault.resolvePath("new-name"))).toBe(true);

    // Check alias was added
    const content = await vault.readNote(vault.resolvePath("new-name"));
    const note = parseNote(content);
    expect(note.frontmatter.aliases).toContain("old-name");
  });

  it("updates backlinks in other notes", async () => {
    await addNote(vault, "target", `---
title: Target
---
Target content.`);

    await addNote(vault, "linker", `---
title: Linker
---
See [[target]] for more.`);

    const result = await callRename({ path: "target", newName: "renamed-target" });
    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.backlinksUpdated).toBe(1);

    // Check the linker was updated
    const linkerContent = await vault.readNote(vault.resolvePath("linker"));
    expect(linkerContent).toContain("[[renamed-target]]");
    expect(linkerContent).not.toContain("[[target]]");
  });

  it("moves note to a different folder", async () => {
    await addNote(vault, "note", `---
title: Note
---
Content.`);

    const result = await callRename({ path: "note", newName: "note", newFolder: "subfolder" });
    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.renamed).toBe("subfolder/note.md");

    expect(await vault.exists(vault.resolvePath("note"))).toBe(false);
    expect(await vault.exists(vault.resolvePath("subfolder/note"))).toBe(true);
  });

  it("appends modified_by audit entry", async () => {
    await addNote(vault, "audit-test", `---
title: Audit Test
---
Content.`);

    await callRename({ path: "audit-test", newName: "audited" });
    const content = await vault.readNote(vault.resolvePath("audited"));
    const note = parseNote(content);
    const entries = note.frontmatter.modified_by as { agent: string }[];
    expect(entries.length).toBe(1);
    expect(entries[0].agent).toBe("Claude Opus 4.6");
  });

  it("rejects rename from read-only folder", async () => {
    // We need to bypass the vault's write check to create the file in archive
    const { writeFile, mkdir } = await import("node:fs/promises");
    const { join, dirname } = await import("node:path");
    const archivePath = join(vault.rootPath, "archive", "locked.md");
    await mkdir(dirname(archivePath), { recursive: true });
    await writeFile(archivePath, "content", "utf-8");

    const result = await callRename({ path: "archive/locked", newName: "unlocked" });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("read-only");
  });

  it("rejects rename to read-only folder", async () => {
    await addNote(vault, "moveme", `---
title: Move Me
---
Content.`);

    const result = await callRename({ path: "moveme", newName: "moveme", newFolder: "archive" });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("read-only");
  });

  it("returns error for missing notes", async () => {
    const result = await callRename({ path: "nonexistent", newName: "new" });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("not found");
  });
});
