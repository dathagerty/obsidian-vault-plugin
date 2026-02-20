import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createTestVault, addNote } from "../test-helpers.js";
import { type Vault } from "../vault.js";
import { registerListTool } from "./list.js";

describe("list_notes tool", () => {
  let vault: Vault;
  let cleanup: () => Promise<void>;
  let server: McpServer;

  beforeEach(async () => {
    ({ vault, cleanup } = await createTestVault());
    server = new McpServer({ name: "test", version: "0.0.1" });
    registerListTool(server, vault);

    await addNote(vault, "projects/alpha", `---
title: Alpha Project
tags:
  - project
  - active
---
Alpha project notes. See [[Beta Project]].`);

    await addNote(vault, "projects/beta", `---
title: Beta Project
tags:
  - project
---
Beta project. Links to [[Alpha Project]].`);

    await addNote(vault, "daily/2026-02-20", `---
title: Daily Note
tags:
  - daily
---
Today's note.`);

    await addNote(vault, "orphan", `---
title: Orphan Note
tags:
  - misc
---
This note has no links to or from other notes.`);
  });

  afterEach(async () => {
    await cleanup();
  });

  async function callList(args: Record<string, unknown>) {
    const tools = (server as unknown as { _registeredTools: Record<string, { handler: Function }> })._registeredTools;
    const tool = tools["list_notes"];
    const result = await tool.handler(args, {});
    return JSON.parse(result.content[0].text);
  }

  it("lists all notes", async () => {
    const results = await callList({ sortBy: "name", limit: 50 });
    expect(results.length).toBe(4);
  });

  it("filters by folder", async () => {
    const results = await callList({ folder: "projects", sortBy: "name", limit: 50 });
    expect(results.length).toBe(2);
    expect(results.every((r: { path: string }) => r.path.startsWith("projects/"))).toBe(true);
  });

  it("filters by tag", async () => {
    const results = await callList({ tag: "active", sortBy: "name", limit: 50 });
    expect(results.length).toBe(1);
    expect(results[0].title).toBe("Alpha Project");
  });

  it("filters orphan notes", async () => {
    const results = await callList({ orphans: true, sortBy: "name", limit: 50 });
    // Only "orphan" and "daily/2026-02-20" have no links
    const titles = results.map((r: { title: string }) => r.title);
    expect(titles).toContain("Orphan Note");
    expect(titles).toContain("Daily Note");
    expect(titles).not.toContain("Alpha Project");
    expect(titles).not.toContain("Beta Project");
  });

  it("sorts by name", async () => {
    const results = await callList({ sortBy: "name", limit: 50 });
    const paths = results.map((r: { path: string }) => r.path);
    const sorted = [...paths].sort();
    expect(paths).toEqual(sorted);
  });

  it("respects limit", async () => {
    const results = await callList({ sortBy: "name", limit: 2 });
    expect(results.length).toBe(2);
  });

  it("includes tags and modified date", async () => {
    const results = await callList({ sortBy: "name", limit: 50 });
    const alpha = results.find((r: { title: string }) => r.title === "Alpha Project");
    expect(alpha.tags).toContain("project");
    expect(alpha.modified).toMatch(/^\d{4}-\d{2}/);
  });
});
