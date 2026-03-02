import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createTestVault, addNote } from "../test-helpers.js";
import { type Vault } from "../vault.js";
import { registerSearchTool } from "./search.js";

describe("search_vault tool", () => {
  let vault: Vault;
  let cleanup: () => Promise<void>;
  let server: McpServer;

  beforeEach(async () => {
    ({ vault, cleanup } = await createTestVault());
    server = new McpServer({ name: "test", version: "0.0.1" });
    registerSearchTool(server, vault);

    await addNote(vault, "recipes/pasta", `---
title: Pasta Recipe
tags:
  - cooking
  - italian
---
Boil water. Add pasta. Cook for 10 minutes.`);

    await addNote(vault, "recipes/salad", `---
title: Green Salad
tags:
  - cooking
  - healthy
---
Mix greens with dressing.`);

    await addNote(vault, "projects/website", `---
title: Website Redesign
tags:
  - project
---
Need to update the homepage design.`);
  });

  afterEach(async () => {
    await cleanup();
  });

  // Helper to call the tool via the registered handler
  async function callSearch(args: Record<string, unknown>) {
    // Access the internal tool handler
    const tools = (server as unknown as { _registeredTools: Record<string, { handler: Function }> })._registeredTools;
    const tool = tools["search_vault"];
    const result = await tool.handler(args, {});
    return JSON.parse(result.content[0].text);
  }

  it("finds notes by text query", async () => {
    const results = await callSearch({ query: "pasta", limit: 20 });
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].title).toBe("Pasta Recipe");
  });

  it("scores title matches higher than body matches", async () => {
    const results = await callSearch({ query: "salad", limit: 20 });
    // "Green Salad" has salad in title - should rank high
    expect(results[0].title).toBe("Green Salad");
  });

  it("filters by tags", async () => {
    const results = await callSearch({ query: "cooking", tags: ["healthy"], limit: 20 });
    expect(results.length).toBe(1);
    expect(results[0].title).toBe("Green Salad");
  });

  it("filters by folder", async () => {
    const results = await callSearch({ query: "design", folder: "recipes", limit: 20 });
    expect(results.length).toBe(0);
  });

  it("returns snippets around the match", async () => {
    const results = await callSearch({ query: "homepage", limit: 20 });
    expect(results.length).toBe(1);
    expect(results[0].snippet).toContain("homepage");
  });

  it("handles numeric frontmatter title without crashing", async () => {
    await addNote(vault, "notes/numeric-title", `---
title: 42
tags:
  - test
---
A note whose title is a number.`);

    const results = await callSearch({ query: "number", limit: 20 });
    expect(results.length).toBeGreaterThan(0);
    // Should fall back to filename since title is not a string
    const match = results.find((r: { path: string }) => r.path === "notes/numeric-title.md");
    expect(match).toBeDefined();
    expect(match.title).toBe("numeric-title");
  });

  it("respects limit", async () => {
    const results = await callSearch({ query: "cooking", limit: 1 });
    expect(results.length).toBeLessThanOrEqual(1);
  });
});
