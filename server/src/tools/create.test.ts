import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createTestVault, addNote } from "../test-helpers.js";
import { type Vault } from "../vault.js";
import { registerCreateTool } from "./create.js";
import { parseNote } from "../frontmatter.js";

describe("create_note tool", () => {
  let vault: Vault;
  let cleanup: () => Promise<void>;
  let server: McpServer;

  beforeEach(async () => {
    ({ vault, cleanup } = await createTestVault({
      defaultCreateFolder: "inbox",
      readOnlyFolders: ["archive"],
      frontmatterDefaults: { status: "draft", created: "$DATE" },
    }));
    server = new McpServer({ name: "test", version: "0.0.1" });
    registerCreateTool(server, vault, "claude-opus-4-6");
  });

  afterEach(async () => {
    await cleanup();
  });

  async function callCreate(args: Record<string, unknown>) {
    const tools = (server as unknown as { _registeredTools: Record<string, { handler: Function }> })._registeredTools;
    const tool = tools["create_note"];
    return tool.handler(args, {});
  }

  it("creates a note in the default folder", async () => {
    const result = await callCreate({
      title: "My New Note",
      content: "Hello world",
    });
    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.created).toBe("inbox/My New Note.md");

    const fullPath = vault.resolvePath("inbox/My New Note");
    const content = await vault.readNote(fullPath);
    const note = parseNote(content);
    expect(note.frontmatter.title).toBe("My New Note");
    expect(note.body).toContain("Hello world");
  });

  it("creates a note in a specified folder", async () => {
    const result = await callCreate({
      title: "Custom Folder Note",
      content: "In custom folder",
      folder: "projects",
    });
    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.created).toBe("projects/Custom Folder Note.md");
  });

  it("applies frontmatter defaults", async () => {
    await callCreate({ title: "Defaults Test", content: "body" });
    const fullPath = vault.resolvePath("inbox/Defaults Test");
    const content = await vault.readNote(fullPath);
    const note = parseNote(content);
    expect(note.frontmatter.status).toBe("draft");
    expect(note.frontmatter.created).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("hard-codes source attribution", async () => {
    await callCreate({ title: "Source Test", content: "body" });
    const fullPath = vault.resolvePath("inbox/Source Test");
    const content = await vault.readNote(fullPath);
    const note = parseNote(content);
    expect(note.frontmatter.source).toContain("Claude");
  });

  it("rejects writes to read-only folders", async () => {
    const result = await callCreate({
      title: "Blocked",
      content: "nope",
      folder: "archive",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("read-only");
  });

  it("rejects duplicate notes", async () => {
    await callCreate({ title: "Dupe", content: "first" });
    const result = await callCreate({ title: "Dupe", content: "second" });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("already exists");
  });

  it("includes user-provided tags", async () => {
    await callCreate({ title: "Tagged", content: "body", tags: ["foo", "bar"] });
    const fullPath = vault.resolvePath("inbox/Tagged");
    const content = await vault.readNote(fullPath);
    const note = parseNote(content);
    expect(note.frontmatter.tags).toEqual(["foo", "bar"]);
  });

  it("merges user-provided frontmatter", async () => {
    await callCreate({
      title: "Custom FM",
      content: "body",
      frontmatter: { priority: "high" },
    });
    const fullPath = vault.resolvePath("inbox/Custom FM");
    const content = await vault.readNote(fullPath);
    const note = parseNote(content);
    expect(note.frontmatter.priority).toBe("high");
  });
});
