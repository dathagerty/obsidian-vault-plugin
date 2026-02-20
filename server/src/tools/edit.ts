import { z } from "zod";
import { type McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { type Vault } from "../vault.js";
import { parseNote, serializeNote, appendModifiedBy } from "../frontmatter.js";
import { friendlyModelName } from "../model-names.js";

export function registerEditTool(server: McpServer, vault: Vault, modelId?: string): void {
  server.registerTool("edit_note", {
    description: "Edit an existing Obsidian note's body and/or frontmatter",
    inputSchema: {
      path: z.string().describe("Relative path to the note"),
      content: z.string().optional().describe("Replace the entire body with this content"),
      appendContent: z.string().optional().describe("Append this content to the body"),
      frontmatter: z.record(z.unknown()).optional().describe("Frontmatter fields to update (merged)"),
    },
    annotations: {
      destructiveHint: true,
    },
  }, async (args) => {
    const fullPath = vault.resolvePath(args.path);

    if (vault.isReadOnly(fullPath)) {
      return {
        content: [{ type: "text" as const, text: `Cannot edit note in read-only folder: ${args.path}` }],
        isError: true,
      };
    }

    if (!(await vault.exists(fullPath))) {
      return {
        content: [{ type: "text" as const, text: `Note not found: ${args.path}` }],
        isError: true,
      };
    }

    const raw = await vault.readNote(fullPath);
    const parsed = parseNote(raw);
    let fm = { ...parsed.frontmatter };
    let body = parsed.body;

    // Update body
    if (args.content !== undefined) {
      body = args.content;
    }
    if (args.appendContent !== undefined) {
      body = body.trimEnd() + "\n\n" + args.appendContent;
    }

    // Update frontmatter
    if (args.frontmatter) {
      fm = { ...fm, ...args.frontmatter };
    }

    // Audit trail
    const modelName = friendlyModelName(modelId);
    fm = appendModifiedBy(fm, modelName);

    const noteContent = serializeNote(fm, body);
    await vault.writeNote(fullPath, noteContent);

    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({ edited: vault.relativePath(fullPath) }),
        },
      ],
    };
  });
}
