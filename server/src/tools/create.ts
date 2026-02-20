import { z } from "zod";
import { type McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { type Vault } from "../vault.js";
import {
  serializeNote,
  expandDefaults,
  applyDefaults,
} from "../frontmatter.js";
import { friendlyModelName } from "../model-names.js";
import { join } from "node:path";

export function registerCreateTool(server: McpServer, vault: Vault, modelId?: string): void {
  server.registerTool("create_note", {
    description: "Create a new note in the Obsidian vault with frontmatter and content",
    inputSchema: {
      title: z.string().describe("Note title"),
      content: z.string().describe("Note body content (markdown)"),
      folder: z.string().optional().describe("Folder to create the note in"),
      tags: z.array(z.string()).optional().describe("Tags to add to frontmatter"),
      frontmatter: z.record(z.unknown()).optional().describe("Additional frontmatter fields"),
    },
  }, async (args) => {
    const folder = args.folder || vault.config.defaultCreateFolder;
    const fileName = args.title.replace(/[/\\:*?"<>|]/g, "-") + ".md";
    const relPath = folder ? join(folder, fileName) : fileName;
    const fullPath = vault.resolvePath(relPath);

    if (vault.isReadOnly(fullPath)) {
      return {
        content: [{ type: "text" as const, text: `Cannot create note in read-only folder: ${folder}` }],
        isError: true,
      };
    }

    if (await vault.exists(fullPath)) {
      return {
        content: [{ type: "text" as const, text: `Note already exists: ${relPath}` }],
        isError: true,
      };
    }

    // Build frontmatter
    const modelName = friendlyModelName(modelId);
    const defaults = expandDefaults(vault.config.frontmatterDefaults, modelName);
    let fm: Record<string, unknown> = {
      title: args.title,
    };

    if (args.tags && args.tags.length > 0) {
      fm.tags = args.tags;
    }

    // Apply config defaults (won't overwrite existing)
    fm = applyDefaults(fm, defaults);

    // Merge user-provided frontmatter (overwrites)
    if (args.frontmatter) {
      fm = { ...fm, ...args.frontmatter };
    }

    // Hard-coded source attribution
    fm.source = `Claude ${modelName !== "Claude" ? `(${modelName})` : ""}`.trim();

    const noteContent = serializeNote(fm, args.content);
    await vault.writeNote(fullPath, noteContent);

    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({ created: vault.relativePath(fullPath) }),
        },
      ],
    };
  });
}
